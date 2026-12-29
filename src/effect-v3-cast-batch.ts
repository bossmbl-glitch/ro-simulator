/** Cast/basic/kill extension candidate, independent of the initial event engine and frozen V2.
 * Do not combine row kinds into DPS or feed reference outcomes back as observed events. */
import {resolveEffectV3Card,type EffectV3Card,type EffectV3CardInput,type EffectV3Mode,type EffectV3Target,
 type EffectV3TraceRow,type EffectV3Detail} from './effect-v3-event-contract.ts';

export const EFFECT_V3_CAST_SCHEMA='jerry-effect-events-cast-batch-v3.1' as const;
export const EFFECT_V3_CAST_IMPLEMENTED=[4131,4134,4980,4638,4137,4146,4123] as const;
export const EFFECT_V3_CAST_KNOWN_UNSUPPORTED=[300009] as const;
type EventBase={id:string;time:number;evidence:'observed'|'scenario';actor?:'player'|'mercenary'};
type ChainContext={chainTargets?:readonly EffectV3Target[];hpBefore?:number;maxHp?:number};
/** chainTargets are an explicit preselected ordered candidate list, not an
 * inferred topology. Distance is measured from each effect's preceding hop.
 * The caller must verify this is the relevant in-game range check. */
export type CastBatchEvent=EventBase&(
 {kind:'start'}|
 {kind:'cast';skillId:string;countsForNineLives?:boolean;canDouble?:boolean;nineLivesCounterBefore?:number}|
 ({kind:'basic-hit';rolls?:Readonly<Partial<Record<4134|4980,number>>>;hitDamage?:number;
   learnedSkillIds?:readonly string[];selectedSkillId?:string;skillDamageBeforeEffect?:number}&ChainContext)|
 {kind:'double-cast';skillId:string;roll?:number;skillDamageBeforeEffect?:number;fromEcho?:boolean}|
 ({kind:'kill';targetId:string;targetKind:'normal'|'elite'|'boss';roll?:number;averageHit?:number}&ChainContext)|
 {kind:'move';continuousSeconds?:number;moveSpeedBonus?:number;tigerReady?:boolean;tigerQualified?:boolean}|
 {kind:'hit';targetId:string;eligibleForTiger?:boolean;damageBeforeEffect?:number;splashDamageBasis?:number;targets?:readonly EffectV3Target[]}
);
export type CastBatchScenario={schema:typeof EFFECT_V3_CAST_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];
 events:readonly CastBatchEvent[];cardStep?:number};
type BatchDetail=EffectV3Detail|
 {kind:'guarantee-double';skillId:string;counterBefore:number;counterAfter:number;required:number;guaranteed:boolean}|
 {kind:'passive-rate';mechanic:'lifesteal';rate:number;capRatePerSecond:number;alreadyInCardPanel:true}|
 {kind:'proc-skill';mechanic:string;skillId:string;factor:number;sourceDamage?:number;resultDamage?:number};
export type CastBatchTraceRow=Omit<EffectV3TraceRow,'detail'|'evidence'>&{detail:BatchDetail;evidence:EventBase['evidence']};
export type CastBatchResult={schema:typeof EFFECT_V3_CAST_SCHEMA;mode:EffectV3Mode;referenceOnly:true;cards:readonly EffectV3Card[];
 unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly CastBatchTraceRow[];limitations:readonly string[]};

