/** Small pure UI-facing bridge: build an explicitly assumed event schedule,
 * project to the one selected canonical card, optionally run a reviewed
 * reference handler. Never imports a V2 capture/ledger or adds DPS. */
import {buildExplicitReferenceScenario,projectExplicitScenarioForEffect,EXPLICIT_SCENARIO_SCHEMA,
 type CommonAssumptions,type CommonEventKind,type ExplicitSchedule,type ExplicitScenarioPlan,type ExplicitProjection,type ExplicitSeries} from './effect-v3-explicit-scenario.ts';
import {simulateEffectV3,resolveEffectV3Card,EFFECT_V3_SCHEMA,type EffectV3CardInput,type EffectV3Mode,type EffectV3Event,type EffectV3TraceRow} from './effect-v3-event-contract.ts';
import {simulateEffectV3CastBatch,EFFECT_V3_CAST_SCHEMA,type CastBatchEvent,type CastBatchTraceRow} from './effect-v3-cast-batch.ts';
import {replayEffectHitBatch,EFFECT_HIT_SCHEMA,type EffectHitEvent,type EffectHitTraceRow} from './effect-v3-hit-batch.ts';
import {simulateEffectV3FinalBatch,EFFECT_V3_FINAL_SCHEMA,type FinalBatchEvent,type FinalTraceRow} from './effect-v3-final-batch.ts';
import {simulateEffectV3InsanityBatch,EFFECT_V3_INSANITY_SCHEMA,type InsanityEvent,type InsanityTraceRow} from './effect-v3-insanity-batch.ts';
import {simulateEffectV3SurvivalBatch,EFFECT_V3_SURVIVAL_SCHEMA,type SurvivalBatchEvent,type SurvivalBatchTrace} from './effect-v3-survival-batch.ts';
import {replayEffectDodgeBatch,EFFECT_DODGE_SCHEMA,type DodgeEffectEvent,type DodgeEffectTrace} from './effect-v3-dodge-batch.ts';
import {simulateEffectV3KillBatch,EFFECT_V3_KILL_SCHEMA,type KillBatchEvent,type KillBatchTraceRow} from './effect-v3-kill-batch.ts';
import {simulateBoundlessSecondaryV3,type BoundlessSecondaryEvent,type BoundlessSecondaryRow} from './effect-v3-boundless-secondary.ts';
import {replayFinalReactive,EFFECT_FINAL_REACTIVE_SCHEMA,type FinalReactiveEvent,type FinalReactiveTrace} from './effect-v3-final-reactive.ts';
import {replayReactiveBatch,EFFECT_REACTIVE_SCHEMA,type ReactiveEvent,type ReactiveTrace} from './effect-v3-reactive-batch.ts';
import {simulateEffectV3BoundlessStatus,EFFECT_V3_BOUNDLESS_STATUS_SCHEMA,type BoundlessStatusEvent,type BoundlessStatusTrace} from './effect-v3-boundless-status-batch.ts';
import {replayEffectHitExtra,EFFECT_HIT_EXTRA_SCHEMA,type HitExtraEvent,type HitExtraTrace} from './effect-v3-hit-extra.ts';
import {simulateEffectV3BoundlessThird,EFFECT_V3_BOUNDLESS_THIRD_SCHEMA,type BoundlessThirdEvent,type BoundlessThirdTrace} from './effect-v3-boundless-third.ts';
import {simulateTimedEffectsV3,type TimedEffectEvent,type TimedEffectRow} from './effect-v3-timed.ts';
import {simulateExtraTimedEffectsV3,type ExtraTimedEvent,type ExtraTimedRow} from './effect-v3-extra-timed.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
export const REPEAT_REFERENCE_RUN_IDS=[4144,4145,4357,4403,4131,4988,4996,4994,4995,4363,4305,4318,4458,4472,4134,4980,4638,4137,4146,4991,300199,300272,4686,4688,4143,4372,4197,4490,4983,4510,4516,4525,4672,4607,4376,4669,4681,4684,4683,300244,300249,27328,27308,4692,4123,4399,4685,4687,27310,27329,27304,4354,4690,27209,4367,4526,4529,4582,4592,4242,4407,4698,27298,27360,4392,4419,4508,4591,27225,27306,300145,300148,4674,4457,4509,4342,4676,27025,27125,27224,300019,300195,4590] as const;
export type RepeatChoice=CommonEventKind|'ready-cast'|'move-hit'|'grant-break'|'spawn-sting'|'hurt-shield-break'|'cycle-tick';
export type RepeatPlanInput={card:EffectV3CardInput;duration:number;mode:EffectV3Mode;actor:'player'|'mercenary';
 choice:RepeatChoice;schedule:ExplicitSchedule;fields?:CommonAssumptions;castDelay?:number;hitDelay?:number;linkedDelay?:number};
