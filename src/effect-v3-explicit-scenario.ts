/** Pure user-configured reference schedule. It consumes no V2 ledger/run and
 * produces no actual/observed events, DPS, inferred movement, cooldown, RNG or
 * kill rates. Common assumptions can be projected to a single canonical card's
 * existing replay contract; detailed exact batch events remain opt-in. */
import {EVENT_REFERENCE_BATCHES} from './effect-v3-coverage-registry.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import {immutableJson,canonicalJson} from './version-core.ts';
import type {EffectV3Mode,EffectV3Target,EffectV3Event} from './effect-v3-event-contract.ts';
import type {CastBatchEvent} from './effect-v3-cast-batch.ts';
import type {KillBatchEvent} from './effect-v3-kill-batch.ts';
import type {InsanityEvent} from './effect-v3-insanity-batch.ts';
import type {FinalBatchEvent} from './effect-v3-final-batch.ts';
import type {SurvivalBatchEvent} from './effect-v3-survival-batch.ts';
import type {DodgeEffectEvent} from './effect-v3-dodge-batch.ts';
import type {ReactiveEvent} from './effect-v3-reactive-batch.ts';
import type {EffectHitEvent} from './effect-v3-hit-batch.ts';
import type {HitExtraEvent} from './effect-v3-hit-extra.ts';
import type {FinalReactiveEvent} from './effect-v3-final-reactive.ts';
import type {BoundlessStatusEvent} from './effect-v3-boundless-status-batch.ts';
import type {BoundlessThirdEvent} from './effect-v3-boundless-third.ts';
import type {BoundlessSecondaryEvent} from './effect-v3-boundless-secondary.ts';
import type {TimedEffectEvent} from './effect-v3-timed.ts';
import type {ExtraTimedEvent} from './effect-v3-extra-timed.ts';

export const EXPLICIT_SCENARIO_SCHEMA='jerry-explicit-reference-scenario-v3.1' as const;
export type ReferenceBatch=keyof typeof EVENT_REFERENCE_BATCHES;
type Actor='player'|'mercenary';
type TargetKind='normal'|'elite'|'boss';
type KillOrigin='ordinary'|'unknown'|'execute4357'|'firecracker4994'|'soul4399'|'corpse4607'|'lava4669'|'ant4681'|'servant4488'|'servant4685'|'chest4686'|'fox4687';
export type CommonEventKind='kill'|'revive'|'cast'|'basic-hit'|'hit'|'hurt'|'dodge'|'interval'|'move'|'main-attack'|'double-cast'|'health-check'|'fatal'|'movement-state'|'regen'|'rage-start'|'entry'|'opening-choice'|'poison-tick'|'turret-shot'|'shield-grant'|'shield-break'|'bee-spawn'|'bee-sting'|'cone-cast'|'time-rift-cast'|'holy-ray'|'hex-apply'|'rate-window'|'dragon-opportunity'|'serpent-opportunity'|'serpent-tick';
export type ExplicitSchedule=
 {kind:'once';at:number}|
 {kind:'count';firstAt:number;count:number;every:number}|
 {kind:'until-end';firstAt:number;every:number};
/** Optional user-entered per-event values. No field is filled from a V2
 * panel/ledger, and an absent field is never number zero/false by default.
 * geometryFor and basisFor isolate independent effect-specific assumptions. */
export type CommonAssumptions={
 actor?:Actor;targetId?:string;targetKind?:TargetKind;targetAlive?:boolean;cause?:KillOrigin;
 eligible?:boolean;confirmedHit?:boolean;confirmedHurt?:boolean;successful?:boolean;confirmedTrap?:boolean;
 confirmedCheck?:boolean;fatalCheckConfirmed?:boolean;healthCheckConfirmed?:boolean;fatalConfirmed?:boolean;
 skillId?:string;selectedSkillId?:string;learnedSkillIds?:readonly string[];offeredSkillIds?:readonly string[];
 countsForNineLives?:boolean;canDouble?:boolean;countsForDrain?:boolean;countsForJudgment?:boolean;eligibleForTiger?:boolean;
 fromEcho?:boolean;tigerReady?:boolean;tigerQualified?:boolean;ownerStationary?:boolean;stationaryCostApplies?:boolean;
 confirmedThroughout?:boolean;newBeeObserved?:boolean;dischargeConfirmed?:boolean;shieldGrantConfirmed?:boolean;existingShield?:boolean;summonConfirmed?:boolean;markActive?:boolean;linkedConfirmed?:boolean;soleBlastConfirmed?:boolean;strongestConfirmed?:boolean;rangeStatUnitConfirmed?:boolean;pathConfirmed?:boolean;forwardTargetConfirmed?:boolean;originConfirmed?:boolean;stackStateConfirmed?:boolean;confirmedTick?:boolean;basisConfirmed?:boolean;previousHitConfirmed?:boolean;nearestConfirmed?:boolean;keyEffectActive?:boolean;graceSelected?:boolean;confirmedSelection?:boolean;extraPick?:boolean;extraPicksAlreadyConsumed?:number;
 ragePoints?:number;confirmedRage?:boolean;roleJobId?:string;rebirth?:number;
 openingMode?:'expedition'|'raid'|'world-boss'|'tower'|'pvp'|'guild-war'|'battlefield'|'unknown';
 entryKind?:'first'|'reconnect'|'tower-continuation'|'unknown';regenSource?:'natural'|'movement'|'other';
 energyBasisKind?:'actual-hp-loss'|'damage-before-effect'|'independent-observed-base';flameOwner?:'player'|'target';intervalSource?:number;intervalChoice?:'damage'|'heal'|'next-main';
 averageHit?:number;hitDamage?:number;damageBeforeEffect?:number;skillDamageBeforeEffect?:number;maxHp?:number;hpBefore?:number;
 confirmedHpLoss?:number;hpAtCheck?:number;hpAtExecuteCheck?:number;maxTargetHp?:number;
 cooldownBeforeEffect?:number;cooldownBeforePenalty?:number;sharedCooldownRemaining?:number;amountBeforePenalty?:number;
 damageBasis?:number;basisFor?:number;chainBaseDamage?:number;splashDamageBasis?:number;
 referenceDpsBasis?:number;formulaMoveSpeedOperand?:number;formulaHpOperand?:number;
 continuousSeconds?:number;distanceSinceLastTrail?:number;moveSpeedBonus?:number;poisonStacks?:number;hasteRatio?:number;penetrationRatio?:number;falconTargetHp?:number;turretIndex?:number;angleFromFacing?:number;recent3SecDamage?:number;rangeStat?:number;activeCount?:number;windowDuration?:number;statFraction?:number;energyBefore?:number;shieldAmountConfirmed?:number;liveSummons?:number;flameBasisAmount?:number;priorOpportunityGap?:number;linkedDelay?:number;firstTickDelay?:number;tickIndex?:number;markStacks?:number;
 distance?:number;armor?:number;frozenBefore?:boolean;frozenAtDeath?:boolean;
 linkedSeriesId?:string;areaCenterId?:string;attackerId?:string;attackerKind?:TargetKind;
 rollByCard?:Readonly<Record<number,number>>;readyByCard?:Readonly<Record<number,boolean>>;counterBeforeByCard?:Readonly<Record<number,number>>;
 cooldowns?:Readonly<Record<string,number>>;
 geometryFor?:number;radiusTargets?:readonly EffectV3Target[];chainTargets?:readonly EffectV3Target[];splashTargets?:readonly EffectV3Target[];
 explicitTargetIds?:readonly string[];activeCharmIds?:readonly string[];
};
type ReplayEvent=EffectV3Event|CastBatchEvent|KillBatchEvent|InsanityEvent|FinalBatchEvent|SurvivalBatchEvent|DodgeEffectEvent|ReactiveEvent|EffectHitEvent|HitExtraEvent|FinalReactiveEvent|BoundlessStatusEvent|BoundlessThirdEvent|BoundlessSecondaryEvent|TimedEffectEvent|ExtraTimedEvent;
type ExactBody<T>=T extends {kind:'start'}?never:T extends {id:string;time:number;evidence:string}?Omit<T,'id'|'time'|'evidence'>:never;
export type ExactScenarioBody=ExactBody<ReplayEvent>;
export type ExplicitSeries={
 id:string;schedule:ExplicitSchedule;
 /** Common form shares an intentional scenario event across card projections.
  * Exact form is isolated to the indicated canonical card, for advanced
  * linked/instance events that the common form cannot safely invent. */
 template:{kind:CommonEventKind;fields?:CommonAssumptions}|{kind:'exact';canonicalId:number;event:ExactScenarioBody};
 /** One-based per-occurrence overrides; omitted fields inherit the explicitly
  * entered template. Use omit to remove inherited optional operands. */
 overrides?:readonly {index:number;fields?:Partial<CommonAssumptions>;omit?:readonly (keyof CommonAssumptions)[]}[];
};
export type ExplicitScenarioInput={schema:typeof EXPLICIT_SCENARIO_SCHEMA;duration:number;mode:EffectV3Mode;actor:Actor;series:readonly ExplicitSeries[]};
type ScenarioProvenance={source:'user-explicit-scenario';seriesId:string;occurrence:number;schedule:ExplicitSchedule;
 assumptionOnly:true;syntheticTargetId:boolean;inheritedContext:boolean};
