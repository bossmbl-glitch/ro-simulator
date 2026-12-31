/** Frozen 0.38 equipped-card bridge. Explicit event receipts on the SAME role
 * timeline. Damage leaves are conditional, additive reference-model amounts,
 * never evidence of current server scheduling, settlement or trigger feedback. */
import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {JERRY_REFERENCE_CHECKPOINT} from './jerry-reference-checkpoint.ts';
import {bindFrozenRoleCardSources,sharedEquippedCardDTO,type SharedEquippedCardDTO,type Frozen4145Binding,type Frozen4985Binding,type Frozen4134Binding,type Frozen4490Binding,type FrozenExplicitBounceBinding,type EquippedCardReference} from './shared-current-card-source-binding.ts';
import {sharedRoleEventLedger,type ExternalTalentLeaf} from './shared-role-event-ledger.ts';
import {canonicalJson,type Evidence} from './version-core.ts';
import {createDamageLedger,aggregateDamage,type DamageEvent,type EffectOutcome} from './damage-event-ledger.ts';
import {dummyCardIds,type SharedNativeV2Scene,type Current4985NativeHit} from './dummy-v2-engine.ts';
import {EFFECT_V3_SCHEMA,EFFECT_V3_IMPLEMENTED,resolveEffectV3Card,simulateEffectV3,type EffectV3Event,type EffectV3TraceRow} from './effect-v3-event-contract.ts';
import {EFFECT_REACTIVE_SCHEMA,replayReactiveBatch,type ReactiveEvent,type ReactiveTrace} from './effect-v3-reactive-batch.ts';
import type {FormulaResult} from './formula-engine.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import {evaluateLatest4134,evaluateLatest4490,type Explicit4134Operands,type Explicit4490Operands} from './latest-explicit-card-events.ts';
import {replaySharedV3Batches,type SharedBatchActorEvent,type HitExtraReceiptOperands,type HitBatchReceiptOperands} from './shared-v3-batch-replay.ts';


type ReceiptEvent=Exclude<EffectV3Event,{kind:'start'}>;
/** Explicit quantity, target geometry and event authenticity are the caller's
 * scenario/observed inputs, not inferred from displayed weapon numbers. A
 * contact receipt must refer to that specific native contact; actor receipts
 * (revive/hurt/interval) cannot masquerade as ordinary skill damage. */
export type EquippedCardReceipt=Readonly<{
 event:ReceiptEvent|SharedBatchActorEvent;reference:string;parentNativeId?:string;
 confirmedEvent:true;confirmedOperands:true;
 /** Exact separate hit-extra eligibility/count/roll/areas for this native hit. */
 hitExtra?:HitExtraReceiptOperands;
 /** Explicit native hit/kill source-specific ready/count/state/geometry. */
 hitBatch?:HitBatchReceiptOperands;
 /** Explicit kill counter immediately BEFORE this exact kill. */
 judgmentKillCountBefore?:number;
 /** Only this exact card's check instant; the 4357 execute HP check need not coincide. */
 current4985TargetState?:Readonly<{confirmedAt4985Check:true;hpAtCheck:number;maxTargetHp:number}>;
 /** Independent per-card RNG/readiness/bounce path/basis receipt. This does
  * not borrow the 4991 roll or assume additional targets from scene size. */
 current4134?:Readonly<Omit<Explicit4134Operands,'id'|'rank'|'singleCardConfirmed'|'ordinaryModeConfirmed'|'eventConfirmed'|'basicHitConfirmed'>>;
 /** Explicit non-set dodge activation identity + actual follow-up hit ordinal.
  * No dodge from flee percentage, no guessed damage buff uptime. */
 current4490?:Readonly<Omit<Explicit4490Operands,'id'|'rank'|'singleCardConfirmed'|'ordinaryModeConfirmed'|'eventConfirmed'|'sinceDodgeSeconds'>&{dodgeActivationId:string;dodgeTime:number}>;


}>;
const classicIds=new Set<number>(EFFECT_V3_IMPLEMENTED);
const relevant=[...EFFECT_V3_IMPLEMENTED,4407] as readonly number[];
const canon=(id:number)=>HERO_BASE_CARD[id]??id;
const v2Ids=new Set<number>(Object.values(dummyCardIds));
const partner:Readonly<Record<number,readonly number[]>>={4994:[4995],4995:[4994],4996:[4462],4991:[4989],4407:[4485]};
/** These formulas emit separate modeled leaves, not damage-buff modifications,
 * cooldown savings, execution HP, healing, or other scheduler inputs. */