const modes:readonly EffectV3Mode[]=['ordinary','pvp','guild-war','battlefield','world-boss'];
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const EPS=1e-8;
const supported=(id:number)=>(EFFECT_V3_CAST_IMPLEMENTED as readonly number[]).includes(id);
function validate(s:CastBatchScenario){
 if(s.schema!==EFFECT_V3_CAST_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length)throw Error('Invalid cast batch scenario');
 let time=-1;const seen=new Set<string>();
 for(const e of s.events){
  if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||!['observed','scenario'].includes(e.evidence)||e.actor!==undefined&&!['player','mercenary'].includes(e.actor)||
   e.kind==='start'&&time>=0)throw Error('Invalid cast batch event order');
  seen.add(e.id);time=e.time;
  for(const f of ['nineLivesCounterBefore','hitDamage','skillDamageBeforeEffect','hpBefore','maxHp','averageHit','continuousSeconds','moveSpeedBonus','damageBeforeEffect','splashDamageBasis'] as const){
   const value=(e as unknown as Record<string,unknown>)[f];if(value!==undefined&&!finite(value))throw Error('Invalid cast batch operand: '+f);
  }
  if('hpBefore' in e&&e.hpBefore!==undefined&&e.maxHp!==undefined&&e.hpBefore>e.maxHp||'maxHp' in e&&e.maxHp===0)throw Error('Invalid HP operands');
  if('roll' in e&&e.roll!==undefined&&(!finite(e.roll)||e.roll>=1))throw Error('Invalid random roll');
  if(e.kind==='basic-hit'&&e.rolls!==undefined&&Object.entries(e.rolls).some(([id,roll])=>!['4134','4980'].includes(id)||!finite(roll)||roll>=1))throw Error('Invalid random roll');
  if('skillId' in e&&(typeof e.skillId!=='string'||!e.skillId))throw Error('Invalid skill ID');
  if(e.kind==='cast'&&[e.countsForNineLives,e.canDouble].some(x=>x!==undefined&&typeof x!=='boolean'))throw Error('Invalid cast eligibility');
  if(e.kind==='cast'&&e.nineLivesCounterBefore!==undefined&&!Number.isInteger(e.nineLivesCounterBefore))throw Error('Invalid counter');
  if(e.kind==='double-cast'&&e.fromEcho!==undefined&&typeof e.fromEcho!=='boolean')throw Error('Invalid echo origin');
  if(e.kind==='basic-hit'&&e.learnedSkillIds!==undefined&&(!Array.isArray(e.learnedSkillIds)||
   new Set(e.learnedSkillIds).size!==e.learnedSkillIds.length||e.learnedSkillIds.some((id:unknown)=>typeof id!=='string'||!id)))throw Error('Invalid learned skills');
  if(e.kind==='move'&&[e.tigerReady,e.tigerQualified].some(x=>x!==undefined&&typeof x!=='boolean'))throw Error('Invalid tiger movement context');
  if(e.kind==='hit'&&(!e.targetId||(e.eligibleForTiger!==undefined&&typeof e.eligibleForTiger!=='boolean')))throw Error('Invalid tiger hit context');
  if(e.kind==='hit'&&e.targets!==undefined&&(!Array.isArray(e.targets)||e.targets.length>200||
   new Set(e.targets.map((t:EffectV3Target)=>t.id)).size!==e.targets.length||e.targets.some((t:EffectV3Target)=>typeof t.id!=='string'||!t.id||
    !finite(t.distance)||!['normal','elite','boss'].includes(t.kind)||typeof t.alive!=='boolean')))throw Error('Invalid tiger targets');
  if(e.kind==='kill'&&(!e.targetId||!['normal','elite','boss'].includes(e.targetKind)))throw Error('Invalid kill target');
  if('chainTargets' in e&&e.chainTargets!==undefined&&(!Array.isArray(e.chainTargets)||e.chainTargets.length>200||
   new Set(e.chainTargets.map((t:EffectV3Target)=>t.id)).size!==e.chainTargets.length||e.chainTargets.some((t:EffectV3Target)=>
    typeof t.id!=='string'||!t.id||!finite(t.distance)||!['normal','elite','boss'].includes(t.kind)||typeof t.alive!=='boolean')))throw Error('Invalid chain targets');
  if(!['start','cast','basic-hit','double-cast','kill','move','hit'].includes(e.kind))throw Error('Unknown cast batch event');
 }
}
const limits=[
 'Model only, based on existing exact project registry; not a statement of current game/runtime parity.',
 'Player events are the default. Explicit mercenary casts/basic hits are excluded for 4131 and 4980; other mercenary eligibility is unresolved.',
 'Caller explicitly supplies a complete event sequence and pre-effect damage, HP and target context. No inferred cast, death, target, proc or learned skill.',
 'This batch implements only listed exact canonical IDs; other sources are not summed or guessed.',
 '4131 cast-counter origin and non-doubleable skill interactions need explicit counting/eligibility. Generated echo casts are never emitted as actual events.',
 '4134 cap applies to passive lifesteal source; separate bat-hit healing remains reference-only. Registered short cooldown field has unresolved runtime ordering.',
 'Multiple copies and ambiguous hero/base priority remain unknown. Roll-based effects do not assume a uniform random skill distribution; missing RNG can make later cooldown unknown.',
 '300009 has source text but empty structured parameters; no DPS, duration or cadence invented. 4123 accepts base threshold or explicit qualified context only; reduced-speed formula (including competitive linkage halving), timer phase and splash basis are not inferred.',
] as const;

