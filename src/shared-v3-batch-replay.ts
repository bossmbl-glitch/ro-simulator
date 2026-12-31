/** Worker-side common bridge for source-bound V3 event reference batches.
 * No full catalog or private role state. Only explicit eligible opportunities
 * and separate model damage leaves are replayed. No inferred event feedback. */
import type {SharedEquippedCardDTO} from './shared-current-card-source-binding.ts';
import type {EquippedCardReceipt} from './shared-equipped-card-extension.ts';
import type {SharedNativeV2Scene} from './dummy-v2-engine.ts';
import {dummyCardIds} from './dummy-v2-engine.ts';
import type {sharedRoleEventLedger} from './shared-role-event-ledger.ts';
import type {DamageEvent,EffectOutcome} from './damage-event-ledger.ts';
import {canonicalJson,type Evidence} from './version-core.ts';
import type {FormulaResult} from './formula-engine.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import {resolveEffectV3Card,EFFECT_V3_SCHEMA} from './effect-v3-event-contract.ts';
import {EFFECT_V3_TIMED_IDS,simulateTimedEffectsV3,type TimedEffectEvent,type TimedEffectRow,type TimedFormula} from './effect-v3-timed.ts';
import {EFFECT_V3_EXTRA_TIMED_IDS,simulateExtraTimedEffectsV3,type ExtraTimedEvent,type ExtraTimedRow} from './effect-v3-extra-timed.ts';
import expansion from './data/hans-card-sets.json' with {type:'json'};
import {EFFECT_HIT_SCHEMA,EFFECT_HIT_IDS,replayEffectHitBatch,type EffectHitEvent,type EffectHitTraceRow} from './effect-v3-hit-batch.ts';
import {EFFECT_HIT_EXTRA_SCHEMA,EFFECT_HIT_EXTRA_IDS,replayEffectHitExtra,type HitExtraEvent,type HitExtraTrace} from './effect-v3-hit-extra.ts';

export type HitExtraReceiptOperands=Omit<Extract<HitExtraEvent,{kind:'hit'}>,'kind'|'id'|'time'|'evidence'|'targetId'>;
type WithoutEventIdentity<T>=T extends unknown?Omit<T,'id'|'time'|'evidence'>:never;
type WithoutNativeTarget<T>=T extends unknown?Omit<T,'id'|'time'|'evidence'|'targetId'|'targetKind'>:never;
export type HitBatchReceiptOperands=WithoutNativeTarget<Extract<EffectHitEvent,{kind:'hit'|'kill'}>>;
type BitePayload=WithoutEventIdentity<Extract<HitExtraEvent,{kind:'bite'}>>;
type TimedPayload=WithoutEventIdentity<Exclude<TimedEffectEvent,{kind:'start'}>>;
type ExtraTimedPayload=WithoutEventIdentity<Exclude<ExtraTimedEvent,{kind:'start'}>>;
/** Delayed native-linked card bites or independent explicit timed actor
 * events. No actor event becomes an inferred native contact. */
export type SharedBatchActorEvent=Readonly<{kind:'v3-batch';id:string;time:number;evidence:'observed'|'scenario'}&(
 {batch:'hit-extra';payload:BitePayload}|
 {batch:'timed';payload:TimedPayload}|
 {batch:'timed-extra';payload:ExtraTimedPayload}
)>;
const canon=(id:number)=>HERO_BASE_CARD[id]??id;
const v2Ids=new Set<number>(Object.values(dummyCardIds));
const hitPartners:Readonly<Record<number,readonly number[]>>={4367:[4365]};
const hitExtraPartners:Readonly<Record<number,readonly number[]>>={4526:[4591],4592:[4590,4591]};
const timedPartners:Readonly<Record<number,readonly number[]>>={4591:[4526,4590,4592]};
const factoryMembers=expansion.sets.find(s=>s.id==='S2')?.members??[];
function possibleFactorySetMembers(bound:SharedEquippedCardDTO){return new Set(bound.rows.flatMap(r=>r.catalogId!==null&&factoryMembers.includes(canon(r.catalogId))?[canon(r.catalogId)]:[])).size;}
type SourceRow=SharedEquippedCardDTO['rows'][number];
type Selected={id:number;row:SourceRow;input:{slotId:string;catalogId:number;level:number}};
/** A single exact card source per canonical ID. Duplicate and set variants
 * refuse replay rather than falling back to standalone coefficients. */