const damageIds=new Set([4144,4994,4996,4991,4407]);

export function sharedEquippedCardLedger(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,job:string,equipped:readonly EquippedCardReference[],
 input:SharedNativeV2Scene,coverage:readonly EffectOutcome[],receipts:readonly EquippedCardReceipt[]=[],talentLeaves:readonly ExternalTalentLeaf[]=[]){
 const bound=bindFrozenRoleCardSources(snapshot,bundle,job,equipped);
 if(!bound)throw Error('Exact frozen equipment card source required');
 return sharedEquippedCardLedgerFromBound(sharedEquippedCardDTO(bound),input,coverage,receipts,talentLeaves);
}
/** Worker-side entry: consume only the already-bound role card rows. No
 * catalog packs, role card option resolver, functions or private profile are
 * needed. Validation here protects source identity, slot consistency and
 * exact current-4145 staging metadata across serialization. */
export function sharedEquippedCardLedgerFromBound(bound:SharedEquippedCardDTO,input:SharedNativeV2Scene,
 coverage:readonly EffectOutcome[],receipts:readonly EquippedCardReceipt[]=[],talentLeaves:readonly ExternalTalentLeaf[]=[]){
 const checkpoint=JERRY_REFERENCE_CHECKPOINT;
 if(!bound||bound.sourceVersion!==checkpoint.version||bound.completeConfiguration!==false||!Array.isArray(bound.rows)||
  !Array.isArray(bound.current4145)||!Array.isArray(bound.current4985)||!Array.isArray(bound.current4134)||!Array.isArray(bound.current4490)||new Set(bound.rows.map(r=>r.slotId)).size!==bound.rows.length||
  bound.rows.some(r=>!r.slotId?.trim()||!r.slotType?.trim()||!r.cardKey?.trim()||r.source.version!==checkpoint.version||
   r.source.mechanicsSha!==checkpoint.mechanicsSha||r.source.terminologyCommit!==checkpoint.terminologyCommit)||
  canonicalJson(bound.rows.flatMap(r=>r.catalogId===null?[]:[r.catalogId]))!==canonicalJson(bound.catalogIds)||
  canonicalJson(bound.rows.flatMap(r=>r.ability?[r.ability]:[]))!==canonicalJson(bound.abilities))
  throw Error('Invalid or non-frozen bound role card DTO');
 if(canonicalJson(bound.catalogIds)!==canonicalJson(input.catalogIds)||canonicalJson(bound.abilities)!==canonicalJson(input.abilities))
  throw Error('Timeline equipped cards differ from verified role slots');
 const sourceBySlot=new Map(bound.rows.map(x=>[x.slotId,x]));
 const groups=new Map<number,typeof bound.rows>();
 for(const r of bound.rows)if(r.catalogId!==null){const id=canon(r.catalogId);groups.set(id,[...(groups.get(id)??[]),r]);}
 const accepted=new Map<number,NonNullable<ReturnType<typeof resolveEffectV3Card>>[]>();
 const blocked=new Map<number,string>();
 let currentCooldown: Frozen4145Binding|null=null;
 for(const id of relevant){
  const group=groups.get(id);if(!group?.length)continue;
  if(v2Ids.has(id)||group.some(r=>r.status==='compatible-v2')){blocked.set(id,'Already handled by V2; V3 must not duplicate it');continue;}
  // Cross-set interactions can change the coefficient, counter or priority.
  // Do not replay the standalone formula with an equipped partner, even if
  // that partner is not yet supported by the extension.
  if((partner[id]??[]).some(p=>groups.has(p))){blocked.set(id,'Equipped set partner interactions require a verified shared event rule');continue;}
  const resolved=group.map(r=>r.catalogId===null||r.rank===null||!r.params||!('description'in r)||!r.description?null:
   resolveEffectV3Card({slotId:r.slotId,catalogId:r.catalogId,level:r.rank}));
  if(resolved.some((c,i)=>!c||canonicalJson(c.params)!==canonicalJson(group[i].params))){
   // 4145 changed ranks already have a separately audited 0.38 exact-event
   // evaluator; do not run the old V3 coefficients. The same cast sequence
   // consumes the documented next-cast effect, without rewriting the native
   // scheduler until its ordering and cooldown composition are established.
   const row=group[0];
   if(id===4145&&group.length===1&&row.catalogId===id&&row.rank!==null&&row.params){
    const staged=bound.current4145.filter(r=>r.slotId===row.slotId);
    const c=staged[0];
    if(staged.length===1&&c.rank===row.rank&&c.cardKey===row.cardKey&&'description'in row&&c.description===row.description&&
     canonicalJson(c.source)===canonicalJson(row.source)&&canonicalJson(c.params)===canonicalJson(row.params)&&
     Object.keys(c.params).sort().join(' ')==='cut every'&&Number.isFinite(c.params.cut)&&c.params.cut>=0&&c.params.cut<=1&&Number.isFinite(c.params.every)&&c.params.every>0){
     currentCooldown=c;continue;
    }
   }
   blocked.set(id,'Frozen 0.38 rank parameters differ or lack evidence');continue;
  }
  // Even equal values do not establish hero scaling or a duplicate policy;
  // V3 already knows explicit nonstacking 4144 / 4988 only.
  if(group.some(r=>r.catalogId!==id)||group.length>1&&![4144,4988].includes(id)){blocked.set(id,'Multiple/variant copies lack verified current aggregation order');continue;}
  accepted.set(id,resolved as NonNullable<ReturnType<typeof resolveEffectV3Card>>[]);
 }
 // Frozen changed 4985 is an existing V2 modifier kernel with newly bound
 // rank operands. It only runs via precise state receipts; never combine with
 // a legacy execute ability or multiple ambiguous copies.
 let current4985:Frozen4985Binding|null=null;
 const group4985=groups.get(4985),ambiguous4985=!!group4985&&group4985.length>1&&group4985.some(r=>r.status!=='compatible-v2');
 if(group4985?.length&&!group4985.some(r=>r.status==='compatible-v2')){
  const row=group4985[0],staged=bound.current4985.filter(r=>r.slotId===row.slotId),c=staged[0];
  if(group4985.length===1&&row.catalogId===4985&&staged.length===1&&c.rank===row.rank&&c.cardKey===row.cardKey&&'description'in row&&c.description===row.description&&
   canonicalJson(c.source)===canonicalJson(row.source)&&canonicalJson(c.params)===canonicalJson(row.params))current4985=c;
  else blocked.set(4985,'Current 4985 changed rank or duplicate/variant selection is unresolved');
 }else if(group4985?.length&&bound.current4985.length){
  blocked.set(4985,'Current 4985 may not be combined with legacy V2 execute');
 }
 const current4985Hits:Current4985NativeHit[]=[];
 let current4134:Frozen4134Binding|null=null;
 const group4134=groups.get(4134);
 if(group4134?.length){
  const row=group4134[0],staged=bound.current4134.filter(r=>r.slotId===row.slotId),c=staged[0];
  if(group4134.length===1&&row.catalogId===4134&&staged.length===1&&c.rank===row.rank&&c.cardKey===row.cardKey&&'description'in row&&c.description===row.description&&
   canonicalJson(c.source)===canonicalJson(row.source)&&canonicalJson(c.params)===canonicalJson(row.params))current4134=c;
  else blocked.set(4134,'Current 4134 exact row/duplicate aggregation unresolved');
 }

 let current4490:Frozen4490Binding|null=null;
 const group4490=groups.get(4490);
 if(group4490?.length){
  const row=group4490[0],staged=bound.current4490.filter(r=>r.slotId===row.slotId),c=staged[0];
  if(group4490.length===1&&row.catalogId===4490&&staged.length===1&&c.rank===row.rank&&c.cardKey===row.cardKey&&'description'in row&&c.description===row.description&&
   canonicalJson(c.source)===canonicalJson(row.source)&&canonicalJson(c.params)===canonicalJson(row.params)&&!groups.has(4263))current4490=c;
  else blocked.set(4490,'Current 4490 duplicate/set/row interaction unresolved');
 }
 const byNative=new Map(input.events.map(e=>[e.id,e]));
 const targetIds=new Set(Array.from({length:input.targetCount},(_,i)=>'target:'+i));
 const receiptById=new Map<string,EquippedCardReceipt>();
 const claimed=new Set<string>();let last=-1;
 for(const r of receipts){
  const e=r.event;
  if(r.confirmedEvent!==true||r.confirmedOperands!==true||!r.reference?.trim()||!e.id?.trim()||receiptById.has(e.id)||(e.id==='shared:start'||e.id==='shared:batch-start'||e.id.startsWith('shared:cast:'))||byNative.has(e.id)||!Number.isFinite(e.time)||e.time<last||e.time<0||e.time>=input.duration)throw Error('Invalid explicit shared card receipt');
  last=e.time;receiptById.set(e.id,r);
  if('targetId'in e&&!targetIds.has(e.targetId)||'targets'in e&&e.targets?.some(t=>!targetIds.has(t.id))||'chainTargets'in e&&e.chainTargets?.some(t=>!targetIds.has(t.id)))throw Error('Receipt target outside shared scene');
  if(['hit','basic-hit','main-attack','kill','cast'].includes(e.kind)){
   const n=byNative.get(r.parentNativeId??'');
   if(!n||e.time!==n.time||e.kind==='cast'&&(n.kind!=='cast'||n.skillId!==e.skillId)||e.kind!=='cast'&&n.kind!=='contact'||
     n.kind==='contact'&&'targetId'in e&&e.targetId!=='target:'+n.target||e.kind==='basic-hit'&&n.skillId!=='basic_attack')throw Error('Receipt not linked to exact native event');
   const identity=n.id+':'+e.kind;if(claimed.has(identity))throw Error('Duplicate native card opportunity');claimed.add(identity);
   if(e.kind==='kill'&&e.cause!=='ordinary'&&(e.cause!=='execute4357'||!accepted.has(4357)))throw Error('Native contact receipt cannot prove an unequipped or unresolved card caused a kill');
   if(current4985&&e.kind==='hit'&&n.kind==='contact'&&n.cardHitHookEligibility!=='unknown'&&r.current4985TargetState?.confirmedAt4985Check===true){
    // 4985 target HP is explicitly supplied at the check instant, not inferred
    // from HP before/after other damage. Preserve ordinary V2 modifier order.
    current4985Hits.push({nativeEventId:n.id,receiptId:e.id,reference:r.reference,binding:current4985,hpAtCheck:r.current4985TargetState.hpAtCheck,maxTargetHp:r.current4985TargetState.maxTargetHp,targetKind:e.targetKind});
   }
  }else if(r.parentNativeId!==undefined)throw Error('Actor receipt must not be falsely attributed to a native contact');
  if(r.current4490!==undefined&&(e.kind!=='hit'||!r.current4490.dodgeActivationId?.trim()||!Number.isFinite(r.current4490.dodgeTime)||r.current4490.dodgeTime<0||r.current4490.dodgeTime>e.time||!Array.isArray(r.current4490.targetIds)||r.current4490.targetIds.some(id=>!targetIds.has(id))))throw Error('Invalid explicit 4490 dodge/bounce receipt');
  if(r.current4134!==undefined&&(e.kind!=='basic-hit'||!Array.isArray(r.current4134.targetIds)||r.current4134.targetIds.some(id=>!targetIds.has(id))))throw Error('Invalid explicit 4134 basic-hit/bounce receipt');
  if(r.current4985TargetState!==undefined&&(e.kind!=='hit'||r.current4985TargetState.confirmedAt4985Check!==true))throw Error('Invalid current 4985 target-state receipt');
  if(r.judgmentKillCountBefore!==undefined&&(e.kind!=='kill'||!Number.isSafeInteger(r.judgmentKillCountBefore)||r.judgmentKillCountBefore<0))throw Error('Invalid explicit judgment counter');
 }
 // One model execution after validating the native-linked state receipts.
 // Legacy effects later in the hit use the same modified hit/average, not an
 // unrelated additive damage replay. Explicit 4985 feedback coverage remains
 // unknown (missing HP/opportunity receipts and live ordering).
 const modellingInput=ambiguous4985?{...input,abilities:input.abilities.filter(a=>a.effect!=='execute')}:input;
 const base=sharedRoleEventLedger(modellingInput,current4985||ambiguous4985?coverage.filter(e=>e.effectId!=='card:4985'):coverage,talentLeaves,current4985Hits);
 const byContact=new Map(base.events.filter(e=>e.source==='direct').map(e=>[e.observation.nativeEventId,e]));
 if(current4985&&!current4985Hits.length)blocked.set(4985,'No explicit target HP/HP maximum at the 4985 native check');
 const start={id:'shared:start',kind:'start',time:0,evidence:'scenario'} as const;
 // Use all explicit receipts once in an ordered shared replay, not a separate
 // fresh state for each native skill. No fabricated random roll or kill.
 const v3Cards=[...accepted].filter(([id])=>classicIds.has(id)).flatMap(([,cs])=>cs.map(c=>({slotId:c.slotId,catalogId:c.catalogId,level:c.level})));
 // Every actual model cast participates in cooldown opportunity ordering,
 // including unreceipted casts. An unreceipted native cast has no invented
 // cooldown operand, but still consumes an explicitly ready next-cast state.
 // If an interval and native cast tie, their order is not known: refuse that
 // timer receipt instead of assigning the benefit to an arbitrary skill.
 const intervalTies=receipts.filter(r=>r.event.kind==='interval'&&r.event.canonicalId===4145&&input.events.some(n=>n.kind==='cast'&&n.time===r.event.time));
 if(intervalTies.length&&(accepted.has(4145)||currentCooldown)){accepted.delete(4145);currentCooldown=null;blocked.set(4145,'Timer readiness coincides with native cast; ordering unknown');}
 const replayCards=v3Cards.filter(c=>accepted.has(canon(c.catalogId)));
 const replayEvents: EffectV3Event[]=[...receipts.flatMap(r=>r.event.kind==='v3-batch'?[]:[r.event]),...input.events.flatMap(n=>n.kind==='cast'&&!claimed.has(n.id+':cast')?[{kind:'cast',id:'shared:cast:'+n.id,time:n.time,skillId:n.skillId,evidence:'scenario'} as const]:[])].sort((a,b)=>a.time-b.time);
 // For changed current ranks, apply the exact 0.38 reduction to the explicit
 // cooldown basis (when available) and record which real model cast consumed
 // readiness. It is not added to damage or used to fabricate new casts.
 const latestCooldownTraces: {eventId:string;skillId:string;rank:number;slotId:string;time:number;factor:number;appliedSeconds:number|null;cooldownAfter:number|null;params:{cut:number;every:number};status:'reference'|'unknown'}[]=[];
 if(currentCooldown){
  const c=currentCooldown;let lastReady:number|null=null,pending=false,uncertain=false;
  for(const e of replayEvents){
   if(e.kind==='interval'&&e.canonicalId===4145){
    if(e.time-(lastReady??0)<c.params.every){if(lastReady===null)uncertain=true;continue;}
    lastReady=e.time;if(pending)uncertain=true;pending=true;continue;
   }
   if(e.kind!=='cast'||!pending&&!uncertain)continue;
   const o=e.cooldownBeforeEffect;
   // Identical arithmetic to the audited explicit 4145 evaluator. Here the
   // exact source-bound row travels with the role; the timeline still requires
   // explicit confirmed ready interval and cooldown operand.
   const calculated=!uncertain&&o!==undefined&&Number.isFinite(o)&&o>=0?o*(1-c.params.cut):null;
   const after=calculated!==null&&Number.isFinite(calculated)&&calculated>=0?calculated:null;
   latestCooldownTraces.push({eventId:e.id,skillId:e.skillId,rank:c.rank,slotId:c.slotId,time:e.time,factor:1-c.params.cut,appliedSeconds:typeof after==='number'&&o!==undefined?o-after:null,cooldownAfter:typeof after==='number'?after:null,params:c.params,status:typeof after==='number'?'reference':'unknown'});
   pending=false;uncertain=false;
  }
 }
 const traces: (EffectV3TraceRow|ReactiveTrace)[]=[...simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode:'ordinary',cards:replayCards,events:[start,...replayEvents]}).rows];
 const judgment=accepted.get(4407);
 if(judgment){
  const killEvents=receipts.flatMap(r=>{const e=r.event;return e.kind==='kill'?[{...e,eligible:true,killCountBefore:r.judgmentKillCountBefore,judgmentArea:e.targets?{centerId:e.targetId,targets:e.targets.filter(t=>t.id!==e.targetId)}:undefined} as ReactiveEvent]:[]});
  traces.push(...replayReactiveBatch({schema:EFFECT_REACTIVE_SCHEMA,mode:'ordinary',cards:judgment.map(c=>({slotId:c.slotId,catalogId:c.catalogId,level:c.level})),events:[start,...killEvents]}).rows);
 }
 const rows:DamageEvent[]=[...base.ledger.events],activationByDamageEvent={...base.activationByDamageEvent};
 const added=new Set<number>(),versionId=base.ledger.versionId;
 for(const [i,t] of traces.entries()){
  if(t.status!=='modeled'||t.detail.kind!=='damage'||!damageIds.has(t.canonicalId))continue;
  const r=receiptById.get(t.eventId),source=sourceBySlot.get(t.slotId),d=t.detail;
  if(!r||!source||!targetIds.has(d.targetId)||!Number.isFinite(d.amount)||d.amount<0||d.amount!==d.base*d.multiplier)throw Error('Invalid extension damage provenance');
  const n=byNative.get(r.parentNativeId??''),parent=byContact.get(r.parentNativeId);
  const skillId=n?.skillId??'actor:'+r.event.kind,id='v3-card:'+i;
  const evidence:Evidence={sourceVersion:JERRY_REFERENCE_CHECKPOINT.version,confidence:'estimated',reference:JERRY_REFERENCE_CHECKPOINT.mechanicsSha+'; '+r.reference,scope:'Explicit same-timeline reference event and exact 0.38 catalog parameters. No live settlement or feedback verified.'};
  const formula:FormulaResult={status:'known',versionId,formulaKey:'card:'+t.canonicalId+':'+d.mechanic,value:d.amount,unit:'damage',confidence:'estimated',reason:null,trace:{domain:'damage',expression:'{explicitBasis} × {catalogMultiplier}',substituted:d.base+' × '+d.multiplier,inputs:{explicitBasis:d.base,catalogMultiplier:d.multiplier,slotId:source.slotId,cardKey:source.cardKey,rank:source.rank,params:source.params,trigger:r.event.kind,eventId:r.event.id},inputUnits:{explicitBasis:'damage',catalogMultiplier:'multiplier'},rounding:'None; reference basis only',assumptions:[('description'in source?source.description:null)??'',evidence.scope],resolvedRules:{},evidence:[{key:'frozen-card-row',definedIn:versionId,evidence}]}};
  rows.push({id,versionId,time:t.time,targetId:d.targetId,skillId,effectId:'card:'+t.canonicalId,...(parent?{parentId:'v2:'+parent.observation.ordinal}:{}),role:'damage',amount:d.amount,formula,evidence,reason:d.mechanic});
  activationByDamageEvent[id]='v3-card:'+t.canonicalId+':'+t.eventId;added.add(t.canonicalId);
 }
 /** One leaf template for explicit current bounces. The receipt already
  * confirms the damage basis, exact targets and proc; no recursive feedback. */
 function appendExplicitBounceLeaf(cardId:4134|4490,c:FrozenExplicitBounceBinding,r:EquippedCardReceipt,skillId:string,parentOrdinal:number,basis:number,targetIds:readonly string[],d:{targetId:string;amount:number},ordinal:number,activationId:string,detail:Record<string,unknown>){
  if(d.amount<=0)return;
  const id='latest-'+cardId+':'+r.event.id+':'+ordinal;
  const evidence:Evidence={sourceVersion:c.source.version,confidence:'estimated',reference:c.source.mechanicsSha+'; '+r.reference,scope:'Exact 0.38 rank and explicitly confirmed trigger, bounce path and damage basis; no server settlement or trigger feedback inferred.'};
  const formula:FormulaResult={status:'known',versionId,formulaKey:cardId===4134?'card:4134:bats':'card:4490:foxfire',value:d.amount,unit:'damage',confidence:'estimated',reason:null,trace:{domain:'damage',expression:'{explicitBasis} × {pct}',substituted:basis+' × '+c.params.pct,inputs:{explicitBasis:basis,pct:c.params.pct,rank:c.rank,slotId:c.slotId,cardKey:c.cardKey,params:c.params,targetIds,eventId:r.event.id,...detail},inputUnits:{explicitBasis:'damage',pct:'multiplier'},rounding:'None; reference basis only',assumptions:[c.description,evidence.scope],resolvedRules:{},evidence:[{key:'frozen-card-row',definedIn:versionId,evidence}]}};
  rows.push({id,versionId,time:r.event.time,targetId:d.targetId,skillId,effectId:'card:'+cardId,parentId:'v2:'+parentOrdinal,role:'damage',amount:d.amount,formula,evidence,reason:cardId===4134?'Explicit current 4134 bat bounce':'Explicit current 4490 foxfire bounce'});
  activationByDamageEvent[id]=activationId;added.add(cardId);
 }
 const latest4134Traces:{eventId:string;time:number;rank:number;slotId:string;status:'reference'|'unknown'|'excluded';reason:string;result?:unknown}[]=[];
 if(current4134){
  const c=current4134;let lastProc=-Infinity;
  for(const r of receipts){
   if(r.event.kind!=='basic-hit'||!r.current4134)continue;
   const n=byNative.get(r.parentNativeId??''),parent=byContact.get(r.parentNativeId);
   if(n?.kind!=='contact'||n.cardHitHookEligibility==='unknown'||!parent)continue;
   const o=r.current4134;
   // A prior recorded proc strictly within its documented CD contradicts a
   // new readiness receipt unless unknown reset/priority rules are resolved.
   // Do not convert this conflict to a second damage proc.
   if(r.event.time-lastProc<c.params.cd){
    latest4134Traces.push({eventId:r.event.id,time:r.event.time,rank:c.rank,slotId:c.slotId,status:'unknown',reason:'Prior recorded proc within documented cooldown; reset/order unknown'});continue;
   }
   const evaluated=evaluateLatest4134(c.params,{...o,id:4134,rank:c.rank,singleCardConfirmed:true,ordinaryModeConfirmed:true,eventConfirmed:true,basicHitConfirmed:true});
   latest4134Traces.push({eventId:r.event.id,time:r.event.time,rank:c.rank,slotId:c.slotId,status:evaluated.status,reason:evaluated.status==='reference'?'Explicit current 4134 basic hit / cooldown / roll / actual targets':evaluated.reason,...(evaluated.status==='reference'?{result:evaluated.result}:{})});
   if(evaluated.status!=='reference')continue;
   lastProc=r.event.time;
   for(const [ordinal,d] of evaluated.result.events.entries())appendExplicitBounceLeaf(4134,c,r,n.skillId,parent.observation.ordinal,o.basis,o.targetIds,d,ordinal,'latest-4134:'+r.event.id,{roll:o.roll});
  }
 }
 const latest4490Traces:{eventId:string;time:number;rank:number;slotId:string;status:'reference'|'unknown';reason:string;result?:unknown}[]=[];
 if(current4490){
  const c=current4490;
  let activeDodge:{id:string;time:number;lastOrdinal:number}|null=null;
  for(const r of receipts){
   if(r.event.kind!=='hit'||!r.current4490)continue;
   const n=byNative.get(r.parentNativeId??''),parent=byContact.get(r.parentNativeId);
   if(n?.kind!=='contact'||n.cardHitHookEligibility==='unknown'||!parent)continue;
   const o=r.current4490;
   const meta={eventId:r.event.id,time:r.event.time,rank:c.rank,slotId:c.slotId};
   // A confirmed activation has one time and monotonic ordinal, regardless of
   // native skill. If another activation overlaps its documented cooldown,
   // don't guess refresh, reset, stacking or double-count the same hit.
   if(activeDodge&&(activeDodge.id===o.dodgeActivationId&&(activeDodge.time!==o.dodgeTime||o.hitOrdinal<=activeDodge.lastOrdinal)||
    activeDodge.id!==o.dodgeActivationId&&o.dodgeTime-activeDodge.time<c.params.cd)){
    latest4490Traces.push({...meta,status:'unknown',reason:'Dodge identity/count/cooldown receipt conflict'});continue;
   }
   const evaluated=evaluateLatest4490(c.params,{...o,id:4490,rank:c.rank,singleCardConfirmed:true,ordinaryModeConfirmed:true,eventConfirmed:true,sinceDodgeSeconds:r.event.time-o.dodgeTime});
   if(evaluated.status!=='reference'){latest4490Traces.push({...meta,status:'unknown',reason:evaluated.reason});continue;}
   activeDodge={id:o.dodgeActivationId,time:o.dodgeTime,lastOrdinal:o.hitOrdinal};
   latest4490Traces.push({...meta,status:'reference',reason:'Explicit current dodge activation and follow-up hit',result:evaluated.result});
   for(const [ordinal,d] of evaluated.result.events.entries())appendExplicitBounceLeaf(4490,c,r,n.skillId,parent.observation.ordinal,o.basis,o.targetIds,d,ordinal,'latest-4490:'+o.dodgeActivationId+':'+r.event.id,{dodgeActivationId:o.dodgeActivationId,dodgeTime:o.dodgeTime,hitOrdinal:o.hitOrdinal,sinceDodgeSeconds:r.event.time-o.dodgeTime});
  }
 }
 const batch=replaySharedV3Batches(bound,input,base,receipts);
 rows.push(...batch.rows);
 Object.assign(activationByDamageEvent,batch.activationByDamageEvent);
 const effectMap=new Map(base.ledger.effects.map(e=>[e.effectId,e]));
 // No omitted effect may become silently complete even if the caller forgot
 // to include it in coverage. Existing V2 outcomes stay authoritative.
 for(const r of bound.rows)if(r.status==='unresolved-slot'||r.status==='unresolved-effect'){
  const effectId=r.catalogId===null?'card-slot:'+r.slotId:'card:'+canon(r.catalogId);
  if(!effectMap.has(effectId)&&!v2Ids.has(r.catalogId===null?-1:canon(r.catalogId)))effectMap.set(effectId,{effectId,status:'unknown',reason:'Equipped source or runtime rule unresolved; no inferred damage.'});
 }
 for(const [id,reason] of blocked)if(!v2Ids.has(id))effectMap.set('card:'+id,{effectId:'card:'+id,status:'unknown',reason});
 for(const id of [...accepted.keys(),...(currentCooldown?[4145]:[])]){
  effectMap.set('card:'+id,{effectId:'card:'+id,status:added.has(id)?'triggered':'unknown',reason:added.has(id)?'Explicit conditional damage leaf recorded; unresolved remaining opportunities below.':'No confirmed additive damage receipt (not zero)'});
  const effectId='card-feedback:'+id;effectMap.set(effectId,{effectId,status:'unknown',reason:'Native scheduler, HP, modifiers, damage scaling, card proc feedback and completeness remain unverified.'});
 }
 if(current4985){
  const effectId='card:4985',triggered=rows.some(r=>r.effectId===effectId&&r.amount!==null&&r.amount>0);
  effectMap.set(effectId,{effectId,status:triggered?'triggered':'unknown',reason:triggered?'Exact current rank conditional increment on explicit target HP receipt':'No confirmed positive current 4985 damage increment (not zero)'});
  effectMap.set('card-feedback:4985',{effectId:'card-feedback:4985',status:'unknown',reason:'Unreceipted target HP/settlement and live ordering remain unverified; model feedback only uses supplied state'});
 }else if(ambiguous4985||group4985?.length&&!group4985.some(r=>r.status==='compatible-v2'))effectMap.set('card:4985',{effectId:'card:4985',status:'unknown',reason:'Current 4985 source/aggregation not verified'});
 if(current4134){
  effectMap.set('card:4134',{effectId:'card:4134',status:added.has(4134)?'triggered':'unknown',reason:added.has(4134)?'Explicit current bat-bounce leaves':'No confirmed current bat-bounce damage; cannot infer zero'});
  effectMap.set('card-feedback:4134',{effectId:'card-feedback:4134',status:'unknown',reason:'Healing, target availability, cooldown resets and feedback require explicit settlement'});
 }
 if(current4490){
  effectMap.set('card:4490',{effectId:'card:4490',status:added.has(4490)?'triggered':'unknown',reason:added.has(4490)?'Explicit current non-set foxfire bounce leaves':'No confirmed current foxfire damage; cannot infer zero'});
  effectMap.set('card-feedback:4490',{effectId:'card-feedback:4490',status:'unknown',reason:'Dodge-dependent global damage buffs, full uptime, set interaction and damage feedback remain unverified'});
 }
 for(const e of batch.effects)effectMap.set(e.effectId,e);
 const ledger=createDamageLedger(versionId,input.duration,'target:0',rows,[...effectMap.values()]);
 return {...base,ledger,activationByDamageEvent,extension:{sourceVersion:bound.sourceVersion,accepted:[...accepted.keys(),...(currentCooldown?[4145]:[]),...(current4985?[4985]:[]),...(current4134?[4134]:[]),...(current4490?[4490]:[]),...batch.accepted],blocked:[...blocked,...batch.blocked],traces,latestCooldownTraces,current4985Hits,latest4134Traces,latest4490Traces,batchTraces:{hit:batch.hitTraces,hitExtra:batch.hitExtraTraces,timed:batch.timedTraces,timedExtra:batch.extraTimedTraces},confirmedComplete:false as const},all:aggregateDamage(ledger,'skill-effect','all'),main:aggregateDamage(ledger,'skill-effect','main')};
}
