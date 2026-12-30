/** Historical explicit frame replay. No automatic inference of live timing,
 * skill power, card burn, or resulting complete combat DPS. */
export const STATUS_SOURCE='0.28.31:67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b';
type Source={skill:string|null;part:string};
type Event=({at:number}&(
 {kind:'poison';source:Source;dps:number;duration:number}|
 {kind:'bleed';source:Source;rawHit:number;fraction:number;dotDamage:number}|
 {kind:'burn';skill:string|null;amount:number;dotDamage:number}|
 {kind:'frame';dt:number;hidden:boolean;petrifiedMultiplier:number;poisonVulnerability:number;burnCritMultiplier:number|null;hpBefore:number}
));
type Charge={dps:number;until:number};
type PoisonGroup={source:Source;charges:Charge[];until:number};
type Tick={at:number;kind:'poison'|'bleed'|'burn';source:Source;raw:number;hpBefore:number;effective:number};
function finite(n:number,min=0){return Number.isFinite(n)&&n>=min;}
const active=(a:Charge[],at:number)=>a.filter(c=>c.until>at);
const sum=(a:Charge[])=>a.reduce((s,c)=>s+c.dps,0);
export function replayHistoricalStatus(source:string,events:readonly Event[]){
 if(source!==STATUS_SOURCE)throw Error('wrong source');
 const groups=new Map<string,PoisonGroup>(); let bleed:Charge[]=[],bleedSource:Source|null=null,burnSkill:string|null=null;
 let poisonUntil=0,bleedUntil=0,burnUntil=0,burnDps=0,burnAcc=0,poisonClock=0,bleedClock=0,burnClock=0,prev=0;
 const ticks:Tick[]=[];
 for(const e of events){
 if(!finite(e.at)||e.at<prev)throw Error('unordered time');prev=e.at;
 if(e.kind==='poison'){
 if(!finite(e.dps)||!finite(e.duration)||e.duration<=0)throw Error('poison inputs');
 const key=e.source.skill??'?',old=groups.get(key);
 let charges=old&&old.until>e.at?active(old.charges,e.at):[];
 charges.push({dps:e.dps,until:e.at+e.duration});
 if(charges.length>3)charges=charges.sort((a,b)=>b.until-a.until).slice(0,3);
 groups.set(key,{source:e.source,charges,until:Math.max(...charges.map(c=>c.until))});
 poisonUntil=Math.max(poisonUntil,e.at+e.duration);continue;
 }
 if(e.kind==='bleed'){
 if(!finite(e.rawHit)||!finite(e.fraction)||!finite(e.dotDamage,-1)||e.rawHit<=0||e.fraction<=0)throw Error('bleed inputs');
 bleed=active(bleed,e.at);bleed.push({dps:e.rawHit*e.fraction*(1+e.dotDamage)/3,until:e.at+3});
 if(bleed.length>40)bleed.shift();bleedUntil=e.at+3;bleedSource=e.source;continue;
 }
 if(e.kind==='burn'){
 if(!finite(e.amount)||!finite(e.dotDamage,-1))throw Error('burn inputs');if(e.amount===0)continue;
 burnDps=((burnUntil>e.at?burnDps*(burnUntil-e.at):0)+e.amount*(1+e.dotDamage))/10;
 burnUntil=e.at+10;burnSkill=e.skill;continue;
 }
 if(!finite(e.dt)||!finite(e.hpBefore)||!finite(e.petrifiedMultiplier)||!finite(e.poisonVulnerability,-1))throw Error('frame inputs');
 let hp=e.hpBefore;if(hp===0)continue;
 const emit=(kind:Tick['kind'],source:Source,raw:number)=>{
 if(!finite(raw))throw Error('invalid result'); if(raw<=0)return;
 ticks.push({at:e.at,kind,source,raw,hpBefore:hp,effective:Math.max(0,Math.min(hp,raw))});hp-=raw;
 };
 if(e.hidden){
 if(poisonUntil>e.at){poisonUntil+=e.dt;poisonClock-=e.dt;for(const g of groups.values()){g.until+=e.dt;for(const c of g.charges)c.until+=e.dt;}}
 if(bleedUntil>e.at){bleedUntil+=e.dt;bleedClock-=e.dt;}
 if(burnUntil>e.at){burnUntil+=e.dt;burnClock-=e.dt;}
 }
 if(poisonUntil>e.at){
 poisonClock+=e.dt;if(poisonClock>=.5){poisonClock-=.5;
 for(const g of groups.values())if(g.until>e.at){g.charges=active(g.charges,e.at);
 emit('poison',g.source,Math.max(1,Math.round(sum(g.charges)*.5*(1+e.poisonVulnerability)*e.petrifiedMultiplier)));}
 }
 }else groups.clear();
 if(hp<=0)continue;
 if(bleedUntil>e.at){bleedClock+=e.dt;if(bleedClock>=.5){
 bleedClock-=.5;if(!bleedSource)throw Error('missing bleed source');
 emit('bleed',bleedSource,Math.max(1,Math.round(sum(active(bleed,e.at))*.5*e.petrifiedMultiplier)));
 }}
 if(hp<=0)continue;
 if(burnUntil>e.at){burnClock+=e.dt;if(burnClock>=.5){burnClock-=.5;
 if(e.burnCritMultiplier===null||!finite(e.burnCritMultiplier))throw Error('explicit burn crit outcome required');
 burnAcc+=burnDps*.5*e.burnCritMultiplier*e.petrifiedMultiplier;const raw=Math.floor(burnAcc);burnAcc-=raw;
 emit('burn',{skill:burnSkill,part:'Quemadura (talento)'},raw);
 }}else{burnDps=0;burnAcc=0;}
 }
 return {source,scope:'explicit historical replay; no card or full-game DPS',ticks,rawSubtotal:ticks.reduce((n,t)=>n+t.raw,0),effectiveSubtotal:ticks.reduce((n,t)=>n+t.effective,0),state:{poisonUntil,bleedUntil,burnUntil,poisonClock,bleedClock,burnClock,burnDps,burnAcc}};
}