export function simulateEffectV3CastBatch(s:CastBatchScenario):CastBatchResult{
 validate(s);
 const cards:EffectV3Card[]=[],unresolved:CastBatchResult['unresolved'][number][]=[],rows:CastBatchTraceRow[]=[];
 for(const input of s.cards){
  const exact=resolveEffectV3Card(input,s.cardStep);
  if(!exact){unresolved.push({card:{...input},reason:'Exact numeric registration or description unavailable'});continue;}
  cards.push({...exact,support:supported(exact.canonicalId)?'implemented':'known-unsupported'});
 }
 const groups=new Map<number,EffectV3Card[]>();
 for(const card of cards)groups.set(card.canonicalId,[...(groups.get(card.canonicalId)??[]),card]);
 const emit=(card:EffectV3Card,e:CastBatchEvent,status:CastBatchTraceRow['status'],detail:BatchDetail)=>rows.push({
  ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:card.canonicalId,registryId:card.registryId,
  catalogId:card.catalogId,level:card.level,slotId:card.slotId,status,detail,parameters:card.params,provenance:card.provenance});
 const note=(card:EffectV3Card,e:CastBatchEvent,status:CastBatchTraceRow['status'],mechanic:string,reason:string)=>
  emit(card,e,status,{kind:'eligibility',mechanic,reason});
 const active=new Map<number,EffectV3Card>();
 for(const [id,group] of groups){
  if(!supported(id)){
   for(const card of group)note(card,s.events[0],'unknown','unsupported',card.description);
  }else if(group.length!==1){for(const card of group)note(card,s.events[0],'unknown','duplicate','Multiple copies; combination/priority not verified.');}
  else active.set(id,group[0]);
 }
 const c=(id:number)=>active.get(id);
 let nineLivesCounter=0,nineLivesUnknown=false,tigerPending=false,tigerPendingUnknown=false,lastTigerHit=-Infinity;
 type ProcState={until:number;uncertain:boolean};
 const cooldowns=new Map<number,ProcState>();
 // A missing roll means the cooldown state may change. An event within that
 // uncertain window can itself proc; propagate uncertainty until a quiet gap.
 function checkReady(card:EffectV3Card,e:CastBatchEvent,known:boolean){
  const state=cooldowns.get(card.canonicalId);if(!state||e.time>=state.until-EPS)return true;
  if(state.uncertain||!known){
   cooldowns.set(card.canonicalId,{until:e.time+card.params.cd,uncertain:true});
   note(card,e,'unknown','cooldown','Earlier possible proc or registered short-interval scope unresolved.');
  }else note(card,e,'excluded','cooldown','Earlier confirmed scenario proc has not reached cooldown.');
  return false;
 }
 const reserve=(card:EffectV3Card,e:CastBatchEvent,uncertain:boolean)=>cooldowns.set(card.canonicalId,{until:e.time+card.params.cd,uncertain});
 function roll(card:EffectV3Card,e:CastBatchEvent,supplied:number|undefined){
  if(card.params.chance>=1)return true;
  if(supplied===undefined){note(card,e,'eligible','rng','Trigger chance '+card.params.chance+'; no supplied result.');return undefined;}
  if(supplied>=card.params.chance){note(card,e,'excluded','rng','Supplied result outside trigger chance '+card.params.chance+'.');return false;}
  return true;
 }
 function chain(card:EffectV3Card,e:CastBatchEvent,targets:readonly EffectV3Target[]|undefined,base:number|undefined,
  multiplier:number,cap:number,mechanic:string,excluded?:string){
  if(targets===undefined||base===undefined){note(card,e,'unknown',mechanic,'Explicit damage basis and ordered chain targets required.');return undefined;}
  let count=0;
  for(const t of targets.slice(0,cap)){
   if(!t.alive||t.id===excluded||t.distance>card.params.range+EPS){note(card,e,'unknown',mechanic,'Invalid/dead/out-of-range chain candidate, remaining hops not inferred.');break;}
   emit(card,e,'modeled',{kind:'damage',targetId:t.id,amount:base*multiplier,base,multiplier,radius:card.params.range,mechanic});
   count++;
  }
  if(count===0&&targets.length===0)note(card,e,'modeled',mechanic,'No supplied eligible chain target.');
  return count;
 }
 const passive=c(4134);
 if(passive)emit(passive,s.events[0],'modeled',{kind:'passive-rate',mechanic:'lifesteal',rate:passive.params.ls,capRatePerSecond:.03,alreadyInCardPanel:true});
 for(const e of s.events){
  if(e.kind==='cast'){
   const unknown300009=groups.get(300009);
   if(unknown300009)for(const card of unknown300009)note(card,e,'unknown','時間支配','Registered description: '+card.description+'; structured fields, duration and DPS context unavailable.');
   const card=c(4131);if(!card)continue;const n=card.params.n;
   if(e.actor==='mercenary'){note(card,e,'excluded','cast count','Registered effect does not apply to mercenaries.');continue;}
   if(e.nineLivesCounterBefore!==undefined){
    if(e.nineLivesCounterBefore>=n){note(card,e,'unknown','cast count','Explicit counter outside registry range.');nineLivesUnknown=true;continue;}
    nineLivesCounter=e.nineLivesCounterBefore;nineLivesUnknown=false;
   }
   if(e.countsForNineLives===false){note(card,e,'excluded','cast count','Caller explicitly marked this cast uncounted.');continue;}
   if(e.countsForNineLives===undefined||nineLivesUnknown){
    note(card,e,'unknown','cast count','Explicit cast eligibility/counter needed; prior unknown cannot be treated as count zero.');nineLivesUnknown=true;continue;
   }
   const before=nineLivesCounter;
   if(before+1<n){
    nineLivesCounter=before+1;emit(card,e,'modeled',{kind:'guarantee-double',skillId:e.skillId,counterBefore:before,counterAfter:nineLivesCounter,required:n,guaranteed:false});
   }else if(e.canDouble!==true){
    note(card,e,'unknown','guaranteed double','Nth cast but skill double-cast legality/counter reset unverified.');nineLivesUnknown=true;
   }else{
    nineLivesCounter=0;
    emit(card,e,'modeled',{kind:'guarantee-double',skillId:e.skillId,counterBefore:before,counterAfter:0,required:n,guaranteed:true});
   }
  }else if(e.kind==='basic-hit'){
   const bat=c(4134);
   if(bat&&e.actor==='mercenary')note(bat,e,'unknown','bat chain','Mercenary eligibility not established in this player-event extension.');
   else if(bat&&checkReady(bat,e,false)){
    const hit=roll(bat,e,e.rolls?.[4134]);
    if(hit===undefined)reserve(bat,e,true);
    else if(hit){
     reserve(bat,e,false);
     const count=chain(bat,e,e.chainTargets,e.hitDamage,bat.params.pct,bat.params.n,'bat-chain');
     if(count===undefined)note(bat,e,'unknown','bat heal','Actual chain-target context required.');
     else if(count>0){
      if(e.maxHp===undefined)note(bat,e,'eligible','bat heal','Heal factor '+bat.params.heal+' per confirmed modeled target; maximum HP missing.');
      else{
       const requestedHp=e.maxHp*bat.params.heal*count;
       emit(bat,e,'modeled',{kind:'survival',mechanic:'heal',rate:bat.params.heal*count,requestedHp,
        ...(e.hpBefore===undefined?{}:{appliedHp:Math.min(requestedHp,e.maxHp-e.hpBefore)})});
      }
     }
    }
   }
   const doll=c(4980);
   if(doll&&e.actor==='mercenary')note(doll,e,'excluded','random learned skill','Registered effect does not apply to mercenaries.');
   else if(doll&&checkReady(doll,e,true)){
    const hit=roll(doll,e,e.rolls?.[4980]);
    if(hit===undefined)reserve(doll,e,true);
    else if(hit){
     if(!e.learnedSkillIds||!e.selectedSkillId||!e.learnedSkillIds.includes(e.selectedSkillId)){
      note(doll,e,'unknown','random learned skill','Selected skill must be explicitly registered in caller-supplied learned IDs.');reserve(doll,e,true);
     }else{
      reserve(doll,e,false);
      emit(doll,e,'modeled',{kind:'proc-skill',mechanic:'doll learned-skill replay',skillId:e.selectedSkillId,factor:doll.params.mult,
       ...(e.skillDamageBeforeEffect===undefined?{}:{sourceDamage:e.skillDamageBeforeEffect,resultDamage:e.skillDamageBeforeEffect*doll.params.mult})});
     }
    }
   }
  }else if(e.kind==='double-cast'){
   const echo=c(4638);if(!echo)continue;
   if(e.actor==='mercenary'){note(echo,e,'unknown','echo','Mercenary double-cast eligibility not established.');continue;}
   if(e.fromEcho){note(echo,e,'unknown','echo recursion','Replay-origin double-cast recursion not verified.');continue;}
   const hit=roll(echo,e,e.roll);
   if(hit)emit(echo,e,'modeled',{kind:'proc-skill',mechanic:'double-cast echo',skillId:e.skillId,factor:echo.params.mult,
    ...(e.skillDamageBeforeEffect===undefined?{}:{sourceDamage:e.skillDamageBeforeEffect,resultDamage:e.skillDamageBeforeEffect*echo.params.mult})});
  }else if(e.kind==='kill'){
   const loot=c(4137);
   if(e.actor==='mercenary'){for(const card of [loot,c(4146)])if(card)note(card,e,'unknown','kill','Mercenary kill attribution/eligibility not verified.');continue;}
   if(loot){
    if(e.targetKind==='normal')note(loot,e,'excluded','plunder','Only elite or boss kills.');
    else emit(loot,e,'modeled',{kind:'modifier',mechanic:'plunder damage buff',factor:1+loot.params.dmg,
     duration:loot.params.secs,until:e.time+loot.params.secs});
   }
   const ant=c(4146);
   if(ant&&checkReady(ant,e,true)){
    const hit=roll(ant,e,e.roll);
    if(hit===undefined)reserve(ant,e,true);
    else if(hit){
     reserve(ant,e,false);
     chain(ant,e,e.chainTargets,e.averageHit,ant.params.mult,ant.params.bounce,'ant chain',e.targetId);
    }
   }
  }else if(e.kind==='move'){
   const tiger=c(4123);if(!tiger)continue;const p=tiger.params;
   if(e.actor==='mercenary'){note(tiger,e,'unknown','tiger charge','Mercenary movement eligibility not verified.');continue;}
   if(e.tigerReady===false||e.tigerQualified===false){note(tiger,e,'excluded','tiger charge','Caller-confirmed cooldown or movement qualification false.');continue;}
   if(e.tigerReady!==true||e.time-lastTigerHit+EPS<p.cd){
    note(tiger,e,'unknown','tiger charge','Explicit readiness required and prior consumption interval cannot be contradicted.');tigerPendingUnknown=true;continue;
   }
   if(e.tigerQualified!==true&&(e.continuousSeconds===undefined||e.continuousSeconds<p.move)){
    note(tiger,e,'unknown','tiger charge','Movement below/without documented base threshold; reduced-speed formula not verified.');tigerPendingUnknown=true;continue;
   }
   if(tigerPending||tigerPendingUnknown){
    note(tiger,e,'unknown','tiger charge','Unconsumed charge overlap or earlier uncertain movement; stacking/reset not verified.');tigerPending=false;tigerPendingUnknown=true;continue;
   }
   tigerPending=true;note(tiger,e,'modeled','tiger charge','Ready next explicit eligible hit at registered base threshold or caller-confirmed qualification.');
  }else if(e.kind==='hit'){
   const tiger=c(4123);if(!tiger||!tigerPending&&!tigerPendingUnknown)continue;
   if(e.actor==='mercenary'){note(tiger,e,'unknown','tiger hit','Mercenary hit eligibility not verified.');continue;}
   if(e.eligibleForTiger===false){note(tiger,e,'excluded','tiger hit','Caller explicitly marked this hit ineligible.');continue;}
   if(e.eligibleForTiger!==true||tigerPendingUnknown){
    note(tiger,e,'unknown','tiger hit','Hit eligibility or pending charge not verified; no multiplier assumed.');
    // An unknown eligible hit could consume the charge. Keep state unresolved.
    tigerPending=false;tigerPendingUnknown=true;continue;
   }
   tigerPending=false;lastTigerHit=e.time;
   const p=tiger.params;
   emit(tiger,e,'modeled',{kind:'modifier',mechanic:'tiger charged hit',factor:p.mult,
    ...(e.damageBeforeEffect===undefined?{}:{resultDamage:e.damageBeforeEffect*p.mult,incrementDamage:e.damageBeforeEffect*(p.mult-1)})});
   if(e.splashDamageBasis===undefined||e.targets===undefined){
    note(tiger,e,'unknown','tiger splash','Explicit splash-hit damage basis and target distances needed; no inferred damage.');continue;
   }
   for(const t of e.targets)if(t.id!==e.targetId&&t.alive&&t.distance<=p.r+EPS)
    emit(tiger,e,'modeled',{kind:'damage',targetId:t.id,amount:e.splashDamageBasis*p.splash,base:e.splashDamageBasis,multiplier:p.splash,radius:p.r,mechanic:'tiger splash'});
  }
 }
 return {schema:EFFECT_V3_CAST_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations:limits};
}
