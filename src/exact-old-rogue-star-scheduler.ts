import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import layers from './old-client-job-factors.json' with {type:'json'};
export const SOUL_SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const MAIN_SHA=layers.sourceSHA;
type Power=Parameters<typeof estimateExactOldClientHit>[0]['powerSelection'];
type Kind='single'|'area'|'periodic'|'random-ground'|'mask'|'anchored'|'stars'|'flash';
type Row=[string,number,number,number,number,Power,boolean,Kind,number,number,number,number,number];
type Target={id:string;category:'normal'|'elite'|'boss';undead:boolean;primary:boolean};
type Cast={cast:number;released:true;anchorId?:string;anchors?:readonly string[];hpBefore?:number};
type Receipt={cast:number;event:string;targetId:string;outcome:'hit'|'miss';conditionMultiplier:number;time?:number};
type Input={version:string;mainSha:string;soulSha:string;skill:string;job:string;level:1;mode:'expedition'|'raid';duration:number;timing:{hastePct:number;skillCooldownHastePct:number;buffHastePct:number;endlessMultiplier:number;firstReadySeconds?:number};panel:Parameters<typeof estimateExactOldClientHit>[1];targets:readonly Target[];casts:readonly Cast[];receipts:readonly Receipt[];scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;includeOperands?:boolean};
type Event={cast:number;event:string;time:number;target:Target;base:number;nativeMultiplier:number;part:string};
type LedgerRow={id:string;src:string;cast:number;event:string|null;time:number;target:string|null;targetId:string|null;damage:number|null;status:string;base?:number;nativeMultiplier?:number;part?:string;operand?:ReturnType<typeof historicalNativeOperand>};
export const ROGUE_STAR_SOURCE={version:'0.28.31',mainSha:MAIN_SHA,soulSha:SOUL_SHA,serverVerified:false};
const rows:Record<string,Row>={
 back_stab:['rogue',525,525,6,6,'melee',false,'single',1,0,0,0,3909078],
 raid:['rogue',228,228,9,9,'max-melee-ranged',true,'area',1,0,0,0,3909703],
 intimidate:['rogue',253,253,8,8,'melee',false,'single',1,0,0,0,3910752],
 steal_coin:['rogue',160,160,5,5,'melee',false,'single',1,0,0,0,3911147],
 graffiti:['rogue',16,16,14,14,'max-melee-ranged',true,'periodic',14,.5,.5,0,3911602],
 fatal_menace:['shadow_chaser',92,92,9,9,'melee',true,'area',1,0,0,0,3763235],
 feint_bomb:['shadow_chaser',307,307,12,12,'melee',true,'area',1,1.2,0,0,3764921],
 reproduce:['shadow_chaser',146,146,12,12,'melee',true,'random-ground',6,.3,.2,0,3766776],
 masquerade:['shadow_chaser',10,10,11,11,'ranged',false,'mask',4,0,.06,0,3768686],
 tornado_kick:['taekwon',31,46.5,2.2,8,'max-all',true,'area',1,0,0,0,3445958],
 heel_drop:['taekwon',180,270,2.6,6,'max-all',false,'single',1,0,0,0,3446228],
 roundhouse:['taekwon',29,43.5,1.8,8,'max-all',true,'area',1,0,0,0,3446513],
 warmth_sun:['star_gladiator',12,12,16,16,'melee',true,'periodic',16,.5,.5,0,3940485],
 solar_burst:['star_gladiator',72,72,9,9,'melee',true,'anchored',1,0,0,1,3941189],
 full_moon_kick:['star_gladiator',80,80,9,9,'melee',true,'area',1,0,0,0,3941606],
 new_moon_kick:['star_gladiator',440,440,8,8,'melee',false,'anchored',1,0,0,.5,3942049],
 falling_star:['star_gladiator',77,77,8,8,'melee',false,'stars',4,.4,0,.7,3943050],
 gravity_control:['star_emperor',10,10,16,16,'melee',true,'area',1,.4,0,0,3820605],
 flash_kick:['star_emperor',308,308,8,8,'melee',false,'flash',3,0,1.5,.5,3815564],
 nova_explosion:['star_emperor',268,268,12,12,'melee',true,'area',1,0,0,0,3818221]
};
const chains:Record<string,readonly string[]>={thief:['thief'],rogue:['thief','rogue'],shadow_chaser:['thief','rogue','shadow_chaser'],taekwon:['taekwon'],star_gladiator:['taekwon','star_gladiator'],star_emperor:['taekwon','star_gladiator','star_emperor']};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0,named=(x:unknown):x is string=>typeof x==='string'&&!!x.trim(),eps=1e-7;
export function exactOldRogueStarDefinition(skill:string){if(!Object.hasOwn(rows,skill))return null;const [owner,rawBase,base,rawCD,cd,power,area,kind,slots,delay,gap,side,offset]=rows[skill];return {owner,rawBase,base,rawCD,cd,power,area,kind,slots,delay,gap,side,offset,secondaryBase:skill==='flash_kick'?78:null};}
const buffs:Record<string,{owner:string;cd:number;duration:number;effect:string}>={
 divest_weapon:{owner:'rogue',cd:13,duration:8,effect:'up to 2 nearby targets; weaken 35%, no direct attack'},
 auto_shadow_spell:{owner:'shadow_chaser',cd:22,duration:10,effect:'20% per skill hit, copied bolt selection; not direct damage; no proc recursion inferred'},
 sprint:{owner:'taekwon',cd:18,duration:5,effect:'speed +35%, no damage'},
 union:{owner:'star_gladiator',cd:40,duration:15,effect:'damage +20%, haste +20, speed +15%; no direct damage'},
 universe_stance:{owner:'star_emperor',cd:24,duration:12,effect:'armor +1; three 4s segments: blessing +15%, reduction +15%, haste +20; no direct damage'}
};
export function exactOldRogueStarBuffReference(skill:string,job:string){const x=Object.hasOwn(buffs,skill)?buffs[skill]:null;if(!x||!Object.hasOwn(chains,job)||!chains[job].includes(x.owner))return null;return {...x,skill,version:'0.28.31',sourceSHA:SOUL_SHA,directDamage:null,dps:null,scope:'semantic reference only, not applied to scheduler'};}
export function canScheduleRogueStar(job:string,skill:string){const d=exactOldRogueStarDefinition(skill);return !!d&&Object.hasOwn(chains,job)&&chains[job].includes(d.owner);}
export function scheduleExactOldRogueStar(i:Input){
 if(!i||i.version!=='0.28.31'||i.soulSha!==SOUL_SHA||i.mainSha!==MAIN_SHA||i.level!==1||i.scenario!=='unmodified-direct-midpoint'||!Object.hasOwn(chains,i.job)||!['expedition','raid'].includes(i.mode)||!fin(i.duration)||i.duration<=0||i.duration>120||!fin(i.cb)||i.cb<1||i.cb>2.5||typeof i.advanced!=='boolean'||!i.timing||!i.panel||!Array.isArray(i.targets)||!Array.isArray(i.casts)||!Array.isArray(i.receipts)||!i.targets.length||i.targets.length>100||i.receipts.length>30000)return null;
 const d=exactOldRogueStarDefinition(i.skill),path=chains[i.job],t=i.timing;
 if(!d||!path.includes(d.owner)||![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.endlessMultiplier,t.firstReadySeconds??.4].every(fin)||t.endlessMultiplier<=0)return null;
 const cd=d.cd/(1+(t.hastePct+t.skillCooldownHastePct+t.buffHastePct)/100)*t.endlessMultiplier;
 if(!fin(cd)||cd<.05)return null;
 const targets=new Map<string,Target>();
 for(const x of i.targets){if(!x||!named(x.id)||targets.has(x.id)||!['normal','elite','boss'].includes(x.category)||typeof x.undead!=='boolean'||typeof x.primary!=='boolean')return null;targets.set(x.id,x);}
 if([...targets.values()].filter(x=>x.primary).length!==1)return null;
 const nominal:number[]=[];for(let time=t.firstReadySeconds??.4;time<i.duration-eps;time+=cd)nominal.push(time);
 if(nominal.length>2400||nominal.length*(d.kind==='flash'?10:d.slots)*targets.size>30000)return null;
 const casts=new Map<number,Cast>();
 for(const c of i.casts){
  if(!c||!Number.isInteger(c.cast)||c.cast<1||c.cast>nominal.length||c.released!==true||casts.has(c.cast))return null;
  const anchorNeeded=['single','anchored','flash'].includes(d.kind);
  if(anchorNeeded&&!targets.has(c.anchorId??'')||!anchorNeeded&&c.anchorId!==undefined)return null;
  if(['stars','mask','flash'].includes(d.kind)){
   const count=d.kind==='flash'?3:4;
   if(!Array.isArray(c.anchors)||!c.anchors.length||c.anchors.length>count||new Set(c.anchors).size!==c.anchors.length||c.anchors.some((x:string)=>!targets.has(x))||d.kind==='flash'&&c.anchors[0]!==c.anchorId)return null;
  }else if(c.anchors!==undefined)return null;
  if(i.skill==='nova_explosion'&&(!fin(c.hpBefore)||c.hpBefore<1)||i.skill!=='nova_explosion'&&c.hpBefore!==undefined)return null;
  casts.set(c.cast,c);
 }
 const events=new Map<string,Event>(),unconfirmed:LedgerRow[]=[];
 function add(cast:number,key:string,time:number,base:number,anchor:string|null|undefined,side:number,part:string,only:boolean){
  if(time>=i.duration-eps)return;
  for(const target of only?[targets.get(anchor!)!]:targets.values()){
   const factor=anchor&&target.id!==anchor?side:1;
   const k=JSON.stringify([cast,key,target.id]);
   if(events.has(k))throw Error('duplicate internally generated event');
   events.set(k,{cast,event:key,time,target,base,nativeMultiplier:factor,part:anchor&&target.id!==anchor?'native-splash':part});
  }
 }
 for(let j=0;j<nominal.length;j++){
  const cast=j+1,release=nominal[j],c=casts.get(cast);
  if(!c){unconfirmed.push({id:'rogue-star:cast:'+cast,src:i.skill,cast,time:release,event:null,target:null,targetId:null,damage:null,status:'unconfirmed-cast'});continue;}
  if(d.kind==='single'||d.kind==='anchored')add(cast,'hit:1',release+d.delay,d.base,c.anchorId,d.side,'direct',d.kind==='single');
  else if(d.kind==='mask'||d.kind==='stars')c.anchors!.forEach((anchor,k)=>add(cast,(d.kind==='mask'?'mask:':'star:')+(k+1),release+d.delay+k*d.gap,d.base,anchor,d.side,'direct',d.kind==='mask'));
  else if(d.kind==='flash'){
   add(cast,'kick',release,308,c.anchorId,0,'direct',true);
   c.anchors!.forEach((anchor,k)=>{for(let slot=1;slot<=3;slot++)add(cast,'marked-star:'+(k+1)+':'+slot,release+slot*1.5,78,anchor,.5,'marked-star',false);});
  }else for(let slot=1;slot<=d.slots;slot++)add(cast,'pulse:'+slot,release+d.delay+(slot-1)*d.gap,d.base,null,0,d.kind==='periodic'?'periodic-direct':'direct',false);
 }
 if(events.size>30000)return null;
 const receipts=new Map<string,Receipt>();
 for(const r of i.receipts){const key=JSON.stringify([r?.cast,r?.event,r?.targetId]),e=events.get(key);
  if(!e||receipts.has(key)||!['hit','miss'].includes(r.outcome)||!fin(r.conditionMultiplier)||r.outcome==='hit'&&r.conditionMultiplier<=0||r.time!==undefined&&(!fin(r.time)||Math.abs(r.time-e.time)>eps))return null;receipts.set(key,r);
 }
 const ledger:LedgerRow[]=[...unconfirmed];
 for(const [key,e] of events){const r=receipts.get(key),target=e.target;
  let damage:number|null=null,status='unknown',operand:ReturnType<typeof historicalNativeOperand>|undefined;
  if(r?.outcome==='miss'){damage=0;status='explicit-miss';}
  else if(r){const hit=estimateExactOldClientHit({version:'0.28.31',soulSha:SOUL_SHA,skill:i.skill,owner:d.owner,prePowerComponent:e.base,powerSelection:d.power,area:d.area},i.panel,{version:'0.28.31',mainSha:MAIN_SHA,job:i.job,rank:path.length as 1|2|3,mode:i.mode,target:target.category,undead:target.undead,scenario:i.scenario,cb:i.cb,advanced:i.advanced,skillConditionMultiplier:r.conditionMultiplier*e.nativeMultiplier},true);if(hit){damage=hit.normal;status='hit-estimate';if(i.includeOperands)operand=historicalNativeOperand(hit);}}
  ledger.push({id:'rogue-star:event:'+key,src:i.skill,cast:e.cast,event:e.event,time:e.time,target:target.id,targetId:target.id,base:e.base,nativeMultiplier:e.nativeMultiplier,part:e.part,damage,status,...(operand?{operand}:{})});
 }
 ledger.sort((a,b)=>a.time-b.time||a.cast-b.cast);
 const all=ledger.reduce((n,e)=>n+(e.damage??0),0),primary=ledger.filter(e=>e.targetId===null||targets.get(e.targetId)?.primary),pri=primary.reduce((n,e)=>n+(e.damage??0),0),allComplete=ledger.every(e=>e.damage!==null),primaryComplete=primary.every(e=>e.damage!==null);
 return {source:ROGUE_STAR_SOURCE,skill:i.skill,definition:d,timing:{cd,cycle:cd},nominalCasts:nominal.map((release,n)=>({cast:n+1,release})),nominalCD:cd,nominalReleaseTimes:nominal,ledger,hpTransitions:i.skill==='nova_explosion'?[...casts.values()].map(c=>({cast:c.cast,before:c.hpBefore,after:Math.max(1,c.hpBefore!*.94),selfCost:c.hpBefore!-Math.max(1,c.hpBefore!*.94)})):[],aggregate:{knownDamage:all,unknownEvents:ledger.filter(e=>e.damage===null).length,allDamage:allComplete?all:null,primaryDamage:primaryComplete?pri:null,nominalAllDps:allComplete?all/i.duration:null,nominalPrimaryDps:primaryComplete?pri/i.duration:null,actualGameDps:null as null},scope:'explicit Lv1 historical relative hit receipts only; no geometry inference, buffs, mark state, echo, cards, extra count, talent or dynamic target selection'};
}