function selectBatchCards(bound:SharedEquippedCardDTO,ids:readonly number[],partners:Readonly<Record<number,readonly number[]>>,blocked:Map<number,string>,timed=false){
 const grouped=new Map<number,SourceRow[]>();
 for(const row of bound.rows)if(row.catalogId!==null){const id=canon(row.catalogId);grouped.set(id,[...(grouped.get(id)??[]),row]);}
 const selected:Selected[]=[],factoryCount=possibleFactorySetMembers(bound);
 for(const id of ids){
  const group=grouped.get(id);if(!group?.length)continue;
  if(v2Ids.has(id)||group.some(r=>r.status==='compatible-v2')){blocked.set(id,'Already V2-bound; duplicate batch replay forbidden');continue;}
  const sameTurrets=timed&&id===4392&&group.every(r=>r.catalogId===group[0].catalogId&&r.rank===group[0].rank&&canonicalJson(r.params)===canonicalJson(group[0].params));
  if(group.length!==1&&!sameTurrets||!timed&&group[0].catalogId!==id){blocked.set(id,'Duplicate/variant batch aggregation unresolved');continue;}
  if((partners[id]??[]).some(p=>grouped.has(p))||factoryCount>=5||timed&&factoryCount>=3&&[4392,4508].includes(id)){
   blocked.set(id,'Equipped batch set partner interaction unresolved');continue;
  }
  const groupInputs:Selected[]=[];
  for(const row of group){
   if(row.rank===null||row.catalogId===null||!row.params||!('description'in row)||!row.description){blocked.set(id,'Missing exact frozen rank/description');break;}
   const input={slotId:row.slotId,catalogId:row.catalogId,level:row.rank},reference=resolveEffectV3Card(input);
   if(!reference||canonicalJson(reference.params)!==canonicalJson(row.params)){blocked.set(id,'Frozen 0.38 batch rank differs from audited replay registry');break;}
   groupInputs.push({id,row,input});
  }
  if(!blocked.has(id))selected.push(...groupInputs);
 }
 return selected;
}
type Base=ReturnType<typeof sharedRoleEventLedger>;
type AdditiveTrace={canonicalId:number;eventId:string;time:number;slotId:string;level:number;status:string;
 detail:{kind:string;[key:string]:unknown};parameters:Readonly<Record<string,number>>;formula?:TimedFormula};