export type ExplicitScenarioEvent={id:string;time:number;evidence:'scenario';kind:'start'|CommonEventKind|'exact';fields?:CommonAssumptions;
 exactCanonicalId?:number;exactEvent?:ExactScenarioBody;provenance:ScenarioProvenance|null};
export type ExplicitScenarioPlan={schema:typeof EXPLICIT_SCENARIO_SCHEMA;duration:number;mode:EffectV3Mode;actor:Actor;
 referenceOnly:true;source:'user-explicit-scenario';events:readonly ExplicitScenarioEvent[];assumptions:readonly string[]};
export type ExplicitProjection={schema:typeof EXPLICIT_SCENARIO_SCHEMA;canonicalId:number;batch:ReferenceBatch|null;
 source:'user-explicit-scenario';referenceOnly:true;mode:EffectV3Mode;duration:number;events:readonly ReplayEvent[];
 omissions:readonly {eventId:string;reason:string}[];addedDamage:null};

const modes:readonly EffectV3Mode[]=['ordinary','pvp','guild-war','battlefield','world-boss'];
const actors:readonly Actor[]=['player','mercenary'];
const kinds:readonly CommonEventKind[]=['kill','revive','cast','basic-hit','hit','hurt','dodge','interval','move','main-attack','double-cast','health-check','fatal','movement-state','regen','rage-start','entry','opening-choice','poison-tick','turret-shot','shield-grant','shield-break','bee-spawn','bee-sting','cone-cast','time-rift-cast','holy-ray','hex-apply','rate-window','dragon-opportunity','serpent-opportunity','serpent-tick'];
const numFields=['extraPicksAlreadyConsumed','ragePoints','rebirth','intervalSource','averageHit','hitDamage','damageBeforeEffect','skillDamageBeforeEffect','maxHp','hpBefore','confirmedHpLoss','hpAtCheck','hpAtExecuteCheck','maxTargetHp','cooldownBeforeEffect','cooldownBeforePenalty','sharedCooldownRemaining','amountBeforePenalty','damageBasis','basisFor','chainBaseDamage','splashDamageBasis','referenceDpsBasis','formulaMoveSpeedOperand','formulaHpOperand','continuousSeconds','distanceSinceLastTrail','moveSpeedBonus','poisonStacks','hasteRatio','penetrationRatio','falconTargetHp','turretIndex','angleFromFacing','recent3SecDamage','rangeStat','activeCount','windowDuration','statFraction','energyBefore','shieldAmountConfirmed','liveSummons','flameBasisAmount','priorOpportunityGap','linkedDelay','firstTickDelay','tickIndex','markStacks','distance','armor','geometryFor'] as const;
const boolFields=['targetAlive','eligible','confirmedHit','confirmedHurt','successful','confirmedTrap','confirmedCheck','fatalCheckConfirmed','healthCheckConfirmed','fatalConfirmed','countsForNineLives','canDouble','countsForDrain','countsForJudgment','eligibleForTiger','fromEcho','tigerReady','tigerQualified','ownerStationary','stationaryCostApplies','confirmedThroughout','newBeeObserved','dischargeConfirmed','shieldGrantConfirmed','existingShield','summonConfirmed','markActive','linkedConfirmed','soleBlastConfirmed','strongestConfirmed','rangeStatUnitConfirmed','pathConfirmed','forwardTargetConfirmed','originConfirmed','stackStateConfirmed','confirmedTick','basisConfirmed','previousHitConfirmed','nearestConfirmed','keyEffectActive','graceSelected','confirmedSelection','extraPick','confirmedRage','frozenBefore','frozenAtDeath'] as const;
const stringFields=['targetId','skillId','selectedSkillId','roleJobId','linkedSeriesId','areaCenterId','attackerId'] as const;
const arrayFields=['learnedSkillIds','offeredSkillIds','explicitTargetIds','activeCharmIds'] as const;
const geometryFields=['radiusTargets','chainTargets','splashTargets'] as const;
const enumFields={actor:actors,targetKind:['normal','elite','boss'],attackerKind:['normal','elite','boss'],
 cause:['ordinary','unknown','execute4357','firecracker4994','soul4399','corpse4607','lava4669','ant4681','servant4488','servant4685','chest4686','fox4687'],
 energyBasisKind:['actual-hp-loss','damage-before-effect','independent-observed-base'],flameOwner:['player','target'],
 openingMode:['expedition','raid','world-boss','tower','pvp','guild-war','battlefield','unknown'],
 entryKind:['first','reconnect','tower-continuation','unknown'],regenSource:['natural','movement','other'],intervalChoice:['damage','heal','next-main']} as const;
