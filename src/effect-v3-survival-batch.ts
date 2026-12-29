/** Standalone survival/dodge reference contracts. No HP mutation, generated
 * damage/healing, V2 changes, or implicit cooldown/tick phase. */
import {resolveEffectV3Card,type EffectV3Card,type EffectV3CardInput,type EffectV3Mode,type EffectV3Target,type EffectV3TraceRow,type EffectV3Detail} from './effect-v3-event-contract.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {RAID_GS_RULES} from './card-gs-rules.ts';
import {immutableJson} from './version-core.ts';

export const EFFECT_V3_SURVIVAL_SCHEMA='jerry-effect-events-survival-batch-v3.1' as const;
export const EFFECT_V3_SURVIVAL_IMPLEMENTED=[4143,4197,4372,4490,4983] as const;
type CardId=typeof EFFECT_V3_SURVIVAL_IMPLEMENTED[number];
type Ready=Partial<Record<CardId,boolean>>;
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type HP={maxHp?:number;hpAtCheck?:number};
export type SurvivalBatchEvent=Common&(
 {kind:'start'}|
 ({kind:'health-check';confirmedCheck?:boolean;readyBefore?:Ready;averageHit?:number;targets?:readonly EffectV3Target[]}&HP)|
 ({kind:'hurt';hpBefore?:number;damageBeforeEffect?:number;confirmedHpLoss?:number;readyBefore?:Ready;averageHit?:number;targets?:readonly EffectV3Target[];fatalCheckConfirmed?:boolean;healthCheckConfirmed?:boolean}&HP)|
 ({kind:'dodge';successful?:boolean;readyBefore?:Ready}&HP)|
 ({kind:'heal-tick';activationEventId:string;confirmedTick?:boolean}&HP)|
 {kind:'fox-hit';activationEventId:string;eligibleHitConfirmed?:boolean;chargesBefore?:number;damageBasis?:number;chainTargets?:readonly EffectV3Target[]}
);
export type SurvivalBatchScenario={schema:typeof EFFECT_V3_SURVIVAL_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];events:readonly SurvivalBatchEvent[];cardStep?:number};
type SurvivalDetail=EffectV3Detail|
 {kind:'shield';mechanic:string;capacity:number;maxHp:number;rate:number;duration:number;until:number}|
 {kind:'heal-rate';mechanic:string;rate:number;duration:number;until:number}|
 {kind:'charges';mechanic:string;before:number;after:number;bounceCap:number;activationEventId:string};