export type RepeatReferenceResult={plan:ExplicitScenarioPlan;projection:ExplicitProjection;runner:'executed'|'preview-only';
 rows:readonly (EffectV3TraceRow|CastBatchTraceRow|EffectHitTraceRow|FinalTraceRow|InsanityTraceRow|SurvivalBatchTrace|DodgeEffectTrace|KillBatchTraceRow|BoundlessSecondaryRow|FinalReactiveTrace|ReactiveTrace|BoundlessStatusTrace|HitExtraTrace|BoundlessThirdTrace|TimedEffectRow|ExtraTimedRow)[];unresolved:readonly string[];note:string};
export const repeatCanonicalId=(catalogId:number)=>HERO_BASE_CARD[catalogId%1_000_000]??catalogId%1_000_000;
const compatible:Readonly<Record<number,readonly RepeatChoice[]>>={
 4144:['revive'],4145:['ready-cast','interval','cast'],4357:['hit','kill'],4403:['kill'],4131:['cast'],
 4988:['hurt'],4996:['hurt'],4994:['kill'],4995:['interval'],4363:['hurt'],
 4305:['hit'],4318:['hit','kill'],4458:['hit'],4472:['hit'],
 4134:['basic-hit'],4980:['basic-hit'],4638:['double-cast'],4137:['kill'],4146:['kill'],4991:['basic-hit'],
 300199:['interval'],300272:['hit'],4686:['cast'],4688:['hit','regen'],
 4143:['health-check'],4372:['health-check'],4197:['hurt'],4490:['dodge'],4983:['dodge'],
 4510:['dodge'],4516:['dodge'],4525:['hurt'],4672:['dodge'],4607:['kill'],
 4376:['kill'],4669:['kill'],4681:['kill'],4684:['kill'],4683:['hurt'],300244:['move'],300249:['hurt'],
 27328:['interval'],27308:['fatal'],4692:['fatal'],
 4123:['move-hit','move'],4399:['hit'],4685:['kill'],4687:['move','movement-state'],27310:['interval'],27329:['interval'],27304:['hit'],
 4354:['dodge'],4690:['hurt'],27209:['hit','poison-tick'],
 4367:['hit'],4526:['hit'],4529:['hit'],4582:['hit'],4592:['hit'],4242:['hurt'],4407:['kill'],4698:['hit'],27298:['hit'],27360:['hit'],
 4392:['turret-shot'],4419:['shield-grant','grant-break'],4508:['bee-spawn','spawn-sting'],4591:['cone-cast'],27225:['time-rift-cast'],27306:['holy-ray'],300145:['hex-apply'],300148:['hit'],4674:['hit'],
 4457:['hurt','rate-window'],4509:['dodge','rate-window'],4342:['hurt'],4676:['hurt'],27025:['kill'],27125:['hurt'],27224:['hurt','hurt-shield-break'],300019:['dragon-opportunity'],300195:['serpent-opportunity','cycle-tick'],4590:['hit'],
};
export const repeatRunnerSupports=(canonical:number,choice?:RepeatChoice)=>choice===undefined?
 (REPEAT_REFERENCE_RUN_IDS as readonly number[]).includes(canonical):compatible[canonical]?.includes(choice)??false;