const mapFields=['rollByCard','readyByCard','counterBeforeByCard','cooldowns'] as const;
const allowedFields=new Set<string>([...numFields,...boolFields,...stringFields,...arrayFields,...geometryFields,...Object.keys(enumFields),...mapFields]);
const validId=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x&&!['__proto__','prototype','constructor'].includes(x);
const validSeriesId=(x:unknown):x is string=>validId(x)&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const integer=(x:unknown):x is number=>finite(x)&&Number.isSafeInteger(x);
const plain=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const validTarget=(t:unknown):t is EffectV3Target=>plain(t)&&validId(t.id)&&['normal','elite','boss'].includes(String(t.kind))&&typeof t.alive==='boolean'&&finite(t.distance);
const keyCard=(key:string)=>/^\d+$/.test(key)&&Number.isSafeInteger(Number(key))&&Number(key)>0;
const integerFields=new Set<string>(['extraPicksAlreadyConsumed','ragePoints','rebirth','intervalSource','basisFor','geometryFor','poisonStacks','turretIndex','activeCount','liveSummons','tickIndex','markStacks']);
const MAX_EVENTS=10000;
const assumptions=[
 'All events are explicitly configured scenario assumptions, never V2 direct evaluations or actual play observations.',
 'No default rate, first phase, RNG roll, HP progression, cooldown, eligible-hit flag, target geometry, learned skill, or extra pick is inferred. Missing operands stay absent.',
 'Uniform series repeats the exact supplied context for every occurrence unless an explicit per-occurrence override/omit changes it. No random sampling.',
 'Each kill without a target ID receives a unique synthetic scenario enemy ID solely for reference bookkeeping; no enemy is killed/generated by damage totals.',
 'Times use a half-open [0,duration) window. Ties follow input-series order and occurrence order. No hidden event is inserted except the explicit scenario start at zero.',
 'Projection is isolated to one canonical card; do not aggregate it as V2 damage or combine with automatic ledger-reference rows. Advanced entity/parent events remain explicit.',
] as const;
const batchKinds:Record<ReferenceBatch,readonly string[]>={
 core:['revive','hurt','cast','kill','interval','hit','main-attack','basic-hit'],
 hit:['hit','kill'],timed:['turret-shot','shield-grant','shield-break','shield-end','bee-spawn','bee-sting','cone-cast'],
 timedExtra:['time-rift-cast','holy-ray','hex-apply','hex-payment'],
 cast:['cast','basic-hit','double-cast','kill','move','hit'],dodge:['hurt','dodge','hit','rate-window','decoy-expire'],
 kill:['kill','hit','spawn','despawn','pickup','tick'],hitExtra:['hit','bite'],
 survival:['health-check','hurt','dodge','heal-tick','fox-hit'],reactive:['hurt','dodge','hit','sync-copy','kill'],
 boundlessStatus:['kill','skeleton-hit','hurt','shield-break','poison-hit','poison-tick','armor-hit'],
 insanity:['hurt','kill','transform','basic-hit','spawn','despawn','tick','explode','move','movement-state','cast','hit','regen','rage-start'],
 boundlessSecondary:['guardian-key','last-grace-hurt','prayer-light','army-dead','valkyrie-window','valkyrie-hit'],
 boundlessThird:['scythe-hit','dragon-opportunity','serpent-opportunity','serpent-tick','tidal-hit','time-cast'],
 finalReactive:['hit','kill','hurt','basic-hit','s6-form','fatal','lifesteal-hit','undying-expire'],
 final:['interval','move','hurt','hit','entry','opening-choice'],
};
function batchFor(canonicalId:number):ReferenceBatch|null{
 for(const [batch,ids] of Object.entries(EVENT_REFERENCE_BATCHES))if((ids as readonly number[]).includes(canonicalId))return batch as ReferenceBatch;
 return null;
}
/** JSON copy removes explicitly omitted optional undefined properties, never
 * converts NaN/Infinity into null, and rejects executable/non-plain payloads. */
function clean(value:unknown,depth=0):unknown{
 if(depth>20)throw Error('Scenario object too deep');
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Non-finite scenario value');return value;}
 if(Array.isArray(value)){
  if(value.length>20000)throw Error('Scenario array too large');
  return value.map(v=>{if(v===undefined)throw Error('Undefined scenario array value');return clean(v,depth+1);});
 }
 if(!plain(value))throw Error('Scenario requires plain data');
 const out:Record<string,unknown>=Object.create(null);
 for(const [k,v] of Object.entries(value)){
  if(!validId(k))throw Error('Invalid scenario key');
  if(v!==undefined)out[k]=clean(v,depth+1);
 }
 return out;
}
function validateFields(value:unknown):CommonAssumptions{
 if(value===undefined)return {};
 if(!plain(value))throw Error('Invalid scenario context');
 for(const k of Object.keys(value))if(!allowedFields.has(k))throw Error('Unknown scenario context field: '+k);
 for(const k of numFields){const v=value[k];if(v!==undefined&&(!finite(v)||integerFields.has(k)&&!integer(v)))throw Error('Invalid scenario operand: '+k);}
 for(const k of boolFields){const v=value[k];if(v!==undefined&&typeof v!=='boolean')throw Error('Invalid scenario boolean: '+k);}
 for(const k of stringFields){const v=value[k];if(v!==undefined&&!validId(v))throw Error('Invalid scenario identity: '+k);}
 for(const [k,options] of Object.entries(enumFields)){const v=value[k];if(v!==undefined&&!(options as readonly unknown[]).includes(v))throw Error('Invalid scenario choice: '+k);}
 for(const k of arrayFields){const v=value[k];if(v!==undefined&&(!Array.isArray(v)||v.length>200||!v.every(validId)||new Set(v).size!==v.length))throw Error('Invalid explicit identity list: '+k);}
 for(const k of geometryFields){const v=value[k];if(v!==undefined&&(!Array.isArray(v)||v.length>200||!v.every(validTarget)||new Set(v.map(t=>t.id)).size!==v.length))throw Error('Invalid explicit target list: '+k);}
 for(const k of mapFields){const v=value[k];if(v===undefined)continue;
  if(!plain(v)||Object.keys(v).length>100)throw Error('Invalid scenario map: '+k);
  for(const [key,x] of Object.entries(v)){
   if(k==='cooldowns'){if(!validId(key)||!finite(x))throw Error('Invalid cooldown operand');}
   else if(!keyCard(key)||k==='rollByCard'&&(!finite(x)||x>=1)||k==='readyByCard'&&typeof x!=='boolean'||k==='counterBeforeByCard'&&!integer(x))throw Error('Invalid card-specific scenario map');
  }
 }
 const f=value as CommonAssumptions;
 if(f.angleFromFacing!==undefined&&f.angleFromFacing>180||f.maxHp===0||f.maxTargetHp===0||f.hpBefore!==undefined&&f.maxHp!==undefined&&f.hpBefore>f.maxHp||
  f.confirmedHpLoss!==undefined&&f.hpBefore!==undefined&&f.confirmedHpLoss>f.hpBefore||
  f.hpAtCheck!==undefined&&f.maxHp!==undefined&&f.hpAtCheck>f.maxHp||
  f.hpAtExecuteCheck!==undefined&&f.maxTargetHp!==undefined&&f.hpAtExecuteCheck>f.maxTargetHp||
  f.extraPicksAlreadyConsumed!==undefined&&f.extraPicksAlreadyConsumed>2)throw Error('Invalid HP/selection context');
 return clean(f) as CommonAssumptions;
}
function times(schedule:ExplicitSchedule,duration:number):number[]{
 if(!plain(schedule)||!['once','count','until-end'].includes(schedule.kind))throw Error('Invalid scenario schedule');
 if(schedule.kind==='once'){
  if(!finite(schedule.at)||schedule.at>=duration)throw Error('Scenario time outside duration');
  return [schedule.at];
 }
 if(!finite(schedule.firstAt)||schedule.firstAt>=duration||!finite(schedule.every)||schedule.every<.001)throw Error('Invalid explicit interval');
 if(schedule.kind==='count'&&(!integer(schedule.count)||schedule.count<1||schedule.count>MAX_EVENTS))throw Error('Invalid explicit count');
 const result:number[]=[];
 for(let i=0;i<(schedule.kind==='count'?schedule.count:MAX_EVENTS+1);i++){
  const time=Number((schedule.firstAt+i*schedule.every).toFixed(9));
  if(time>=duration){
   if(schedule.kind==='count')throw Error('Explicit count extends beyond duration');
   break;
  }
  result.push(time);if(result.length>MAX_EVENTS)throw Error('Too many scenario events');
 }
 return result;
}
export function buildExplicitReferenceScenario(input:ExplicitScenarioInput):ExplicitScenarioPlan{
 if(input.schema!==EXPLICIT_SCENARIO_SCHEMA||!finite(input.duration)||input.duration<=0||input.duration>7200||
  !modes.includes(input.mode)||!actors.includes(input.actor)||!Array.isArray(input.series)||input.series.length>100)throw Error('Invalid explicit scenario');
 const seen=new Set<string>(),deadTargets=new Set<string>(),createdEntities=new Set<string>();
 const events:ExplicitScenarioEvent[]=[{id:'scenario:start',time:0,evidence:'scenario',kind:'start',provenance:null}];
 for(const series of input.series){
  if(!validSeriesId(series.id)||seen.has(series.id)||!plain(series.template))throw Error('Invalid/duplicate scenario series');
  seen.add(series.id);
  const scheduleTimes=times(series.schedule,input.duration);
  if(events.length+scheduleTimes.length>MAX_EVENTS)throw Error('Too many scenario events');
  const overrides=new Map<number,ExplicitSeries['overrides'] extends readonly (infer T)[]|undefined?T:never>();
  for(const override of series.overrides??[]){
   if(!integer(override.index)||override.index<1||override.index>scheduleTimes.length||overrides.has(override.index))throw Error('Invalid/duplicate occurrence override');
   if(series.template.kind==='exact')throw Error('Exact template overrides require separate explicit series');
   if(override.omit!==undefined&&(!Array.isArray(override.omit)||new Set(override.omit).size!==override.omit.length||override.omit.some((f:unknown)=>typeof f!=='string'||!allowedFields.has(f))))throw Error('Invalid context omit');
   validateFields(override.fields);overrides.set(override.index,override);
  }
  for(const [index,time] of scheduleTimes.entries()){
   const occurrence=index+1,id='scenario:'+series.id+':'+occurrence;
   let syntheticTargetId=false,fields:CommonAssumptions|undefined,exactCanonicalId:number|undefined,exactEvent:ExactScenarioBody|undefined;
   if(series.template.kind==='exact'){
    exactCanonicalId=series.template.canonicalId;
    if(!integer(exactCanonicalId)||HERO_BASE_CARD[exactCanonicalId]!==undefined)throw Error('Exact scenario requires canonical card ID');
    const batch=batchFor(exactCanonicalId);
    const raw=series.template.event;
    if(!batch||!plain(raw)||typeof raw.kind!=='string'||!batchKinds[batch].includes(raw.kind)||['id','time','evidence'].some(k=>Object.hasOwn(raw,k)))throw Error('Invalid exact batch event template');
    exactEvent=clean(raw) as ExactScenarioBody;
    // Exact events retain all operands supplied, no automatic target or parent
    // identity. Repeated exact death/entity IDs cannot mean new instances.
    if(raw.kind==='kill'&&validId(raw.targetId)){
     if(deadTargets.has(raw.targetId))throw Error('Duplicate explicit killed target ID');
     deadTargets.add(raw.targetId);
    }
    if(raw.kind==='spawn'&&validId(raw.entityId)){
     const entityKey=exactCanonicalId+':'+String(raw.source)+':'+raw.entityId;
     if(createdEntities.has(entityKey))throw Error('Duplicate explicit spawn entity ID');
     createdEntities.add(entityKey);
    }
   }else{
    if(!kinds.includes(series.template.kind))throw Error('Unknown common scenario event');
    const override=overrides.get(occurrence);
    const merged:Record<string,unknown>={...validateFields(series.template.fields),...validateFields(override?.fields)};
    for(const field of override?.omit??[])delete merged[field];
    fields=validateFields(merged);
    if(fields.actor===undefined)fields={...fields,actor:input.actor};
    if(series.template.kind==='kill'){
     if(fields.targetId===undefined){
      fields={...fields,targetId:'scenario-target:'+series.id+':'+occurrence};syntheticTargetId=true;
     }
     if(deadTargets.has(fields.targetId!))throw Error('Duplicate explicit killed target ID; each kill needs a distinct scenario instance');
     deadTargets.add(fields.targetId!);
    }
   }
   events.push({id,time,evidence:'scenario',kind:series.template.kind,...(fields?{fields}:{}),
    ...(exactCanonicalId===undefined?{}:{exactCanonicalId,exactEvent}),
    provenance:{source:'user-explicit-scenario',seriesId:series.id,occurrence,schedule:series.schedule,assumptionOnly:true,syntheticTargetId,inheritedContext:scheduleTimes.length>1}});
  }
 }
 // Stable sort preserves user series order for equal timestamps; start first.
 events.sort((a,b)=>a.time-b.time);
 return immutableJson(clean({schema:EXPLICIT_SCENARIO_SCHEMA,duration:input.duration,mode:input.mode,actor:input.actor,
  referenceOnly:true,source:'user-explicit-scenario',events,assumptions})) as ExplicitScenarioPlan;
}