export type SurvivalBatchTrace=Omit<EffectV3TraceRow,'detail'>&{detail:SurvivalDetail};
export type SurvivalBatchResult={schema:typeof EFFECT_V3_SURVIVAL_SCHEMA;mode:EffectV3Mode;referenceOnly:true;cards:readonly EffectV3Card[];unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly SurvivalBatchTrace[];limitations:readonly string[]};
const ids=EFFECT_V3_SURVIVAL_IMPLEMENTED as readonly number[];
const modes=['ordinary','pvp','guild-war','battlefield','world-boss'];
const nn=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const integer=(x:unknown):x is number=>nn(x)&&Number.isSafeInteger(x);
const EPS=1e-8;
const keys:Readonly<Record<CardId,readonly string[]>>={4143:['hp','secs','red','heal','cd'],4197:['cd','inv'],4372:['hp','shield','secs','cd','r','mult'],4490:['cd','secs','dmg','shots','bounce','pct','setBounce','setDmg','range'],4983:['heal','cd']};
const limits=[
 'Reference-only exact numeric registry and displayed descriptions, not actual game parity.',
 'Only ordinary mode calculated; the five descriptions do not specify competitive/world-boss scaling.',
 'All HP, fatal-hit priority, low-HP checks, dodge outcomes, cooldown readiness and target/basis context are explicit. No inferred heal or HP mutation.',
 'No initial cooldown assumption; activation requires caller-confirmed ready state and cannot contradict known previous cooldown. Multi-copy/priority ambiguity remains unknown.',
 '4143 recovery is per confirmed tick, not a scheduled/full-window total. Healing requested and HP-capped amounts are separate.',
 '4372 shield capacity is not actual absorbed damage. Burst only with supplied average hit and player-origin targets.',
 '4490 uses exact ordinary partner 4263 for documented set bonus; no stacking with a second set implementation. Foxfire charges are separate from buff duration and require explicit pre-charge state, exact activation and ordered targets. No generated hits, unknown refresh/expiry after buff remains unresolved.',
 '4197 fatal input must be confirmed after other mitigation/protection; no claim that the candidate would win a competing trigger.',
] as const;
function exact(input:EffectV3CardInput,cardStep=1_000_000):EffectV3Card|null{
 const c=resolveEffectV3Card(input,cardStep);
 if(!c||![...ids,4263].includes(c.canonicalId))return null;
 // No hero versions are documented for these five identities. Only catalog
 // registered raid offsets are allowed, not arbitrary IDs sharing a remainder.
 if(c.registryId!==c.canonicalId)return null;
 if(c.catalogId!==c.registryId){
  const difficulty=RAID_DIFFICULTIES.find(d=>d.idOffset*cardStep+c.registryId===c.catalogId);
  if(!difficulty||!RAID_GS_RULES[c.registryId])return null;
  if(difficulty.id===0?c.level!==7&&(c.level<18||c.level>22):c.level!==12+Math.min(difficulty.id,5))return null;
 }else if(c.level===7||c.level>12)return null;
 if(ids.includes(c.canonicalId)&&!keys[c.canonicalId as CardId].every(key=>nn(c.params[key])))return null;
 return Object.freeze({...c,support:ids.includes(c.canonicalId)?'implemented':'known-unsupported'});
}
function validTargets(targets:readonly EffectV3Target[]|undefined){
 return targets===undefined||Array.isArray(targets)&&targets.length<=200&&new Set(targets.map(t=>t.id)).size===targets.length&&targets.every(t=>!!t.id&&typeof t.id==='string'&&nn(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean');
}
function validate(s:SurvivalBatchScenario){
 if(s.schema!==EFFECT_V3_SURVIVAL_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||
 !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0)throw Error('Invalid survival batch scenario');
 let time=-1;const seen=new Set<string>();
 for(const e of s.events){
  if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!nn(e.time)||e.time>7200||e.time<time||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||!['start','health-check','hurt','dodge','heal-tick','fox-hit'].includes(e.kind))throw Error('Invalid survival event order');
  seen.add(e.id);time=e.time;
  const fields=e as unknown as Record<string,unknown>;
  for(const k of ['maxHp','hpBefore','hpAtCheck','damageBeforeEffect','confirmedHpLoss','averageHit','damageBasis','chargesBefore'])if(fields[k]!==undefined&&!nn(fields[k]))throw Error('Invalid survival operand: '+k);
  for(const k of ['confirmedCheck','fatalCheckConfirmed','healthCheckConfirmed','successful','confirmedTick','eligibleHitConfirmed'])if(fields[k]!==undefined&&typeof fields[k]!=='boolean')throw Error('Invalid survival context: '+k);
  if('maxHp' in e&&(e.maxHp===0||e.maxHp!==undefined&&e.hpAtCheck!==undefined&&e.hpAtCheck>e.maxHp))throw Error('Invalid max HP');
  if(e.kind==='hurt'&&(e.maxHp!==undefined&&e.hpBefore!==undefined&&e.hpBefore>e.maxHp||e.confirmedHpLoss!==undefined&&e.hpBefore!==undefined&&e.confirmedHpLoss>e.hpBefore))throw Error('Invalid hurt HP');
  if('readyBefore' in e&&e.readyBefore!==undefined&&Object.entries(e.readyBefore).some(([k,v])=>!ids.includes(Number(k))||typeof v!=='boolean'))throw Error('Invalid readiness map');
  if('activationEventId' in e&&(!e.activationEventId||e.activationEventId===e.id))throw Error('Invalid activation event identity');
  if(e.kind==='fox-hit'&&e.chargesBefore!==undefined&&!integer(e.chargesBefore))throw Error('Invalid foxfire charges');
  if('targets' in e&&!validTargets(e.targets)||'chainTargets' in e&&!validTargets(e.chainTargets))throw Error('Invalid target list');
 }
}
type Activation={id:string;time:number;until:number;lastTick?:number;charges?:number;bounce?:number;uncertain?:boolean};
export function simulateEffectV3SurvivalBatch(s:SurvivalBatchScenario):SurvivalBatchResult{
 validate(s);
 const cards:EffectV3Card[]=[],unresolved:SurvivalBatchResult['unresolved'][number][]=[],rows:SurvivalBatchTrace[]=[];
 for(const input of s.cards){
  const c=exact(input,s.cardStep);
  if(c)cards.push(c);else unresolved.push({card:{...input},reason:'Exact supported registration/version or description unavailable'});
 }
 const groups=new Map<number,EffectV3Card[]>();
 for(const c of cards)groups.set(c.canonicalId,[...(groups.get(c.canonicalId)??[]),c]);
 const active=new Map<CardId,EffectV3Card>(),activations=new Map<CardId,Activation>();
 const partner=groups.get(4263)??[];
 const emit=(c:EffectV3Card,e:SurvivalBatchEvent,status:SurvivalBatchTrace['status'],detail:SurvivalDetail)=>{
  rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:c.canonicalId,registryId:c.registryId,catalogId:c.catalogId,level:c.level,slotId:c.slotId,
   status,detail,parameters:c.params,provenance:c.provenance,...(c.canonicalId===4490&&partner.length===1?{relatedSources:partner}:{})});
 };
 const note=(c:EffectV3Card,e:SurvivalBatchEvent,status:SurvivalBatchTrace['status'],mechanic:string,reason:string)=>emit(c,e,status,{kind:'eligibility',mechanic,reason});
 for(const id of EFFECT_V3_SURVIVAL_IMPLEMENTED){
  const group=groups.get(id)??[];
  if(group.length!==1){for(const c of group)note(c,s.events[0],'unknown','duplicate','Multiple card versions/copies; priority and stacking unresolved.');continue;}
  const c=group[0];
  if(s.mode!=='ordinary')note(c,s.events[0],'unknown','mode','Exact scaling and eligibility not documented for competitive/world-boss mode.');
  else if(id===4490&&partner.length>1)note(c,s.events[0],'unknown','九尾','Duplicate exact partner versions; set selection/stacking unresolved.');
  else active.set(id,c);
 }
 function ready(c:EffectV3Card,e:Extract<SurvivalBatchEvent,{readyBefore?:Ready}>){
  const prior=activations.get(c.canonicalId as CardId);
  const explicit=e.readyBefore?.[c.canonicalId as CardId];
  if(explicit===false){note(c,e,'excluded','cooldown','Caller-confirmed not ready.');return false;}
  if(explicit!==true){note(c,e,'unknown','cooldown','Explicit ready state required; no implicit first activation.');return false;}
  if(prior&&e.time-prior.time+EPS<c.params.cd){note(c,e,'unknown','cooldown','Ready assertion contradicts prior modeled activation and documented interval.');return false;}
  return true;
 }
 function healing(c:EffectV3Card,e:SurvivalBatchEvent,rate:number,hp:HP){
  if(!nn(hp.maxHp)||hp.maxHp<=0){note(c,e,'unknown','heal','Maximum HP needed for requested heal.');return;}
  const requestedHp=hp.maxHp*rate;
  emit(c,e,'modeled',{kind:'survival',mechanic:'heal',rate,requestedHp,...(hp.hpAtCheck===undefined?{}:{appliedHp:Math.min(requestedHp,hp.maxHp-hp.hpAtCheck)})});
  if(hp.hpAtCheck===undefined)note(c,e,'unknown','heal cap','Actual pre-heal HP missing; applied heal unavailable.');
 }
 function health(c:EffectV3Card,e:Extract<SurvivalBatchEvent,{kind:'hurt'|'health-check'}>){
  const id=c.canonicalId as CardId,p=c.params;
  if(e.kind==='hurt'){
   if(e.confirmedHpLoss===0){note(c,e,'excluded','low HP','No confirmed positive HP loss for this hurt-path trigger.');return;}
   if(e.confirmedHpLoss===undefined||e.healthCheckConfirmed!==true){note(c,e,'unknown','low HP','Actual positive HP loss and explicit post-hit health check needed.');return;}
   if(e.hpBefore!==undefined&&e.hpAtCheck!==undefined&&Math.abs(e.hpBefore-e.confirmedHpLoss-e.hpAtCheck)>EPS){note(c,e,'unknown','low HP','HP operands contradict confirmed hurt loss.');return;}
  }else if(e.confirmedCheck!==true){note(c,e,'unknown','low HP','Explicit health-check event not confirmed.');return;}
  if(e.hpAtCheck===undefined||e.maxHp===undefined){note(c,e,'unknown','low HP','Exact HP and maximum required.');return;}
  if(e.hpAtCheck===0||e.hpAtCheck/e.maxHp>=p.hp){note(c,e,'excluded','low HP','Living player must be strictly below documented HP threshold.');return;}
  if(!ready(c,e))return;
  const a={id:e.id,time:e.time,until:e.time+p.secs};activations.set(id,a);
  if(id===4143){
   emit(c,e,'modeled',{kind:'survival',mechanic:'mitigation',rate:p.red,duration:p.secs,until:a.until});
   emit(c,e,'modeled',{kind:'heal-rate',mechanic:'low HP recovery',rate:p.heal,duration:p.secs,until:a.until});
  }else{
   emit(c,e,'modeled',{kind:'shield',mechanic:'low HP shield',capacity:e.maxHp*p.shield,maxHp:e.maxHp,rate:p.shield,duration:p.secs,until:a.until});
   if(e.averageHit===undefined||e.targets===undefined){note(c,e,'unknown','shield burst','Explicit average-hit and player-origin target distances needed.');return;}
   const targets=e.targets.filter(t=>t.alive&&t.distance<=p.r+EPS);
   if(!targets.length)note(c,e,'modeled','shield burst','No eligible live supplied targets.');
   for(const t of targets)emit(c,e,'modeled',{kind:'damage',targetId:t.id,amount:e.averageHit*p.mult,base:e.averageHit,multiplier:p.mult,radius:p.r,mechanic:'shield burst'});
  }
 }
 for(const e of s.events){
  if(e.kind==='hurt'||e.kind==='health-check'){
   for(const id of [4143,4372] as const){const c=active.get(id);if(c)health(c,e);}
   const c=active.get(4197);
   if(c&&e.kind==='hurt'){
    const p=c.params;
    if(e.hpBefore===undefined||e.damageBeforeEffect===undefined||e.fatalCheckConfirmed!==true){note(c,e,'unknown','fatal protection','Explicit fatal check after competing mitigation/protection required.');continue;}
    if(e.hpBefore<=0||e.damageBeforeEffect<=0||e.damageBeforeEffect<e.hpBefore){note(c,e,'excluded','fatal protection','Not a positive fatal incoming hit on a living player.');continue;}
    if(!ready(c,e))continue;
    activations.set(4197,{id:e.id,time:e.time,until:e.time+p.inv});
    emit(c,e,'modeled',{kind:'survival',mechanic:'fatal-protection',retainedHp:1});
    emit(c,e,'modeled',{kind:'survival',mechanic:'immunity',duration:p.inv,until:e.time+p.inv});
   }
  }else if(e.kind==='heal-tick'){
   const c=active.get(4143);if(!c)continue;
   const a=activations.get(4143);
   if(!a||a.id!==e.activationEventId||e.confirmedTick!==true){note(c,e,'unknown','low HP heal tick','Confirmed recovery tick and exact active source required.');continue;}
   if(e.time<a.time+1||e.time>a.until){note(c,e,'excluded','low HP heal tick','Outside documented recovery window/cadence.');continue;}
   if(e.time===a.until){note(c,e,'unknown','low HP heal tick','Exact expiry ordering unresolved.');continue;}
   if(a.lastTick!==undefined&&e.time-a.lastTick+EPS<1){note(c,e,'excluded','low HP heal tick','One-second recovery spacing not reached.');continue;}
   a.lastTick=e.time;healing(c,e,c.params.heal,e);
  }else if(e.kind==='dodge'){
   for(const id of [4490,4983] as const){
    const c=active.get(id);if(!c)continue;
    if(e.successful===false){note(c,e,'excluded','dodge','Not a successful dodge.');continue;}
    if(e.successful!==true){note(c,e,'unknown','dodge','Successful dodge not confirmed.');continue;}
    if(!ready(c,e))continue;
    const p=c.params;
    if(id===4983){activations.set(id,{id:e.id,time:e.time,until:e.time});healing(c,e,p.heal,e);continue;}
    const old=activations.get(id);
    if(old&&(old.charges??0)>0){note(c,e,'unknown','foxfire refresh','Prior unspent charges may persist or be replaced; refresh behavior unresolved.');activations.set(id,{id:e.id,time:e.time,until:e.time+p.secs,uncertain:true});}
    else{
     const bounce=partner.length===1?p.setBounce:p.bounce;
     activations.set(id,{id:e.id,time:e.time,until:e.time+p.secs,charges:p.shots,bounce});
     emit(c,e,'modeled',{kind:'charges',mechanic:'foxfire armed',before:0,after:p.shots,bounceCap:bounce,activationEventId:e.id});
    }
    emit(c,e,'modeled',{kind:'modifier',mechanic:'dodge damage bonus',factor:1+(partner.length===1?p.setDmg:p.dmg),duration:p.secs,until:e.time+p.secs});
   }
  }else if(e.kind==='fox-hit'){
   const c=active.get(4490);if(!c)continue;
   const a=activations.get(4490);
   if(e.eligibleHitConfirmed===false){note(c,e,'excluded','foxfire','Not an eligible hit.');continue;}
   if(!a||a.id!==e.activationEventId||a.uncertain||e.eligibleHitConfirmed!==true||e.chargesBefore===undefined){note(c,e,'unknown','foxfire','Exact activation and explicit eligible pre-charge state required.');continue;}
   if(e.time>=a.until||e.time===a.time){note(c,e,'unknown','foxfire','Charge lifetime beyond buff and same-timestamp ordering unresolved.');continue;}
   if(a.charges!==e.chargesBefore){note(c,e,'unknown','foxfire','Charge state mismatch; no inferred consumption.');continue;}
   if(a.charges===0){note(c,e,'excluded','foxfire','No charges remaining.');continue;}
   if(a.bounce===undefined){note(c,e,'unknown','foxfire','Exact bounce cap unavailable.');continue;}
   const before=a.charges;a.charges--;
   emit(c,e,'modeled',{kind:'charges',mechanic:'foxfire consumed',before,after:a.charges,bounceCap:a.bounce,activationEventId:a.id});
   if(e.chainTargets===undefined||e.damageBasis===undefined){note(c,e,'unknown','foxfire','Explicit triggering-hit basis and ordered actual chain candidates required.');continue;}
   for(const t of e.chainTargets.slice(0,a.bounce)){
    if(!t.alive||t.distance>c.params.range+EPS){note(c,e,'unknown','foxfire','Invalid or out-of-range chain candidate; remaining hops not inferred.');break;}
    emit(c,e,'modeled',{kind:'damage',targetId:t.id,amount:e.damageBasis*c.params.pct,base:e.damageBasis,multiplier:c.params.pct,radius:c.params.range,mechanic:'foxfire chain'});
   }
   if(!e.chainTargets.length)note(c,e,'modeled','foxfire','No supplied chain target.');
  }
 }
 return immutableJson({schema:EFFECT_V3_SURVIVAL_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations:limits});
}