export const repeatCompatibleChoices=(canonical:number)=>compatible[canonical]??[];
function shift(schedule:ExplicitSchedule,delta:number):ExplicitSchedule{
 if(!Number.isFinite(delta)||delta<0)throw Error('Explicit cast delay required');
 return schedule.kind==='once'?{...schedule,at:schedule.at+delta}:{...schedule,firstAt:schedule.firstAt+delta};
}
export function buildRepeatReferencePlan(input:RepeatPlanInput){
 const canonical=repeatCanonicalId(input.card.catalogId),fields=input.fields??{};
 if(canonical===4001)throw Error('4001 is a single opening-only reference; use its dedicated entry form');
 let series:ExplicitSeries[];
 if(input.choice==='ready-cast'){
  if(canonical!==4145||input.castDelay===undefined)throw Error('Ready/cast paired schedule requires exact card and explicit delay');
  series=[
   {id:'ready',schedule:input.schedule,template:{kind:'interval',fields:{intervalSource:4145}}},
   {id:'cast',schedule:shift(input.schedule,input.castDelay),template:{kind:'cast',fields:{skillId:fields.skillId,cooldownBeforeEffect:fields.cooldownBeforeEffect}}},
  ];
 }else if(input.choice==='move-hit'){
  if(canonical!==4123||input.hitDelay===undefined||input.hitDelay<=0)throw Error('Move/hit paired schedule requires exact card and positive explicit hit delay');
  series=[
   {id:'move',schedule:input.schedule,template:{kind:'move',fields:{continuousSeconds:fields.continuousSeconds,moveSpeedBonus:fields.moveSpeedBonus,tigerReady:fields.tigerReady,tigerQualified:fields.tigerQualified}}},
   {id:'hit',schedule:shift(input.schedule,input.hitDelay),template:{kind:'hit',fields:{targetId:fields.targetId,eligibleForTiger:fields.eligibleForTiger,damageBeforeEffect:fields.damageBeforeEffect,basisFor:fields.basisFor,splashDamageBasis:fields.splashDamageBasis,geometryFor:fields.geometryFor,splashTargets:fields.splashTargets}}},
  ];
 }else if(input.choice==='grant-break'||input.choice==='spawn-sting'){
  const shield=input.choice==='grant-break';
  if(canonical!==(shield?4419:4508)||input.linkedDelay===undefined||input.linkedDelay<=0)throw Error('Explicit linked positive delay and exact card required');
  const parent=shield?'grant':'spawn',child=shield?'break':'sting';
  series=[
   {id:parent,schedule:input.schedule,template:{kind:shield?'shield-grant':'bee-spawn',fields:{eligible:fields.eligible,maxHp:fields.maxHp}}},
   {id:child,schedule:shift(input.schedule,input.linkedDelay),template:{kind:shield?'shield-break':'bee-sting',fields:{...fields,eligible:fields.linkedConfirmed,linkedSeriesId:parent}}},
  ];
 }else if(input.choice==='hurt-shield-break'||input.choice==='cycle-tick'){
  const shield=input.choice==='hurt-shield-break';
  if(canonical!==(shield?27224:300195)||input.linkedDelay===undefined||input.linkedDelay<=0)throw Error('Explicit linked positive delay and exact card required');
  const parent=shield?'hurt':'cycle',child=shield?'break':'tick';
  series=[
   {id:parent,schedule:input.schedule,template:{kind:shield?'hurt':'serpent-opportunity',fields}},
   {id:child,schedule:shift(input.schedule,input.linkedDelay),template:{kind:shield?'shield-break':'serpent-tick',fields:{...fields,eligible:fields.linkedConfirmed,linkedSeriesId:parent,linkedDelay:input.linkedDelay}}},
  ];
 }else series=[{id:'manual',schedule:input.schedule,template:{kind:input.choice,fields}}];
 const plan=buildExplicitReferenceScenario({schema:EXPLICIT_SCENARIO_SCHEMA,mode:input.mode,actor:input.actor,duration:input.duration,series});
 if(canonical===27224&&input.choice==='hurt'&&plan.events.length>2)throw Error('Repeated shield grants require explicitly paired break events');
 if(canonical===27025&&fields.summonConfirmed===true){
  const life=resolveEffectV3Card(input.card)?.params.life,events=plan.events.slice(1);
  if(life!==undefined&&events.some((e,i)=>i>0&&e.time-events[i-1].time<life-1e-8))throw Error('Overlapping summoned-entity assumptions require separate exact state events; do not infer resets');
 }
 if(input.choice==='rate-window'&&fields.windowDuration!==undefined){
  const events=plan.events.slice(1);
  if(fields.windowDuration<=0||events.some((e,i)=>e.time+fields.windowDuration!>input.duration||i>0&&events[i-1].time+fields.windowDuration!>e.time))throw Error('Explicit rate windows must fit duration and not overlap');
 }
 return {plan,projection:projectExplicitScenarioForEffect(plan,input.card.catalogId)};
}
export function runRepeatReference(input:RepeatPlanInput,cardStep=1_000_000):RepeatReferenceResult{
 const {plan,projection}=buildRepeatReferencePlan(input);
 // Single selected registration/level only, not current full equipment or set.
 const card={...input.card};
 if(!repeatRunnerSupports(projection.canonicalId,input.choice)||projection.events.length<=1)
  return {plan,projection,runner:'preview-only',rows:[],unresolved:[],note:projection.events.length<=1?
   '這組條件沒有可投影的明確事件。請補充所需欄位；未知不是零傷害。':'本重複事件入口目前僅提供投影預覽；請使用原本的單事件參考入口。'};
 if(projection.batch==='core'){
  const result=simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly EffectV3Event[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'已執行單張隔離參考；未改變角色或戰報。'};
 }
 if(projection.batch==='hit'){
  const result=replayEffectHitBatch({schema:EFFECT_HIT_SCHEMA,mode:projection.mode,cards:[card],events:projection.events as readonly EffectHitEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'已執行單張隔離參考；未改變角色或戰報。'};
 }
 if(projection.batch==='cast'){
  const result=simulateEffectV3CastBatch({schema:EFFECT_V3_CAST_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly CastBatchEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'已執行單張隔離參考；未改變角色或戰報。'};
 }
 if(projection.batch==='final'){
  const result=simulateEffectV3FinalBatch({schema:EFFECT_V3_FINAL_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly FinalBatchEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'已執行單張隔離參考；未改變角色或戰報。'};
 }
 if(projection.batch==='insanity'){
  const result=simulateEffectV3InsanityBatch({schema:EFFECT_V3_INSANITY_SCHEMA,mode:projection.mode,cards:[{...card,equippedBy:input.actor}],cardStep,setPolicy:'external',events:projection.events as readonly InsanityEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張情境（不含套裝），主人代價非傷害；未改變角色或戰報。'};
 }
 if(projection.batch==='survival'){
  const result=simulateEffectV3SurvivalBatch({schema:EFFECT_V3_SURVIVAL_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly SurvivalBatchEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張生存參考（不含套裝），未生成治療或攻擊事件；未改變角色或戰報。'};
 }
 if(projection.batch==='dodge'){
  const result=replayEffectDodgeBatch({schema:EFFECT_DODGE_SCHEMA,mode:projection.mode,cards:[card],events:projection.events as readonly DodgeEffectEvent[],activeKeys:[4457,4509].includes(projection.canonicalId)&&input.fields?.keyEffectActive!==undefined?(input.fields.keyEffectActive?[projection.canonicalId===4457?'b1k_spore':'b1k_hour']:[]):undefined});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張閃避／受傷參考，未生成閃避、攻擊或替身爆炸事件；未改變角色或戰報。'};
 }
 if(projection.batch==='kill'){
  const result=simulateEffectV3KillBatch({schema:EFFECT_V3_KILL_SCHEMA,mode:projection.mode,cards:[card],cardStep,pairPolicy:'external',events:projection.events as readonly KillBatchEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張擊殺參考，僅使用明示死者及獨立基準；未生成擊殺或傷害戰報。'};
 }
 if(projection.batch==='boundlessSecondary'){
  const result=simulateBoundlessSecondaryV3({schema:EFFECT_V3_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly BoundlessSecondaryEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張明示條件參考；未生成後續命中或更改實際冷卻/血量。'};
 }
 if(projection.batch==='finalReactive'){
  const result=replayFinalReactive({schema:EFFECT_FINAL_REACTIVE_SCHEMA,mode:projection.mode,cards:[card],events:projection.events as readonly FinalReactiveEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張明示條件參考；未生成實際攻擊、治療或倒下事件。'};
 }
 if(projection.batch==='reactive'){
  const result=replayReactiveBatch({schema:EFFECT_REACTIVE_SCHEMA,mode:projection.mode,cards:[card],events:projection.events as readonly ReactiveEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張明示參考；未生成後續複製傷害或回寫狀態。'};
 }
 if(projection.batch==='boundlessStatus'){
  const result=simulateEffectV3BoundlessStatus({schema:EFFECT_V3_BOUNDLESS_STATUS_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly BoundlessStatusEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張明示狀態/傷害參考；不自動演進毒層、生成 tick 或加總 DPS。'};
 }
 if(projection.batch==='hitExtra'){
  const result=replayEffectHitExtra({schema:EFFECT_HIT_EXTRA_SCHEMA,mode:projection.mode,cards:[card],events:projection.events as readonly HitExtraEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張明示命中參考；未生成額外命中或後續咬擊。'};
 }
 if(projection.batch==='boundlessThird'){
  const result=simulateEffectV3BoundlessThird({schema:EFFECT_V3_BOUNDLESS_THIRD_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly BoundlessThirdEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張明示命中參考；獨立基準非已核實戰公式，不加入 DPS。'};
 }
 if(projection.batch==='timed'){
  const result=simulateTimedEffectsV3({schema:EFFECT_V3_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly TimedEffectEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張逐次明示事件參考；無自動產生後續命中、召喚或治療。'};
 }
 if(projection.batch==='timedExtra'){
  const result=simulateExtraTimedEffectsV3({schema:EFFECT_V3_SCHEMA,mode:projection.mode,cards:[card],cardStep,events:projection.events as readonly ExtraTimedEvent[]});
  return {plan,projection,runner:'executed',rows:result.rows,unresolved:result.unresolved.map(row=>row.reason),note:'單張逐次明示事件參考；不自動轉換任何預算為傷害tick。'};
 }
 return {plan,projection,runner:'preview-only',rows:[],unresolved:[],note:'本重複事件入口尚無此處理器；僅顯示投影。'};
}
