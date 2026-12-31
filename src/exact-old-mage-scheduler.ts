/** Owner-private HANS 0.28.31 historical baseline cast/event schedule.
 * Includes no cards, echo/double, signature procs, live monster AI or actual
 * server timing. Only explicit per-cast confirmed hit receipts contribute. */
import {exactOldMagicDescriptor,estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import layers from './old-client-job-factors.json' with {type:'json'};
const soulSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const OLD_MAGE_SCHEDULER_SOURCE=Object.freeze({
 version:'0.28.31',mainSha:layers.sourceSHA,soulSha,scope:'owner-private historical nominal estimate',serverVerified:false,
 timingOffsets:{cooldown:3232822,haste:3217365,castTime:3228858,castCurve:3221156,initialReady:3227591,castRelease:3233600,boltDispatch:3252157,groundDispatch:3254000,orbit:3256707,zone:3259262}
});
type Skill='lightning'|'firebolt'|'coldbolt'|'soul_strike'|'napalm'|'frost_diver'|'thunderstorm'|'fire_wall'|'sight';
type Job='mage'|'wizard'|'sage'|'warlock'|'sorcerer';
type Target={id:string;category:'normal'|'elite'|'boss';undead:boolean;role:'primary'|'nearby'};
type Timing={hastePct:number;skillCooldownHastePct:number;buffHastePct:number;dex:number;castHasteRatio:number;skillCastHasteRatio:number;buffCastHasteRatio:number;endlessMultiplier:number;firstReadySeconds?:number};
type EventReceipt={cast:number;slot:number;targetId:string;outcome:'hit'|'miss';conditionMultiplier:number;time?:number};
type CastReceipt={cast:number;/** explicitly successful release */released:true;/** all spatial contacts are captured, only use for dynamic skills */contactsComplete?:boolean};
type Panel=Parameters<typeof estimateExactOldClientHit>[1];
type Input={version:string;mainSha:string;soulSha:string;skill:Skill;job:Job;level:1;mode:'expedition'|'raid';duration:number;
 timing:Timing;panel:Panel;targets:readonly Target[];receipts:readonly EventReceipt[];casts:readonly CastReceipt[];
 scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;includeOperands?:boolean};
type Definition={cooldown:number;cast:number;threshold:number;delay:number;gap:number;slots:number;targetSlots:number|null;spatial:'single'|'area'|'dynamic';activeSeconds?:number;part:string};
const definitions:Record<Skill,Definition>={
 lightning:{cooldown:7,cast:2.2,threshold:100,delay:.55,gap:.1,slots:1,targetSlots:1,spatial:'single',part:'Golpe'},
 firebolt:{cooldown:6,cast:1.9,threshold:100,delay:.45,gap:.1,slots:1,targetSlots:1,spatial:'single',part:'Golpe'},
 coldbolt:{cooldown:6,cast:2,threshold:100,delay:.45,gap:.1,slots:2,targetSlots:2,spatial:'single',part:'Golpe'},
 soul_strike:{cooldown:3.5,cast:1,threshold:100,delay:.25,gap:.15,slots:3,targetSlots:1,spatial:'single',part:'Golpe'},
 napalm:{cooldown:6,cast:2,threshold:100,delay:0,gap:0,slots:1,targetSlots:null,spatial:'area',part:'Golpe'},
 frost_diver:{cooldown:7,cast:2,threshold:100,delay:.55,gap:0,slots:1,targetSlots:1,spatial:'single',part:'Golpe'},
 thunderstorm:{cooldown:12,cast:1.2,threshold:150,delay:0,gap:.16,slots:7,targetSlots:null,spatial:'area',part:'Golpe'},
 fire_wall:{cooldown:14,cast:1.9,threshold:150,delay:0,gap:0,slots:3,targetSlots:null,spatial:'dynamic',activeSeconds:3.4,part:'Golpe'},
 sight:{cooldown:14,cast:0,threshold:100,delay:0,gap:0,slots:2,targetSlots:null,spatial:'dynamic',activeSeconds:8,part:'Golpe'}
};
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const named=(s:unknown):s is string=>typeof s==='string'&&!!s.trim();
const rankFor=(job:Job)=>job==='mage'?1:job==='sage'||job==='wizard'?2:3;
const approx=(a:number,b:number)=>Math.abs(a-b)<=1e-7;
type LedgerRow={id:string;version:string;src:Skill;part:string;time:number;target:string|null;cast:number;slot:number|null;
 status:'hit-estimate'|'explicit-miss'|'unknown';damage:number|null;reason:string;operand?:ReturnType<typeof historicalNativeOperand>};
export function exactOldMageTiming(skill:Skill,t:Timing){
 if(!Object.hasOwn(definitions,skill)||![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.dex,t.castHasteRatio,t.skillCastHasteRatio,t.buffCastHasteRatio,t.endlessMultiplier,t.firstReadySeconds??.4].every(finite)||t.endlessMultiplier<=0)return null;
 const q=definitions[skill],cooldown=q.cooldown/(1+(t.hastePct+t.skillCooldownHastePct+t.buffHastePct)/100)*t.endlessMultiplier;
 const cast=q.cast*Math.max(0,1-t.dex/q.threshold)/(1+t.castHasteRatio+t.skillCastHasteRatio+t.buffCastHasteRatio);
 const active=skill==='sight'?8:0; // Orbit waits for expiry before entering cooldown, other skills start cooldown at release.
 return {cast,cooldown,firstReady:t.firstReadySeconds??.4,cycle:cast+cooldown+active};
}
function timeFor(skill:Skill,q:Definition,release:number,slot:number){return release+q.delay+(skill==='coldbolt'?0:(slot-1)*q.gap);}
export function scheduleExactOldMage(input:Input){
 if(input.version!=='0.28.31'||input.mainSha!==layers.sourceSHA||input.soulSha!==soulSha||input.level!==1||
  !['mage','wizard','sage','warlock','sorcerer'].includes(input.job)||!Object.hasOwn(definitions,input.skill)||
  !['raid','expedition'].includes(input.mode)||input.scenario!=='unmodified-direct-midpoint'||!finite(input.duration)||input.duration<=0||input.duration>600||
  !Array.isArray(input.targets)||!input.targets.length||input.targets.length>100||!Array.isArray(input.casts)||!Array.isArray(input.receipts)||
  input.receipts.length>20000||!finite(input.cb)||input.cb<1||input.cb>2.5||typeof input.advanced!=='boolean')return null;
 const q=definitions[input.skill],timing=exactOldMageTiming(input.skill,input.timing),desc=exactOldMagicDescriptor(input.skill);
 if(!timing||!desc||timing.cycle<=0)return null;
 const targets=new Map<string,Target>();
 for(const t of input.targets){if(!t||!named(t.id)||targets.has(t.id)||!['normal','elite','boss'].includes(t.category)||typeof t.undead!=='boolean'||!['primary','nearby'].includes(t.role))return null;targets.set(t.id,t);}
 if([...targets.values()].filter(t=>t.role==='primary').length!==1)return null;
 const nominal:{cast:number;begin:number;release:number}[]=[];
 for(let begin=timing.firstReady,i=1;begin+timing.cast<=input.duration+1e-9;begin+=timing.cycle,i++){
  if(i>2000)return null;nominal.push({cast:i,begin,release:begin+timing.cast});
 }
 const byCast=new Map<number,CastReceipt>();
 for(const c of input.casts){if(!c||!Number.isSafeInteger(c.cast)||!nominal[c.cast-1]||c.released!==true||byCast.has(c.cast)||c.contactsComplete!==undefined&&typeof c.contactsComplete!=='boolean')return null;byCast.set(c.cast,c);}
 const receipts=new Map<string,EventReceipt>(),bySlot=new Map<string,EventReceipt[]>(),byCastTarget=new Map<string,string>();
 for(const e of input.receipts){
  const cast=e?nominal[e.cast-1]:undefined;
  if(!e||!cast||!byCast.has(e.cast)||!targets.has(e.targetId)||!Number.isSafeInteger(e.slot)||e.slot<1||e.slot>q.slots||!['hit','miss'].includes(e.outcome)||!finite(e.conditionMultiplier))return null;
  if(q.spatial==='dynamic'){
   if(!finite(e.time)||e.time<cast.release||e.time>Math.min(input.duration,cast.release+q.activeSeconds!)+1e-9||input.skill==='sight'&&e.time>=cast.release+q.activeSeconds!)return null;
  }else{
   const expected=timeFor(input.skill,q,cast.release,e.slot);
   if(expected>input.duration+1e-9||e.time!==undefined&&(!finite(e.time)||!approx(e.time,expected)))return null;
  }
  const key=JSON.stringify([e.cast,e.slot,e.targetId,q.spatial==='dynamic'?e.time:null]);
  if(receipts.has(key))return null;receipts.set(key,e);
  if(input.skill==='coldbolt'){
   const tk=JSON.stringify([e.cast,e.targetId]);
   if(byCastTarget.has(tk))return null;byCastTarget.set(tk,key);
  }
  const sk=JSON.stringify([e.cast,e.slot]),row=bySlot.get(sk)??[];
  if(q.spatial==='single'&&row.length)return null;row.push(e);bySlot.set(sk,row);
 }
 // Sight shares hitBy gate across both orbs for the same target. Time
 // receipts should respect that gate, not invent hits from orbit speed.
 if(input.skill==='sight'){
  const gate=.6/(1+input.timing.skillCooldownHastePct/100),latest=new Map<string,number>();
  for(const e of [...receipts.values()].filter(e=>e.outcome==='hit').sort((a,b)=>a.time!-b.time!)){
   const prior=latest.get(e.targetId);if(prior!==undefined&&e.time!-prior<gate-1e-7)return null;
   latest.set(e.targetId,e.time!);
  }
 }
 if(input.skill==='fire_wall'){
  const latest=new Map<string,number>();
  for(const e of [...receipts.values()].filter(e=>e.outcome==='hit').sort((a,b)=>a.time!-b.time!)){
   const key=JSON.stringify([e.cast,e.slot,e.targetId]),prior=latest.get(key);
   if(prior!==undefined&&e.time!-prior<.35-1e-7)return null;latest.set(key,e.time!);
  }
 }
 const rows:LedgerRow[]=[];let ordinal=0;
 function add(cast:number,slot:number|null,time:number,targetId:string|null,e?:EventReceipt){
  const row={id:'nominal:'+ ++ordinal,version:'0.28.31',src:input.skill,part:q.part,time,target:targetId,cast,slot};
  if(!e){rows.push({...row,status:'unknown',damage:null,reason:'未提供實際命中／未命中回執，不推定命中。'});return;}
  if(e.outcome==='miss'){rows.push({...row,status:'explicit-miss',damage:0,reason:'明確未命中，不屬傷害事件。'});return;}
  const t=targets.get(e.targetId)!;
  // Napalm generic At secondary damage factor .7. Soul Strike fixed
  // undead flag doubles that hit, separate from character bossUndead.
  const nativeCondition=(input.skill==='napalm'&&t.role==='nearby'?.7:1)*(input.skill==='soul_strike'&&t.undead?2:1);
  const r=estimateExactOldClientHit(desc!,input.panel,{version:'0.28.31',mainSha:input.mainSha,job:input.job,rank:rankFor(input.job),mode:input.mode,target:t.category,undead:t.undead,scenario:input.scenario,cb:input.cb,advanced:input.advanced,skillConditionMultiplier:e.conditionMultiplier*nativeCondition},true);
  rows.push({...row,status:r?'hit-estimate':'unknown',damage:r?.normal??null,...(input.includeOperands&&r?{operand:historicalNativeOperand(r)}:{}),reason:r?'同源舊版指定命中與中點倍率；非實測。':'角色倍率或必要條件缺失。'});
 }
 for(const c of nominal){
  const cast=byCast.get(c.cast);
  if(q.spatial==='dynamic'){
   const actual=[...receipts.values()].filter(e=>e.cast===c.cast).sort((a,b)=>a.time!-b.time!);
   for(const e of actual)add(c.cast,e.slot,e.time!,e.targetId,e);
   if(!cast?.contactsComplete)add(c.cast,null,c.release,null);
  }else{
   for(let slot=1;slot<=q.slots;slot++){
    const time=timeFor(input.skill,q,c.release,slot);if(time>input.duration+1e-9)continue;
    const r=bySlot.get(JSON.stringify([c.cast,slot]))??[];
    if(q.spatial==='single'){
     // Each bolt slot has one actual or explicitly missed target, not
     // a guessed random target. A missing receipt leaves target unknown.
     const e=r[0];add(c.cast,slot,time,e?.targetId??null,e);
    }else for(const t of targets.values()){
     const e=r.find(row=>row.targetId===t.id);add(c.cast,slot,time,t.id,e);
    }
   }
  }
 }
 rows.sort((a,b)=>a.time-b.time||a.cast-b.cast||((a.slot??0)-(b.slot??0)));
 const unknown=rows.filter(r=>r.damage===null).length,known=rows.reduce((n,r)=>n+(r.damage??0),0);
 const primary=rows.filter(r=>r.target!==null&&targets.get(r.target)?.role==='primary'),primaryUnknown=primary.some(r=>r.damage===null)||rows.some(r=>r.target===null&&r.damage===null);
 const primaryKnown=primary.reduce((n,r)=>n+(r.damage??0),0);
 const damageByTarget=[...targets.values()].map(t=>{
  const r=rows.filter(x=>x.target===t.id),known=r.reduce((n,x)=>n+(x.damage??0),0),unknown=r.filter(x=>x.damage===null).length;
  return {target:t.id,knownDamage:known,damage:unknown||rows.some(x=>x.target===null&&x.damage===null)?null:known,unknownEvents:unknown,hitCount:r.filter(x=>x.status==='hit-estimate').length};
 });
 return {source:OLD_MAGE_SCHEDULER_SOURCE,scope:'historical explicitly observed-contact nominal model',timing,nominalCasts:nominal,ledger:rows,damageByTarget,
  aggregate:{knownDamage:known,knownPrimaryDamage:primaryKnown,unknownEvents:unknown,allDamage:unknown?null:known,primaryDamage:primaryUnknown?null:primaryKnown,
   nominalKnownDps:known/input.duration,nominalAllDps:unknown?null:known/input.duration,nominalPrimaryDps:primaryUnknown?null:primaryKnown/input.duration,actualGameDps:null as null}};
}