export function replaySharedV3Batches(bound:SharedEquippedCardDTO,scene:SharedNativeV2Scene,base:Base,receipts:readonly EquippedCardReceipt[]){
 const blocked=new Map<number,string>(),hitSelected=selectBatchCards(bound,EFFECT_HIT_IDS,hitPartners,blocked),hitExtraSelected=selectBatchCards(bound,EFFECT_HIT_EXTRA_IDS,hitExtraPartners,blocked),
  timedSelected=selectBatchCards(bound,EFFECT_V3_TIMED_IDS,timedPartners,blocked,true),
  extraTimedSelected=selectBatchCards(bound,EFFECT_V3_EXTRA_TIMED_IDS,{},blocked,true);
 const selected=[...hitSelected,...hitExtraSelected,...timedSelected,...extraTimedSelected];
 const byNative=new Map(scene.events.map(n=>[n.id,n])),byDirect=new Map(base.events.filter(e=>e.source==='direct').map(e=>[e.observation.nativeEventId,e]));
 const targetIds=new Set(Array.from({length:scene.targetCount},(_,i)=>'target:'+i));
 const start={id:'shared:batch-start',kind:'start',time:0,evidence:'scenario'} as const;
 const hitEvents:EffectHitEvent[]=[start],events:HitExtraEvent[]=[start],timedEvents:TimedEffectEvent[]=[start],extraTimedEvents:ExtraTimedEvent[]=[start];
 const turretShots=new Set<string>();
 const receiptsById=new Map<string,EquippedCardReceipt>(),parentsById=new Map<string,string>();
 for(const r of receipts){
  const e=r.event;
  if(r.hitBatch!==undefined){
   const x=r.hitBatch;
   if((e.kind!=='hit'&&e.kind!=='kill')||x.kind!==e.kind)throw Error('Hit-batch receipt does not match exact native hit/kill target');
   const n=byNative.get(r.parentNativeId??'');
   if(!n||n.kind!=='contact'||e.time!==n.time||e.targetId!=='target:'+n.target)throw Error('Hit-batch receipt does not match native contact');
   if(n.cardHitHookEligibility==='unknown')continue;
   const lists=x.kind==='hit'?[x.explosionTargets,x.falconTargets,x.shockTargets]:[x.shatterTargets];
   if(lists.some(list=>list?.some(t=>!targetIds.has(t.id))))throw Error('Hit-batch target outside shared scene');
   hitEvents.push({...x,id:e.id,time:e.time,evidence:e.evidence,targetId:e.targetId,targetKind:e.targetKind});
   receiptsById.set(e.id,r);parentsById.set(e.id,n.id);
  }
  if(r.hitExtra!==undefined){
   if(e.kind!=='hit')throw Error('Hit-extra receipt requires a native hit');
   const n=byNative.get(r.parentNativeId??'');
   if(!n||n.kind!=='contact'||e.time!==n.time||e.targetId!=='target:'+n.target)throw Error('Hit-extra receipt does not match native contact');
   if(n.cardHitHookEligibility==='unknown')continue;
   const x=r.hitExtra;
   for(const area of Object.values(x.areas??{}))if(area&&((!targetIds.has(area.centerId)&&area.centerId!=='player')||area.targets.some(t=>!targetIds.has(t.id))))throw Error('Hit-extra area target or center outside shared scene');
   // If initial/current cooldown readiness was not explicitly supplied,
   // remove only that card's roll/area. Its reference state may remain
   // uncertain but cannot generate an unsupported damage leaf.
   const rolls=x.readyBefore?.[4529]===true?x.rolls:undefined;
   const areas=x.readyBefore?.[4529]===true?x.areas:x.areas&&Object.fromEntries(Object.entries(x.areas).filter(([id])=>id!=='4529')) as typeof x.areas;
   events.push({...x,rolls,areas,id:e.id,time:e.time,evidence:e.evidence,kind:'hit',targetId:e.targetId});
   receiptsById.set(e.id,r);parentsById.set(e.id,n.id);
  }

  if(e.kind==='v3-batch'&&e.batch==='hit-extra'){
   if(r.hitExtra!==undefined||e.payload.kind!=='bite'||!targetIds.has(e.payload.targetId))throw Error('Invalid explicit hit-extra bite receipt');
   if(e.payload.triggerEventId===e.id)throw Error('Self-linked hit-extra bite');
   events.push({...e.payload,id:e.id,time:e.time,evidence:e.evidence});
   receiptsById.set(e.id,r);
   const parentNative=parentsById.get(e.payload.triggerEventId);
   if(parentNative)parentsById.set(e.id,parentNative);
  }else if(e.kind==='v3-batch'&&(e.batch==='timed'||e.batch==='timed-extra')){
   if(r.hitExtra!==undefined)throw Error('Timed actor cannot also be a native hit');
   const p=e.payload;
   const lists=['targets','playerTargets','blastTargets'].flatMap(key=>{const a=(p as unknown as Record<string,unknown>)[key];return a===undefined?[]:[a]});
   if(lists.some(list=>!Array.isArray(list)||list.some(t=>!t||typeof t.id!=='string'||!targetIds.has(t.id)))||
    'target'in p&&p.target&&!targetIds.has(p.target.id)||'primaryTargetId'in p&&p.primaryTargetId&&!targetIds.has(p.primaryTargetId))throw Error('Timed batch target outside shared scene');
   if(p.kind==='turret-shot'){
    const key=p.turretIndex+':'+e.time;
    if(turretShots.has(key))throw Error('Duplicate turret shot opportunity');
    turretShots.add(key);
   }
   const identity={id:e.id,time:e.time,evidence:e.evidence};
   if(e.batch==='timed')timedEvents.push({...e.payload,...identity});
   else extraTimedEvents.push({...e.payload,...identity});
   receiptsById.set(e.id,r);
  }else if((e as {kind:string}).kind==='v3-batch')throw Error('Unsupported explicit batch actor event');
 }
 const hitTraces:EffectHitTraceRow[]=[],traces:HitExtraTrace[]=[],timedTraces:TimedEffectRow[]=[],extraTimedTraces:ExtraTimedRow[]=[];
 if(hitSelected.length){
  const result=replayEffectHitBatch({schema:EFFECT_HIT_SCHEMA,mode:'ordinary',cards:hitSelected.map(c=>c.input),events:hitEvents,explicitStateOnly:true});
  for(const c of result.cards){
   const source=hitSelected.find(s=>s.id===c.canonicalId&&s.row.slotId===c.slotId);
   if(!source||c.level!==source.row.rank||canonicalJson(c.parameters)!==canonicalJson(source.row.params))throw Error('Hit batch replay source operands disagree with frozen role');
  }
  for(const c of result.unresolved)blocked.set(c.card.catalogId,c.reason);
  hitTraces.push(...result.rows);
 }
 // Replay one shared ordered opportunity stream. Card-specific counters,
 // cooldowns, and bite state remain inside the existing batch implementation.
 if(hitExtraSelected.length){
  const result=replayEffectHitExtra({schema:EFFECT_HIT_EXTRA_SCHEMA,mode:'ordinary',cards:hitExtraSelected.map(c=>c.input),events});
  for(const c of result.cards){
   const source=hitExtraSelected.find(s=>s.id===c.canonicalId&&s.row.slotId===c.slotId);
   if(!source||c.slotId!==source.row.slotId||c.level!==source.row.rank||canonicalJson(c.parameters)!==canonicalJson(source.row.params))throw Error('Batch replay source operands disagree with frozen role');
  }
  for(const c of result.unresolved)blocked.set(c.card.catalogId,c.reason);
  traces.push(...result.rows);
 }
 function verifyTimedCards(result:ReturnType<typeof simulateTimedEffectsV3>|ReturnType<typeof simulateExtraTimedEffectsV3>,sources:Selected[]){
  for(const c of result.cards){
   const source=sources.find(s=>s.id===c.canonicalId&&s.row.slotId===c.slotId);
   if(!source||c.level!==source.row.rank||canonicalJson(c.params)!==canonicalJson(source.row.params))throw Error('Timed replay operands disagree with frozen role');
  }
  for(const c of result.unresolved)blocked.set(canon(c.card.catalogId),c.reason);
 }
 if(timedSelected.length){
  const result=simulateTimedEffectsV3({schema:EFFECT_V3_SCHEMA,mode:'ordinary',cards:timedSelected.map(c=>c.input),events:timedEvents});
  verifyTimedCards(result,timedSelected);timedTraces.push(...result.rows);
 }
 if(extraTimedSelected.length){
  const result=simulateExtraTimedEffectsV3({schema:EFFECT_V3_SCHEMA,mode:'ordinary',cards:extraTimedSelected.map(c=>c.input),events:extraTimedEvents});
  verifyTimedCards(result,extraTimedSelected);extraTimedTraces.push(...result.rows);
 }
 const rows:DamageEvent[]=[],activationByDamageEvent:Record<string,string>={},effects:EffectOutcome[]=[],added=new Set<number>();
 const versionId=base.ledger.versionId;
 function append(t:AdditiveTrace,source:Selected,i:number,batch:'hit'|'hit-extra'|'timed'|'timed-extra'){
  const d=t.detail;
  if(t.status!=='modeled'||d.kind!=='damage')return;
  const r=receiptsById.get(t.eventId),nativeId=parentsById.get(t.eventId),n=byNative.get(nativeId??''),parent=byDirect.get(nativeId);
  // No autonomous/no-parent damage in hit-extra. A bite must resolve back to
  // the confirmed original trigger, not a skill chosen by timestamp.
  const nativeBatch=batch==='hit'||batch==='hit-extra';
  if(!r||nativeBatch&&(!n||n.kind!=='contact'||!parent)||!nativeBatch&&(r.event.kind!=='v3-batch'||r.event.batch!==batch)||
   typeof d.targetId!=='string'||!targetIds.has(d.targetId)||typeof d.amount!=='number'||typeof d.base!=='number'||typeof d.multiplier!=='number'||!Number.isFinite(d.amount)||d.amount!==d.base*d.multiplier||d.amount<0||
   canonicalJson(t.parameters)!==canonicalJson(source.row.params)||t.slotId!==source.row.slotId||t.level!==source.row.rank||
   !nativeBatch&&(!t.formula||t.formula.unit!=='damage'||t.formula.value!==d.amount))throw Error('Invalid batch damage operands or causal parent');
  if(d.amount===0)return; // no zero padding
  const id='v3-batch:'+batch+':'+i,cardId=t.canonicalId,
   origin=typeof d.triggerEventId==='string'?d.triggerEventId:r.event.kind==='v3-batch'&&r.event.batch==='timed-extra'&&r.event.payload.kind==='hex-payment'?r.event.payload.applicationEventId:t.eventId;
  const actorPayload=r.event.kind==='v3-batch'?r.event.payload:null;
  const skillId=n?.skillId??'role:timed-card';
  const evidence:Evidence={sourceVersion:source.row.source.version,confidence:'estimated',reference:source.row.source.mechanicsSha+'; '+r.reference,
   scope:'Exact frozen 0.38 rank; existing V3 event reference with explicit opportunity and separate damage basis/live target. No live settlement, generated attacks or proc feedback.'};
  const formula:FormulaResult={status:'known',versionId,formulaKey:'card:'+cardId+':'+batch,value:d.amount,unit:'damage',confidence:'estimated',reason:null,trace:{domain:'damage',expression:t.formula?.expression??'{explicitBasis} × {multiplier}',substituted:t.formula?.substituted??(d.base+' × '+d.multiplier),
   inputs:{...(t.formula?.inputs??{}),explicitBasis:d.base,multiplier:d.multiplier,cardRank:source.row.rank,slotId:source.row.slotId,cardKey:source.row.cardKey,params:source.row.params,receiptId:t.eventId,triggerReceiptId:origin,...(n?{nativeEventId:n.id}:{}),...(actorPayload?{actorPayload}:{}),equippedCopies:selected.filter(s=>s.id===cardId).map(s=>({slotId:s.row.slotId,cardKey:s.row.cardKey,rank:s.row.rank})),detail:d},
   inputUnits:{explicitBasis:'damage',multiplier:'multiplier'},rounding:'None; original reference operand',assumptions:['description'in source.row?source.row.description??'':'',evidence.scope,...(t.formula?[t.formula.basis]:[])],resolvedRules:{},evidence:[{key:'frozen-card-row',definedIn:versionId,evidence}]}};
  rows.push({id,versionId,time:t.time,targetId:d.targetId,skillId,effectId:'card:'+cardId,...(parent?{parentId:'v2:'+parent.observation.ordinal}:{}),role:'damage',amount:d.amount,formula,evidence,reason:String(d.mechanic)});
  activationByDamageEvent[id]='v3-'+batch+':'+cardId+':'+origin;added.add(cardId);
 }
 function appendBatch(ts:readonly (EffectHitTraceRow|HitExtraTrace|TimedEffectRow|ExtraTimedRow)[],batch:'hit'|'hit-extra'|'timed'|'timed-extra'){
  ts.forEach((t,i)=>{const source=selected.find(s=>s.id===t.canonicalId&&s.row.slotId===t.slotId);if(source&&!blocked.has(source.id))append(t as AdditiveTrace,source,i,batch);});
 }
 appendBatch(hitTraces,'hit');appendBatch(traces,'hit-extra');appendBatch(timedTraces,'timed');appendBatch(extraTimedTraces,'timed-extra');
 for(const id of new Set(selected.map(s=>s.id))){
  const s=selected.find(c=>c.id===id)!;
  if(blocked.has(s.id))continue;
  const effectId='card:'+s.id;
  effects.push({effectId,status:added.has(s.id)?'triggered':'unknown',reason:added.has(s.id)?'Explicit current batch damage leaf':'No confirmed positive batch damage (not zero)'});
  effects.push({effectId:'card-feedback:'+s.id,status:'unknown',reason:'Other opportunities, native hit feedback, control, haste, HP and live settlement remain unverified.'});
 }
 for(const [id,reason] of blocked)if(!v2Ids.has(id))effects.push({effectId:'card:'+id,status:'unknown',reason});
 return {rows,activationByDamageEvent,effects,accepted:[...new Set(selected.filter(s=>!blocked.has(s.id)).map(s=>s.id))],blocked:[...blocked],hitTraces,hitExtraTraces:traces,timedTraces,extraTimedTraces};
}