function projectCommon(canonical:number,batch:ReferenceBatch,e:ExplicitScenarioEvent):ReplayEvent|string|undefined{
 const f=e.fields??{},m={id:e.id,time:e.time,evidence:'scenario' as const},kind=e.kind;
 const actor=f.actor,eligible=f.eligible,tk=f.targetKind,tid=f.targetId,skill=f.skillId;
 const roll=f.rollByCard?.[canonical],ready=f.readyByCard?.[canonical],counter=f.counterBeforeByCard?.[canonical];
 const targets=f.geometryFor===canonical?f.radiusTargets:undefined,chain=f.geometryFor===canonical?f.chainTargets:undefined,splash=f.geometryFor===canonical?f.splashTargets:undefined;
 const basis=f.basisFor===canonical?f.damageBasis:undefined,chainBasis=f.basisFor===canonical?f.chainBaseDamage:undefined,
  splashBasis=f.basisFor===canonical?f.splashDamageBasis:undefined;
 const area=f.areaCenterId&&targets!==undefined?{centerId:f.areaCenterId,targets}:undefined;
 const confirmedBasis=basis!==undefined&&f.basisConfirmed===true?{amount:basis,kind:'independent-observed-base' as const}:undefined;
 const energyBasis=basis!==undefined&&f.basisConfirmed===true&&f.energyBasisKind?{amount:basis,kind:f.energyBasisKind}:undefined;
 const commonHp={hpBefore:f.hpBefore,maxHp:f.maxHp},readyMap=ready===undefined?undefined:{[canonical]:ready},rollMap=roll===undefined?undefined:{[canonical]:roll};
 const countMap=counter===undefined?undefined:{[canonical]:counter};
 const exactTarget=tid!==undefined&&tk!==undefined&&f.targetAlive!==undefined&&f.distance!==undefined?
  {id:tid,kind:tk,alive:f.targetAlive,distance:f.distance}:undefined;
 const missingTarget='Explicit target identity and kind required.';
 const missingEligible='Explicit scenario qualifying eligibility required; absent is not true.';
 const missingSkill='Explicit skill ID required.';
 const interval=kind==='interval'&&f.intervalSource===canonical;
 if(actor==='mercenary'&&batch!=='cast'&&batch!=='insanity')return 'This reference batch has no verified mercenary actor contract; cannot silently treat it as player.';
 switch(batch){
  case 'core':
   if(canonical===4144&&kind==='revive')return {...m,kind,averageHit:f.averageHit,targets};
   if(canonical===4145&&kind==='cast')return !skill?missingSkill:{...m,kind,skillId:skill,cooldownBeforeEffect:f.cooldownBeforeEffect};
   if((canonical===4145||canonical===4363||canonical===4995)&&interval)return {...m,kind:'interval',canonicalId:canonical,choice:f.intervalChoice,maxHp:f.maxHp,hpBefore:f.hpBefore};
   if([4363,4988,4996].includes(canonical)&&kind==='hurt')return {...m,kind,...commonHp,damageBeforeEffect:f.damageBeforeEffect,confirmedHpLoss:f.confirmedHpLoss,averageHit:f.averageHit,targets,chainTargets:chain};
   if([4403,4994,4357].includes(canonical)&&kind==='kill')return !tid||!tk?missingTarget:{...m,kind,targetId:tid,targetKind:tk,
    cause:f.cause==='ordinary'||f.cause==='firecracker4994'||f.cause==='execute4357'?f.cause:'unknown',roll,cooldowns:f.cooldowns,averageHit:f.averageHit,targets};
   if(canonical===4995&&kind==='main-attack')return {...m,kind,damageBeforeEffect:f.damageBeforeEffect};
   if(canonical===4357&&kind==='hit')return !tid||!tk?missingTarget:{...m,kind,targetId:tid,targetKind:tk,hpAtExecuteCheck:f.hpAtExecuteCheck,maxTargetHp:f.maxTargetHp};
   if(canonical===4991&&kind==='basic-hit')return {...m,kind,roll,learnedSkillIds:f.learnedSkillIds,selectedSkillId:f.selectedSkillId,
    skillDamageBeforeEffect:f.skillDamageBeforeEffect,chainBaseDamage:chainBasis,chainTargets:chain,...commonHp};
   break;
  case 'cast':
   if(canonical===4131&&kind==='cast')return !skill?missingSkill:{...m,kind,actor,skillId:skill,countsForNineLives:f.countsForNineLives,canDouble:f.canDouble,nineLivesCounterBefore:counter};
   if((canonical===4134||canonical===4980)&&kind==='basic-hit')return {...m,kind,actor,rolls:rollMap,hitDamage:f.hitDamage,
    chainTargets:chain,learnedSkillIds:f.learnedSkillIds,selectedSkillId:f.selectedSkillId,skillDamageBeforeEffect:f.skillDamageBeforeEffect,...commonHp};
   if(canonical===4638&&kind==='double-cast')return !skill?missingSkill:f.fromEcho===undefined?'Explicit echo-origin classification required; absent is not false.':{...m,kind,actor,skillId:skill,roll,skillDamageBeforeEffect:f.skillDamageBeforeEffect,fromEcho:f.fromEcho};
   if((canonical===4137||canonical===4146)&&kind==='kill')return !tid||!tk?missingTarget:{...m,kind,actor,targetId:tid,targetKind:tk,roll,averageHit:f.averageHit,chainTargets:chain,...commonHp};
   if(canonical===4123&&kind==='move')return {...m,kind,actor,continuousSeconds:f.continuousSeconds,moveSpeedBonus:f.moveSpeedBonus,tigerReady:f.tigerReady,tigerQualified:f.tigerQualified};
   if(canonical===4123&&kind==='hit')return !tid?missingTarget:{...m,kind,actor,targetId:tid,eligibleForTiger:f.eligibleForTiger,damageBeforeEffect:f.damageBeforeEffect,splashDamageBasis:splashBasis,targets:splash??targets};
   break;
  case 'kill':
   if(kind==='kill')return !tid||!tk?missingTarget:{...m,kind,targetId:tid,targetKind:tk,
    cause:f.cause==='ordinary'||f.cause==='soul4399'||f.cause==='corpse4607'||f.cause==='lava4669'||f.cause==='ant4681'||f.cause==='servant4488'?f.cause:'unknown',
    rolls:canonical===4669||canonical===4681?rollMap:undefined,corpseDamageBasis:canonical===4607?basis:undefined,...commonHp,
    averageHit:f.averageHit,targets:canonical===4399?chain:targets};
   if(canonical===4399&&kind==='hit')return !tid?missingTarget:f.confirmedHit!==true?'Explicit confirmed hit required for mark.':{...m,kind,targetId:tid,origin:f.cause==='ordinary'||f.cause==='servant4488'?f.cause:'unknown'};
   break;
  case 'insanity':
   if(canonical===4683&&kind==='hurt')return {...m,kind,actor,confirmedHit:f.confirmedHit,attackerId:f.attackerId,attackerKind:f.attackerKind,reflectBasisDamage:basis};
   if([4684,4685,4686].includes(canonical)&&kind==='kill')return !tid||!tk?missingTarget:{...m,kind,actor,targetId:tid,targetKind:tk,
    cause:f.cause==='ordinary'||f.cause==='servant4685'||f.cause==='chest4686'||f.cause==='fox4687'?f.cause:'unknown',
    rolls:canonical===4685||canonical===4686?rollMap:undefined,bullCounterBefore:canonical===4684?counter:undefined};
   if(canonical===4684&&kind==='basic-hit')return {...m,kind,actor,hitDamage:f.hitDamage,splashTargets:splash};
   if(canonical===4686&&kind==='cast')return !skill?missingSkill:{...m,kind,actor,skillId:skill,cooldownBeforePenalty:f.cooldownBeforePenalty};
   if(canonical===4687&&kind==='move')return {...m,kind,actor,distanceSinceLastTrail:f.distanceSinceLastTrail};
   if(canonical===4687&&kind==='movement-state')return {...m,kind,actor,ownerStationary:f.ownerStationary,stationaryCostApplies:f.stationaryCostApplies};
   if(canonical===4688&&kind==='hit')return {...m,kind,actor,countsForDrain:f.countsForDrain,drainCounterBefore:counter,actorMaxHp:f.maxHp,actorHpBefore:f.hpBefore};
   if(canonical===4688&&kind==='regen')return !f.regenSource?'Explicit natural/movement/other recovery source required.':{...m,kind,actor,source:f.regenSource,amountBeforePenalty:f.amountBeforePenalty};
   if(kind==='rage-start')return {...m,kind,actor,ragePoints:f.ragePoints,confirmed:f.confirmedRage};
   break;
  case 'final':
   if(canonical===300199&&interval)return {...m,kind:'interval',source:300199,targets};
   if(canonical===300244&&kind==='move')return {...m,kind,confirmedTrap:f.confirmedTrap,targetId:tid,targetKind:tk,referenceDpsBasis:f.referenceDpsBasis,formulaMoveSpeedOperand:f.formulaMoveSpeedOperand};
   if(canonical===300249&&kind==='hurt')return {...m,kind,confirmedHurt:f.confirmedHurt,targetIds:f.explicitTargetIds,referenceDpsBasis:f.referenceDpsBasis,formulaHpOperand:f.formulaHpOperand};
   if(canonical===300272&&kind==='hit')return !tid?missingTarget:{...m,kind,targetId:tid,countsForJudgment:f.countsForJudgment,judgmentCounterBefore:counter,
    judgmentDamageBasis:basis,splashDamageBasis:splashBasis,splashTargets:splash};
   if(canonical===4001&&kind==='entry')return !f.entryKind||!f.openingMode?'Explicit entry kind and mode required.':{...m,kind,entryKind:f.entryKind,openingMode:f.openingMode,roleJobId:f.roleJobId,rebirth:f.rebirth};
   if(canonical===4001&&kind==='opening-choice')return {...m,kind,extraPick:f.extraPick,confirmedSelection:f.confirmedSelection,selectedSkillId:f.selectedSkillId,
    offeredSkillIds:f.offeredSkillIds,extraPicksAlreadyConsumed:f.extraPicksAlreadyConsumed};
   break;
  case 'survival':
   if(kind==='hurt')return {...m,kind,...commonHp,damageBeforeEffect:f.damageBeforeEffect,confirmedHpLoss:f.confirmedHpLoss,
    readyBefore:readyMap,averageHit:f.averageHit,targets,hpAtCheck:f.hpAtCheck,fatalCheckConfirmed:f.fatalCheckConfirmed,healthCheckConfirmed:f.healthCheckConfirmed};
   if(kind==='health-check')return {...m,kind,confirmedCheck:f.confirmedCheck,readyBefore:readyMap,averageHit:f.averageHit,targets,maxHp:f.maxHp,hpAtCheck:f.hpAtCheck};
   if(kind==='dodge')return {...m,kind,successful:f.successful,readyBefore:readyMap,maxHp:f.maxHp,hpAtCheck:f.hpAtCheck};
   break;
  case 'dodge':
   if((canonical===4457||canonical===4509)&&kind==='rate-window')return f.confirmedThroughout===undefined||f.windowDuration===undefined||f.activeCount===undefined?'Explicit stable rate window, duration and count required.':{...m,kind,cardId:canonical,duration:f.windowDuration,activeCount:f.activeCount,dpsBase:f.referenceDpsBasis,statFraction:f.statFraction,confirmedThroughout:f.confirmedThroughout};
   if(kind==='hurt')return eligible===undefined?missingEligible:[4457,4525].includes(canonical)&&f.confirmedHurt===undefined?'Explicit actual hurt confirmation required.':{...m,kind,eligible:[4457,4525].includes(canonical)?eligible&&f.confirmedHurt===true:eligible,eclipseStacks:canonical===4457?f.activeCount:undefined,confirmedHpLoss:f.confirmedHpLoss,...commonHp,readyBefore:[4510,4516,4525,4672].includes(canonical)?readyMap:undefined,
    rolls:canonical===4525?rollMap:undefined,inkTargets:canonical===4525?targets:undefined};
   if(kind==='dodge')return eligible===undefined?missingEligible:[4509,4510,4516,4672].includes(canonical)&&f.successful===undefined?'Explicit successful dodge confirmation required.':{...m,kind,eligible:[4509,4510,4516,4672].includes(canonical)?eligible&&f.successful===true:eligible,activeBeeCount:canonical===4509?f.activeCount:undefined,newBeeObserved:canonical===4509?f.newBeeObserved:undefined,readyBefore:[4510,4516,4525,4672].includes(canonical)?readyMap:undefined,rolls:canonical===4516?rollMap:undefined,
    bananaTargets:canonical===4516?targets:undefined,bananaBase:canonical===4516&&basis!==undefined?{amount:basis,basis:'independent-observed-base'}:undefined};
   if(kind==='hit')return eligible===undefined?missingEligible:!tid?missingTarget:{...m,kind,eligible,targetId:tid,damageBeforeEffect:f.damageBeforeEffect};
   break;
  case 'hit':
   if(kind==='hit')return eligible===undefined?missingEligible:!tid||!tk?missingTarget:{...m,kind,eligible,targetId:tid,targetKind:tk,
    rolls:canonical===4305||canonical===4318?rollMap:undefined,damageBeforeEffect:f.damageBeforeEffect,averageHit:f.averageHit,distance:f.distance,armor:f.armor,
    frozenBefore:f.frozenBefore,explosionTargets:canonical===4305?targets:undefined,falconTargets:canonical===4367&&targets?.length===1&&f.falconTargetHp!==undefined?[{...targets[0],hp:f.falconTargetHp}]:undefined,
    shockTargets:canonical===4472?targets:undefined,shockBase:canonical===4472&&basis!==undefined?{amount:basis,basis:'independent-observed-base'}:undefined,countersBefore:counter===undefined||![4367,4458,4472].includes(canonical)?undefined:{[canonical]:{count:counter}}};
   if(canonical===4318&&kind==='kill')return !tid||!tk?missingTarget:{...m,kind,targetId:tid,targetKind:tk,frozenAtDeath:f.frozenAtDeath,averageHit:f.averageHit,shatterTargets:targets};
   break;
  case 'hitExtra':
   if(kind==='hit')return eligible===undefined?missingEligible:!tid?missingTarget:{...m,kind,eligible,targetId:tid,countsBefore:[4526,4582,4592].includes(canonical)?countMap:undefined,readyBefore:[4529,4592].includes(canonical)?readyMap:undefined,rolls:canonical===4529?rollMap:undefined,areas:area&&[4526,4529,4582].includes(canonical)?{[canonical]:{...area,basis:confirmedBasis}}:undefined};
   break;
  case 'reactive':
   if(kind==='hurt')return eligible===undefined?missingEligible:[4242,4342].includes(canonical)&&f.confirmedHurt===undefined?'Explicit actual hurt confirmation required.':{...m,kind,eligible:[4242,4342].includes(canonical)?eligible&&f.confirmedHurt===true:eligible,countBefore4242:canonical===4242?counter:undefined,armor:f.armor,averageHit:f.averageHit,maxHp:f.maxHp,recoilArea:canonical===4242?area:undefined,energyBefore:canonical===4342?f.energyBefore:undefined,energyDamageBasis:canonical===4342?energyBasis:undefined,dischargeConfirmed:canonical===4342?f.dischargeConfirmed:undefined,chargeArea:canonical===4342?area:undefined};
   if(kind==='dodge')return eligible===undefined?missingEligible:canonical===4354&&f.successful===undefined?'Explicit successful dodge confirmation required.':{...m,kind,eligible:canonical===4354?eligible&&f.successful===true:eligible,syncReadyBefore:ready};
   if(kind==='hit')return eligible===undefined?missingEligible:!tid?missingTarget:{...m,kind,eligible,targetId:tid,damageBeforeEffect:f.damageBeforeEffect,
    countBefore4354:canonical===4354?counter:undefined,syncReadyBefore:canonical===4354?ready:undefined,countBefore4698:canonical===4698?counter:undefined,drillPath:canonical===4698&&area&&area.targets.length===1&&f.pathConfirmed!==undefined&&f.forwardTargetConfirmed!==undefined?{originId:area.centerId,confirmedOrderedForwardPath:f.pathConfirmed,targets:[{...area.targets[0],inForwardPath:f.forwardTargetConfirmed}],basis:confirmedBasis}:undefined};
   if(kind==='kill')return eligible===undefined?missingEligible:!tid?missingTarget:{...m,kind,eligible,targetId:tid,killCountBefore:counter,averageHit:f.averageHit,judgmentArea:canonical===4407?area:undefined};
   break;
  case 'boundlessStatus':
   if(canonical===27025&&kind==='kill')return !tid?missingTarget:{...m,kind,targetId:tid,confirmedKill:true,roll,liveSummons:f.liveSummons,summonId:f.summonConfirmed===true?'scenario-summon:'+e.id:undefined};
   if((canonical===27125||canonical===27224)&&kind==='hurt')return {...m,kind,confirmedHit:f.confirmedHit,confirmedHpLoss:f.confirmedHpLoss,readyBefore:readyMap,roll,maxHp:f.maxHp,targets,
    flameBasis:canonical===27125&&f.flameOwner&&f.flameBasisAmount!==undefined&&f.basisConfirmed!==undefined?{amount:f.flameBasisAmount,owner:f.flameOwner,confirmed:f.basisConfirmed,targetId:f.flameOwner==='target'&&targets?.length===1?targets[0].id:undefined}:undefined,
    shieldId:canonical===27224&&f.shieldGrantConfirmed===true?'scenario-shield:'+e.id:undefined,existingShield:f.existingShield};
   if(canonical===27224&&kind==='shield-break'){
    const link=f.linkedSeriesId&&e.provenance?'scenario:'+f.linkedSeriesId+':'+e.provenance.occurrence:undefined;
    return link?{...m,kind,shieldId:'scenario-shield:'+link,activationEventId:link,confirmedBreak:eligible,basis:confirmedBasis?{amount:confirmedBasis.amount,basis:confirmedBasis.kind,confirmed:true}:undefined,targets}:'Explicit linked shield identity required.';
   }
   if(canonical===27209&&kind==='hit')return !tid?missingTarget:{...m,kind:'poison-hit',targetId:tid,confirmedHit:f.confirmedHit,activeStacksBefore:f.poisonStacks,stackStateConfirmed:f.stackStateConfirmed};
   if(canonical===27209&&kind==='poison-tick')return !tid?missingTarget:{...m,kind:'poison-tick',targetId:tid,confirmedTick:f.confirmedTick,activeStacks:f.poisonStacks,stackStateConfirmed:f.stackStateConfirmed,basis:basis!==undefined&&f.basisConfirmed!==undefined?{amount:basis,basis:'independent-observed-base',confirmed:f.basisConfirmed}:undefined};
   if(canonical===27298&&kind==='hit')return !tid?missingTarget:{...m,kind:'armor-hit',targetId:tid,confirmedHit:f.confirmedHit,counterBefore:counter,armorPoints:f.armor,basis:f.basisConfirmed===true&&f.damageBeforeEffect!==undefined?{amount:f.damageBeforeEffect,basis:'triggering-hit',confirmed:true}:undefined};
   break;
  case 'boundlessThird':
   if(canonical===27360&&kind==='hit')return {...m,kind:'scythe-hit',confirmedHit:f.confirmedHit,readyBefore:ready,roll,targets,originConfirmed:f.originConfirmed,basis:confirmedBasis?{amount:confirmedBasis.amount,kind:confirmedBasis.kind,confirmed:true}:undefined};
   if(canonical===300019&&(kind==='dragon-opportunity'||interval))return {...m,kind:'dragon-opportunity',observedOpportunity:eligible,lastOpportunityAt:f.priorOpportunityGap!==undefined&&e.time>=f.priorOpportunityGap?e.time-f.priorOpportunityGap:undefined,
    targets:targets?.length===1&&f.forwardTargetConfirmed!==undefined?[{...targets[0],forwardConfirmed:f.forwardTargetConfirmed}]:undefined,originConfirmed:f.originConfirmed,basis:confirmedBasis?{amount:confirmedBasis.amount,kind:confirmedBasis.kind,confirmed:true}:undefined};
   if(canonical===300195&&(kind==='serpent-opportunity'||interval))return {...m,kind:'serpent-opportunity',observedOpportunity:eligible,lastOpportunityAt:f.priorOpportunityGap!==undefined&&e.time>=f.priorOpportunityGap?e.time-f.priorOpportunityGap:undefined,cycleId:eligible===true?'scenario-cycle:'+e.id:undefined};
   if(canonical===300195&&kind==='serpent-tick'){
    const link=f.linkedSeriesId&&e.provenance?'scenario:'+f.linkedSeriesId+':'+e.provenance.occurrence:undefined;
    return link?{...m,kind,activationEventId:link,cycleId:'scenario-cycle:'+link,confirmedTick:eligible,tickIndex:f.tickIndex,firstTickAt:f.linkedDelay!==undefined&&f.firstTickDelay!==undefined&&e.time>=f.linkedDelay?e.time-f.linkedDelay+f.firstTickDelay:undefined,targets,originConfirmed:f.originConfirmed,basis:confirmedBasis?{amount:confirmedBasis.amount,kind:confirmedBasis.kind,confirmed:true}:undefined}:'Explicit linked cycle identity required.';
   }
   if(canonical===300148&&kind==='hit')return {...m,kind:'tidal-hit',confirmedHit:f.confirmedHit,counterBefore:counter,targets,rangeStat:f.rangeStat,rangeStatUnitConfirmed:f.rangeStatUnitConfirmed,keyEffectState:f.keyEffectActive===false?'inactive':f.keyEffectActive===true?'active':undefined,originConfirmed:f.originConfirmed,basis:confirmedBasis?{amount:confirmedBasis.amount,kind:confirmedBasis.kind,confirmed:true}:undefined};
   break;
  case 'boundlessSecondary':
   if(canonical===27308&&(kind==='hurt'||kind==='fatal'))return f.fatalConfirmed!==true?'Explicit confirmed fatal check required; no inferred lethal event.':{...m,kind:'last-grace-hurt',hpBefore:f.hpBefore,damageBeforeEffect:f.damageBeforeEffect,sharedCooldownRemaining:f.sharedCooldownRemaining,graceSelected:f.graceSelected};
   if(canonical===27304&&kind==='hit')return {...m,kind:'guardian-key',target:exactTarget,dps:f.referenceDpsBasis,previousHitConfirmed:f.previousHitConfirmed,penetrationRatio:f.penetrationRatio,keyEffectActive:f.keyEffectActive};
   if(canonical===27310&&interval)return {...m,kind:'prayer-light',target:exactTarget,dps:f.referenceDpsBasis,...commonHp,keyEffectActive:f.keyEffectActive};
   if(canonical===27329&&interval)return {...m,kind:'army-dead',target:exactTarget,dps:f.referenceDpsBasis,nearestConfirmed:f.nearestConfirmed,hasteRatio:f.hasteRatio,keyEffectActive:f.keyEffectActive};
   // Explicit interval is a window opportunity, not an automatic subsequent hit.
   if(canonical===27328&&interval&&eligible===true)return {...m,kind:'valkyrie-window'};
   break;
  case 'finalReactive':
   if(kind==='hit')return eligible===undefined?missingEligible:!tid||!tk||f.targetAlive===undefined?missingTarget:[4590,4674].includes(canonical)&&f.confirmedHit===undefined?'Explicit hit confirmation required.':{...m,kind,eligible:[4590,4674].includes(canonical)?eligible&&f.confirmedHit===true:eligible,targetId:tid,targetKind:tk,targetAlive:f.targetAlive,charmRoll:roll,activeCharmIds:canonical===4674?f.activeCharmIds:undefined,nightmareBefore:canonical===4590&&f.markStacks!==undefined&&f.markActive!==undefined?{stacks:f.markStacks,active:f.markActive}:undefined};
   if(kind==='kill')return eligible===undefined?missingEligible:!tid||!tk?missingTarget:{...m,kind,eligible,targetId:tid,targetKind:tk};
   if(kind==='hurt')return eligible===undefined?missingEligible:[4676,4690].includes(canonical)&&f.confirmedHurt===undefined?'Explicit actual hurt confirmation required.':{...m,kind,eligible:[4676,4690].includes(canonical)?eligible&&f.confirmedHurt===true:eligible,...commonHp,
    damageBasis:canonical===4676?energyBasis:f.confirmedHpLoss!==undefined?{amount:f.confirmedHpLoss,kind:'actual-hp-loss'}:undefined,energyBefore:canonical===4676?f.energyBefore:undefined,shieldDischargeConfirmed:canonical===4676?f.dischargeConfirmed:undefined,shieldAmountConfirmed:canonical===4676?f.shieldAmountConfirmed:undefined,blessingArea:canonical===4676?area:undefined,
    angerCountBefore:canonical===4690?counter:undefined,angerReadyBefore:canonical===4690?ready:undefined};
   if(kind==='fatal')return eligible===undefined||f.fatalConfirmed===undefined?'Explicit fatal eligibility and confirmation required.':{...m,kind,eligible,fatalConfirmed:f.fatalConfirmed,...commonHp,damageBeforeEffect:f.damageBeforeEffect,undyingReadyBefore:ready};
   break;
  case 'timed': {
   // Only explicit event type AND positive confirmation are accepted, never a generic timer.
   const link=f.linkedSeriesId&&e.provenance?'scenario:'+f.linkedSeriesId+':'+e.provenance.occurrence:undefined;
   if(canonical===4392&&kind==='turret-shot'){
    if(eligible!==true||f.turretIndex===undefined)return 'Explicit turret shot and index required.';
    const sole=exactTarget&&f.nearestConfirmed===true&&f.soleBlastConfirmed===true;
    return {...m,kind,turretIndex:f.turretIndex,basicHit:confirmedBasis?.amount,haste:f.hasteRatio,primaryTargetId:sole?exactTarget.id:undefined,playerTargets:sole?[exactTarget]:undefined,blastTargets:sole?[{...exactTarget,distance:0}]:undefined};
   }
   if(canonical===4419&&kind==='shield-grant')return eligible===true?{...m,kind,maxHp:f.maxHp}:'Explicit shield grant confirmation required.';
   if(canonical===4419&&kind==='shield-break')return eligible===true&&link?{...m,kind,grantEventId:link,averageHit:f.averageHit,targets}:'Explicit linked shield break confirmation required.';
   if(canonical===4508&&kind==='bee-spawn')return eligible===true?{...m,kind}:'Explicit bee spawn confirmation required.';
   if(canonical===4508&&kind==='bee-sting')return eligible===true&&link?{...m,kind,spawnEventId:link,damageBase:confirmedBasis?.amount,target:exactTarget}:'Explicit linked bee sting confirmation required.';
   if(canonical===4591&&kind==='cone-cast')return eligible===true?{...m,kind,canonicalId:4591,damageBase:confirmedBasis?.amount,targets:exactTarget&&f.angleFromFacing!==undefined?[{...exactTarget,angleFromFacing:f.angleFromFacing}]:undefined}:'Explicit cone cast confirmation required.';
   break;
  }
  case 'timedExtra':
   if(canonical===27225&&kind==='time-rift-cast')return eligible===true?{...m,kind,damageBase:confirmedBasis?.amount,targets:exactTarget&&f.angleFromFacing!==undefined?[{...exactTarget,angleFromFacing:f.angleFromFacing}]:undefined}:'Explicit time-rift cast confirmation required.';
   if(canonical===27306&&kind==='holy-ray')return eligible===true?{...m,kind,recent3SecDamage:f.recent3SecDamage,target:exactTarget,strongestConfirmed:f.strongestConfirmed}:'Explicit holy-ray event confirmation required.';
   if(canonical===300145&&kind==='hex-apply')return eligible===true?{...m,kind,recent3SecDamage:f.recent3SecDamage,target:exactTarget}:'Explicit hex application confirmation required.';
   break;
 }
 return undefined;
}
export function projectExplicitScenarioForEffect(plan:ExplicitScenarioPlan,catalogId:number):ExplicitProjection{
 if(plan.schema!==EXPLICIT_SCENARIO_SCHEMA||plan.source!=='user-explicit-scenario'||plan.referenceOnly!==true||
  !integer(catalogId)||catalogId<=0||!finite(plan.duration)||plan.duration<=0||plan.duration>7200||!modes.includes(plan.mode)||!actors.includes(plan.actor)||
  !Array.isArray(plan.events)||!plan.events.length||plan.events.length>MAX_EVENTS||plan.events[0]?.kind!=='start'||
  plan.events[0].id!=='scenario:start'||plan.events[0].time!==0||plan.events[0].evidence!=='scenario')throw Error('Invalid explicit scenario projection');
 const projectedIds=new Set<string>(['scenario:start']),projectedDeaths=new Set<string>(),projectedEntities=new Set<string>();
 const declaredSeries=new Map<string,{key:string;times:number[];seen:Set<number>}>();
 let previous=0;
 for(const e of plan.events.slice(1)){
  const p=e.provenance;
  if(e.evidence!=='scenario'||!p||p.source!=='user-explicit-scenario'||p.assumptionOnly!==true||!validSeriesId(p.seriesId)||!integer(p.occurrence)||p.occurrence<1||
   e.id!=='scenario:'+p.seriesId+':'+p.occurrence||projectedIds.has(e.id)||!finite(e.time)||e.time<previous||e.time>=plan.duration)throw Error('Invalid/tampered scenario event');
  projectedIds.add(e.id);previous=e.time;
  const scheduleKey=canonicalJson(p.schedule);
  let declared=declaredSeries.get(p.seriesId);
  if(!declared){declared={key:scheduleKey,times:times(p.schedule,plan.duration),seen:new Set()};declaredSeries.set(p.seriesId,declared);}
  if(declared.key!==scheduleKey||declared.seen.has(p.occurrence)||declared.times[p.occurrence-1]!==e.time)throw Error('Tampered scenario schedule');
  declared.seen.add(p.occurrence);
  if(e.kind==='exact'){
   const exact=e.exactEvent,code=e.exactCanonicalId,exactBatch=code===undefined?null:batchFor(code);
   if(!exactBatch||!plain(exact)||typeof exact.kind!=='string'||!batchKinds[exactBatch].includes(exact.kind)||['id','time','evidence'].some(k=>Object.hasOwn(exact,k)))throw Error('Invalid exact scenario payload');
   clean(exact);
   if(exact.kind==='kill'&&validId(exact.targetId)){if(projectedDeaths.has(exact.targetId))throw Error('Duplicate scenario kill');projectedDeaths.add(exact.targetId);}
   if(exact.kind==='spawn'&&validId(exact.entityId)){
    const key=code+':'+String(exact.source)+':'+exact.entityId;if(projectedEntities.has(key))throw Error('Duplicate scenario spawn');projectedEntities.add(key);
   }
  }else{
   if(!kinds.includes(e.kind as CommonEventKind))throw Error('Invalid common scenario kind');
   const f=validateFields(e.fields);
   if(!f.actor)throw Error('Missing explicit scenario actor');
   if(e.kind==='kill'){if(!f.targetId||projectedDeaths.has(f.targetId))throw Error('Missing/duplicate scenario killed target');projectedDeaths.add(f.targetId);}
  }
 }
 if([...declaredSeries.values()].some(series=>series.seen.size!==series.times.length))throw Error('Missing scheduled scenario occurrence');
 const registryId=catalogId%1_000_000,canonicalId=HERO_BASE_CARD[registryId]??registryId,batch=batchFor(canonicalId);
 const events:ReplayEvent[]=[{id:'scenario:start',time:0,evidence:'scenario',kind:'start'}];
 const omissions:ExplicitProjection['omissions'][number][]=[];
 for(const e of plan.events.slice(1)){
  if(e.evidence!=='scenario'||e.provenance?.source!=='user-explicit-scenario')throw Error('Non-scenario input cannot be projected');
  if(!batch){omissions.push({eventId:e.id,reason:'No standalone reference replay for this canonical ID (already V2 or documented-only).'});continue;}
  if(e.kind==='exact'){
   if(e.exactCanonicalId!==canonicalId)continue;
   if(plan.actor==='mercenary'&&batch!=='cast'&&batch!=='insanity'){omissions.push({eventId:e.id,reason:'Exact batch has no verified mercenary actor contract.'});continue;}
   // Exact body was validated as plain data and allowed kind, and receives
   // only the generated assumption identity/time/evidence at projection.
   const actorOverride=(batch==='cast'||batch==='insanity')&&!Object.hasOwn(e.exactEvent!,'actor')?{actor:plan.actor}:{};
   events.push({...e.exactEvent!,...actorOverride,id:e.id,time:e.time,evidence:'scenario'} as ReplayEvent);continue;
  }
  const result=projectCommon(canonicalId,batch,e);
  if(typeof result==='string')omissions.push({eventId:e.id,reason:result});
  else if(result)events.push(result);
  else omissions.push({eventId:e.id,reason:'This common event is not a verified input for the selected card; use the exact reference event contract if relevant.'});
 }
 return immutableJson(clean({schema:EXPLICIT_SCENARIO_SCHEMA,canonicalId,batch,source:'user-explicit-scenario',referenceOnly:true,mode:plan.mode,
  duration:plan.duration,events,omissions,addedDamage:null})) as ExplicitProjection;
}
