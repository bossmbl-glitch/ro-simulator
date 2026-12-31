/** Owner-private exact 0.28.31 ninja/gunslinger/soul-family direct event schedule.
 * Historical nominal timings, explicit contacts, no JERRY live or full DPS. */
import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import layers from './old-client-job-factors.json' with {type:'json'};
const soulSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const OLD_SPECIAL_SOURCE={version:'0.28.31',soulSha,mainSha:layers.sourceSHA,serverVerified:false,offsets:{registry:3396822,power:3228033,initial:3227318,cooldown:3232822,at:3252158,zone:3526240,aura:3255700,projectile:3238794,returnProjectileMain:673863,zenyMarkMain:644926,markMain:658006,ninja:3447593,gunslinger:3449571,kagerou:3652750,rebellion:3717403,soulLinker:3948028,soulReaper:3797257,alignment:3600573}};
type Job='ninja'|'kagerou_rank3'|'gunslinger'|'rebellion_rank3'|'soul_linker'|'soul_reaper';
type Skill='shuriken'|'kunai'|'huuma'|'flaming_petals'|'lightning_strike'|'triple_action'|'rapid_shower'|'spread_attack'|'desperado'|'ground_drift'|'tracking'|'esma'|'estin'|'estun'|'swirling_petal'|'spirit_charm'|'kunai_explosion'|'cross_slash'|'fire_dance'|'crimson_marker'|'hammer_of_god'|'espa'|'eswhoo'|'soul_curse'|'curse_explosion'|'soul_explosion';
type Def={owner:Job;base:number;cd:number;delay:number;gap:number;slots:number;contact:'single'|'area'|'anchored'|'dynamic'|'return';power:'ranged'|'magic'|'hybrid';area:boolean;window?:number;splash?:number;cast?:number;threshold?:number;offset:number};
const defs:Record<Skill,Def>={
 shuriken:{owner:'ninja',base:41.25,cd:4,delay:0,gap:0,slots:1,contact:'dynamic',power:'ranged',area:false,window:1.6,offset:3447593},
 kunai:{owner:'ninja',base:22.5,cd:5,delay:0,gap:0,slots:3,contact:'dynamic',power:'ranged',area:false,window:.9,offset:3447943},
 huuma:{owner:'ninja',base:55.5,cd:8,delay:0,gap:.9,slots:2,contact:'return',power:'ranged',area:false,window:4.5,cast:2,threshold:100,offset:3448289},
 flaming_petals:{owner:'ninja',base:30,cd:10,delay:0,gap:.1,slots:4,contact:'area',power:'hybrid',area:true,cast:4.9,threshold:150,offset:3448613},
 lightning_strike:{owner:'ninja',base:48,cd:12,delay:0,gap:0,slots:1,contact:'area',power:'hybrid',area:true,cast:5.2,threshold:150,offset:3448938},
 triple_action:{owner:'gunslinger',base:30,cd:4,delay:0,gap:0,slots:3,contact:'dynamic',power:'ranged',area:false,window:.9,offset:3449571},
 rapid_shower:{owner:'gunslinger',base:15,cd:6,delay:0,gap:.05,slots:5,contact:'dynamic',power:'ranged',area:false,window:.9,offset:3449896},
 spread_attack:{owner:'gunslinger',base:39,cd:8,delay:0,gap:0,slots:1,contact:'area',power:'ranged',area:true,offset:3450221},
 desperado:{owner:'gunslinger',base:27.6,cd:12,delay:0,gap:.14,slots:4,contact:'area',power:'ranged',area:true,offset:3450499},
 ground_drift:{owner:'gunslinger',base:51,cd:10,delay:.5,gap:0,slots:1,contact:'area',power:'ranged',area:true,cast:5,threshold:150,offset:3450794},
 tracking:{owner:'gunslinger',base:157.5,cd:10,delay:0,gap:0,slots:1,contact:'single',power:'ranged',area:false,cast:2,threshold:100,offset:3451151},
 esma:{owner:'soul_linker',base:197,cd:5,delay:.25,gap:0,slots:1,contact:'single',power:'magic',area:false,cast:2,threshold:100,offset:3948028},
 estin:{owner:'soul_linker',base:90,cd:6,delay:0,gap:0,slots:1,contact:'anchored',power:'magic',area:true,splash:1,cast:2.2,threshold:100,offset:3948510},
 estun:{owner:'soul_linker',base:79,cd:6,delay:0,gap:0,slots:1,contact:'single',power:'magic',area:false,cast:2,threshold:100,offset:3948965},
 swirling_petal:{owner:'kagerou_rank3',base:50,cd:9,delay:.3,gap:.18,slots:5,contact:'area',power:'ranged',area:true,offset:3652750},
 spirit_charm:{owner:'kagerou_rank3',base:291,cd:20,delay:0,gap:0,slots:1,contact:'area',power:'hybrid',area:true,offset:3653453},
 kunai_explosion:{owner:'kagerou_rank3',base:83,cd:8,delay:.6,gap:0,slots:1,contact:'anchored',power:'ranged',area:true,splash:.8,offset:3654647},
 cross_slash:{owner:'kagerou_rank3',base:90,cd:6,delay:0,gap:.14,slots:2,contact:'single',power:'ranged',area:false,offset:3659309},
 fire_dance:{owner:'rebellion_rank3',base:54,cd:8,delay:0,gap:.25,slots:2,contact:'area',power:'ranged',area:true,offset:3717403},
 crimson_marker:{owner:'rebellion_rank3',base:311,cd:4,delay:0,gap:0,slots:1,contact:'single',power:'ranged',area:false,offset:3718893},
 hammer_of_god:{owner:'rebellion_rank3',base:1200,cd:10,delay:.8,gap:0,slots:1,contact:'anchored',power:'ranged',area:true,splash:.4,offset:3721061},
 espa:{owner:'soul_reaper',base:200,cd:6,delay:.2,gap:0,slots:1,contact:'single',power:'magic',area:false,offset:3797257},
 eswhoo:{owner:'soul_reaper',base:22,cd:9,delay:.15,gap:.22,slots:3,contact:'anchored',power:'magic',area:true,splash:1,offset:3797860},
 soul_curse:{owner:'soul_reaper',base:8,cd:14,delay:0,gap:0,slots:1,contact:'area',power:'magic',area:true,offset:3798648},
 curse_explosion:{owner:'soul_reaper',base:61,cd:10,delay:.2,gap:0,slots:1,contact:'area',power:'magic',area:true,offset:3799890},
 soul_explosion:{owner:'soul_reaper',base:133,cd:8,delay:.25,gap:0,slots:1,contact:'anchored',power:'magic',area:false,splash:.5,offset:3802101}
};
type Target={id:string;category:'normal'|'elite'|'boss';undead:boolean;primary:boolean};
type Receipt={cast:number;slot:number;targetId:string;outcome:'hit'|'miss';time?:number;anchorId?:string;/** exact incoming target mark before this event, excluding unknown poison */markPct:number;cursed:boolean;conditionMultiplier:number};
type Cast={cast:number;released:true;contactsComplete?:boolean;souls?:number};
type Input={version:string;mainSha:string;soulSha:string;skill:Skill;job:Job;level:1;duration:number;mode:'raid'|'expedition';timing:{hastePct:number;skillCooldownHastePct:number;buffHastePct:number;endlessMultiplier:number;firstReadySeconds?:number;dex:number;castHasteRatio:number;skillCastHasteRatio:number;buffCastHasteRatio:number};panel:Parameters<typeof estimateExactOldClientHit>[1];targets:readonly Target[];casts:readonly Cast[];receipts:readonly Receipt[];scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;includeOperands?:boolean};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const approx=(a:number,b:number)=>Math.abs(a-b)<=1e-7;
const rank=(j:Job)=>j==='ninja'||j==='gunslinger'?1:j==='soul_linker'?2:3;
const allowed=(job:Job,o:Job)=>job===o||o==='ninja'&&job==='kagerou_rank3'||o==='gunslinger'&&job==='rebellion_rank3'||o==='soul_linker'&&job==='soul_reaper';
export function exactOldSpecialDefinition(s:string){return Object.hasOwn(defs,s)?{...defs[s as Skill]}:null;}
export function scheduleExactOldSpecial(i:Input){
 if(i.version!=='0.28.31'||i.mainSha!==layers.sourceSHA||i.soulSha!==soulSha||i.level!==1||!Object.hasOwn(defs,i.skill)||!['ninja','kagerou_rank3','gunslinger','rebellion_rank3','soul_linker','soul_reaper'].includes(i.job)||!allowed(i.job,defs[i.skill].owner)||!['raid','expedition'].includes(i.mode)||i.scenario!=='unmodified-direct-midpoint'||!fin(i.duration)||i.duration<=0||i.duration>600||!fin(i.cb)||i.cb<1||i.cb>2.5||typeof i.advanced!=='boolean'||!Array.isArray(i.targets)||!i.targets.length||i.targets.length>100||!Array.isArray(i.casts)||!Array.isArray(i.receipts)||i.receipts.length>30000)return null;
 const q=defs[i.skill],t=i.timing;
 if(![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.endlessMultiplier,t.firstReadySeconds??.4,t.dex,t.castHasteRatio,t.skillCastHasteRatio,t.buffCastHasteRatio].every(fin)||t.endlessMultiplier<=0)return null;
 const cd=q.cd/(1+(t.hastePct+t.skillCooldownHastePct+t.buffHastePct+(i.skill==="spirit_charm"?10:0))/100)*t.endlessMultiplier;const castTime=(q.cast??0)*Math.max(0,1-t.dex/(q.threshold??100))/(1+t.castHasteRatio+t.skillCastHasteRatio+t.buffCastHasteRatio);if(cd<=0)return null;
 const nominal:{cast:number;release:number}[]=[];
 for(let time=t.firstReadySeconds??.4,n=1;time+castTime<=i.duration+1e-9;time+=cd+castTime,n++){if(n>2000)return null;nominal.push({cast:n,release:time+castTime});}
 const targets=new Map<string,Target>();
 for(const x of i.targets){if(!x||typeof x.id!=='string'||!x.id.trim()||targets.has(x.id)||!['normal','elite','boss'].includes(x.category)||typeof x.undead!=='boolean'||typeof x.primary!=='boolean')return null;targets.set(x.id,x);}
 if(i.targets.filter(x=>x.primary).length!==1)return null;
 const casts=new Map<number,Cast>();for(const x of i.casts){if(!x||!Number.isInteger(x.cast)||!nominal[x.cast-1]||x.released!==true||casts.has(x.cast)||x.contactsComplete!==undefined&&typeof x.contactsComplete!=='boolean')return null;if(i.skill==="soul_explosion"&&(!Number.isInteger(x.souls)||x.souls!<0||x.souls!>10))return null;casts.set(x.cast,x);}
 const seen=new Set<string>(),bySlot=new Map<string,Receipt[]>(),anchor=new Map<number,string>();
 for(const r of i.receipts){
  const c=r?nominal[r.cast-1]:undefined;if(!r||!c||!casts.has(r.cast)||!Number.isInteger(r.slot)||r.slot<1||r.slot>q.slots||!targets.has(r.targetId)||!['hit','miss'].includes(r.outcome)||!fin(r.markPct)||typeof r.cursed!=='boolean'||!fin(r.conditionMultiplier))return null;
  const key=JSON.stringify([r.cast,r.slot,r.targetId]);if(seen.has(key))return null;seen.add(key);
  const expected=c.release+q.delay+(r.slot-1)*q.gap;
  if(q.contact==='dynamic'||q.contact==='return'){
   const upper=q.contact==='return'?c.release+(r.slot===1?q.gap:q.window!):expected+q.window!;
   if(!fin(r.time)||r.time<expected-1e-7||r.time>Math.min(i.duration,upper)+1e-7)return null;
  }else if(expected>i.duration+1e-7||r.time!==undefined&&(!fin(r.time)||!approx(r.time,expected)))return null;
  if(q.contact==='anchored'){if(!r.anchorId||!targets.has(r.anchorId)||anchor.has(r.cast)&&anchor.get(r.cast)!==r.anchorId)return null;anchor.set(r.cast,r.anchorId);}
  const sk=JSON.stringify([r.cast,r.slot]),slot=bySlot.get(sk)??[];
  if(q.contact==='single'&&slot.length)return null;slot.push(r);bySlot.set(sk,slot);
 }
 const ledger:{id:string;src:Skill;part:string;time:number;target:string|null;cast:number;slot:number;damage:number|null;status:string;postHitStatus:string|null;operand?:ReturnType<typeof historicalNativeOperand>}[]=[];
 const add=(cast:number,slot:number,time:number,targetId:string|null,r?:Receipt)=>{
  let damage:number|null=null,status='unknown-contact',postHitStatus:string|null=null,operand:ReturnType<typeof historicalNativeOperand>|undefined;
  if(r?.outcome==='miss'){damage=0;status='explicit-miss';}
  else if(r&&targetId!==null){const target=targets.get(targetId)!;
   // Target mark and curse state explicit before contact; no automatic stacking.
   const mark=1+r.markPct/100;
   const special=(i.skill==='hammer_of_god'&&r.markPct>0?1.5:1)*(r.cursed?(i.skill==='espa'?1.3:i.skill==='curse_explosion'?1.6:1):1);
   const splash=q.contact==='anchored'&&targetId!==r.anchorId?q.splash!:1;
   const base=i.skill==='soul_explosion'?Math.round((30+7*casts.get(cast)!.souls!)*4.42):q.base;
   const val=estimateExactOldClientHit({version:'0.28.31',soulSha,skill:i.skill,owner:q.owner,prePowerComponent:base,powerSelection:q.power,area:q.area},i.panel,{version:'0.28.31',mainSha:i.mainSha,job:i.job,rank:rank(i.job),mode:i.mode,target:target.category,undead:target.undead,scenario:i.scenario,cb:i.cb,advanced:i.advanced,skillConditionMultiplier:r.conditionMultiplier*mark*special*splash},true);
   if(val){damage=val.normal;status='hit-estimate';if(i.includeOperands)operand=historicalNativeOperand(val);}
   postHitStatus=i.skill==='cross_slash'?'incoming mark 15% 5s':i.skill==='crimson_marker'?'incoming mark 15% 10s':i.skill==='soul_curse'?'curse and incoming mark 15% 6s':i.skill==='spirit_charm'?'after attack: +15% damage and +10 haste 12s':i.skill==='esma'?'damage reduction 15% 2.5s':i.skill==='estun'?'stun 1.4s':null;
  }
  ledger.push({id:'special:'+String(ledger.length+1),src:i.skill,part:q.contact==='return'?(slot===1?'outbound':'return'):'direct',time,target:targetId,cast,slot,damage,status,postHitStatus,...(operand?{operand}:{})});
 };
 for(const c of nominal)for(let slot=1;slot<=q.slots;slot++){
  const time=c.release+q.delay+(slot-1)*q.gap;if(time>i.duration+1e-7)continue;
  const rs=bySlot.get(JSON.stringify([c.cast,slot]))??[];
  if(q.contact==='dynamic'||q.contact==='return'){for(const r of rs)add(c.cast,slot,r.time!,r.targetId,r);if(!casts.get(c.cast)?.contactsComplete)add(c.cast,slot,time,null);}
  else if(q.contact==='single'){const r=rs[0];add(c.cast,slot,time,r?.targetId??null,r);}
  else for(const x of i.targets){const r=rs.find(r=>r.targetId===x.id);add(c.cast,slot,time,x.id,r);}
 }
 ledger.sort((a,b)=>a.time-b.time||a.cast-b.cast||a.slot-b.slot);
 const known=ledger.reduce((n,e)=>n+(e.damage??0),0),unknownEvents=ledger.filter(e=>e.damage===null).length;
 const primary=ledger.filter(e=>e.target&&targets.get(e.target)?.primary),p=primary.reduce((n,e)=>n+(e.damage??0),0),pu=primary.some(e=>e.damage===null)||ledger.some(e=>e.target===null&&e.damage===null);
 return {source:OLD_SPECIAL_SOURCE,definition:{...q},timing:{cooldown:cd,castTime},nominalCasts:nominal,ledger,aggregate:{knownDamage:known,unknownEvents,allDamage:unknownEvents?null:known,primaryDamage:pu?null:p,nominalAllDps:unknownEvents?null:known/i.duration,nominalPrimaryDps:pu?null:p/i.duration,actualGameDps:null as null}};
}
