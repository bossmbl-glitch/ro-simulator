import {createDamageLedger,type DamageLedger,type DamageEvent,type EffectOutcome} from './damage-event-ledger.ts';
import type {FormulaResult} from './formula-engine.ts';
import type {Evidence} from './version-core.ts';
import {resolveThiefAmbush02831,THIEF_AMBUSH_02831,type ThiefAmbush02831Input} from './hans-private-v02831-ambush-reference.ts';
import {addTalentBleed,emptyBleed,settleTalentBleedTick,type BleedState,type TalentSelection,type Hit} from './historical-talent-event-reference.ts';
import {selectedTalentEventFacts} from './selected-talent-event-reference.ts';
import type {TalentCatalog} from './talents.ts';
import {latestRoleSetMembership,latestGroupSetEvents} from './latest-role-set-membership.ts';
import type {SetEventInput} from './jerry-set-event-model.ts';

/** The shared native/V2 stream is pre-card historical midpoint, not a complete
 * damageEnemy receipt. This adapter never upgrades its amount to such a receipt.
 * The exact old model leaves below require an explicitly isolated historical
 * replay ledger, and must never be added to a mixed/current runtime subtotal. */
export const HISTORICAL_TALENT_LEDGER_VERSION='0.28.31:explicit-talent-replay';
const source=THIEF_AMBUSH_02831;
const refEvidence:Evidence={sourceVersion:'0.28.31',reference:source.mainSha,confidence:'estimated',scope:'Explicit historical replay only; not current JERRY/HANS server parity.'};
const token=(x:unknown):x is string=>typeof x==='string'&&!!x.trim();
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function formula(versionId:string,key:string,amount:number,expression:string,substituted:string,inputs:Record<string,unknown>):FormulaResult {
 return {status:'known',versionId,formulaKey:key,value:amount,unit:'damage',confidence:'estimated',reason:null,trace:{
 domain:'damage',expression,substituted,inputs,inputUnits:{amount:'damage'},rounding:'Nearest integer, minimum one',assumptions:['Explicit historical model only, not observed current server damage.'],resolvedRules:{},evidence:[{key,definedIn:versionId,evidence:refEvidence}]}};
}
type ReplayResult={status:'reference'|'unknown'|'excluded';reason:string;events:readonly DamageEvent[];activationByDamageEvent:Readonly<Record<string,string>>;effect:EffectOutcome};
function outcome(effectId:string,status:ReplayResult['status'],reason:string,events:DamageEvent[]=[],activationByDamageEvent:Record<string,string>={}):ReplayResult {
 return {status,reason,events,activationByDamageEvent,effect:{effectId,status:status==='excluded'?'not-triggered':status==='unknown'?'unknown':events.some(e=>e.amount===null)?'unknown':events.length?'triggered':'not-triggered',reason}};
}
/** Exact, isolated historical Ambush leaf; no 4678 alias and no recursion.
 * The explicit parent event must be the same complete historical hit in the
 * ledger. The existing validated resolver supplies target and second-pass factors. */
export function historicalAmbushLedgerLeaves(ledger:DamageLedger,input:ThiefAmbush02831Input,activationId:string):ReplayResult {
 const sourceId=source.sourceId;
 if(ledger.versionId!==HISTORICAL_TALENT_LEDGER_VERSION||!token(activationId))return outcome(sourceId,'unknown','共享模型不是同版完整父擊重播');
 const p=input.parent;
 const parent=ledger.events.find(e=>e.id===p?.eventId);
 if(!parent||parent.role!=='damage'||parent.amount!==p.resolvedDamage||parent.skillId!==p.skillId||parent.targetId!==p.targetId||parent.time!==p.time||parent.effectId===sourceId)return outcome(sourceId,'unknown','完整父擊或來源不符');
 const r=resolveThiefAmbush02831(input);
 if(r.status!=='reference')return outcome(sourceId,r.status,r.reason);
 const rows:DamageEvent[]=r.events.map(e=>{
  const t=input.targets.find(t=>t.targetId===e.targetId);
  const s=t?.settlement;
  const factors=s?[s.baseDamageMultiplier,s.jobSkillMultiplier,s.randomFactor,...s.targetFactors,s.criticalOrNoncriticalFactor,s.stillFactor,...s.orderedDamageHooks]:[];
  const f=e.finalDamage===null?null:formula(ledger.versionId,'talent:thief.2.ambush:second-settlement',e.finalDamage,'max(1, round(parent × 0.3 × product(child factors)))',`max(1, round(${p.resolvedDamage} × 0.3 × ${factors.join(' × ')}))`,{parentId:parent.id,parentAmount:p.resolvedDamage,critical:p.critical,distanceMeters:t?.distanceMeters??null,childCritical:e.childCritical,factors});
  return {id:e.id,versionId:ledger.versionId,time:e.time,targetId:e.targetId,skillId:e.skillId,effectId:sourceId,parentId:parent.id,role:'damage',amount:e.finalDamage,formula:f,evidence:refEvidence,reason:e.reason};
 });
 return outcome(sourceId,'reference',r.reason,rows,Object.fromEntries(rows.map(e=>[e.id,activationId])));
}

/** Shared historical bleed pool; contributors are not split into duplicate
 * damage rows. Tick amounts are raw formula candidates; absent final receipt
 * stays null. Caller provides explicit time/order/absence of non-talent bleeds. */
export type HistoricalBleedInput=Readonly<{
 events:readonly ({kind:'parent';selection:TalentSelection;hit:Hit;activationId:string;dotBonusPercent:number;otherBleedConfirmedAbsent:true;sourcePart:string}|
 {kind:'tick';targetId:string;time:number;tickConfirmed:true;targetAlive:true;petrifiedMultiplier:number;settlement?:{targetId:string;eventTime:number;loggedRawDamage:number;hpBefore?:number}})[];
}>;
export function historicalBleedLedgerLeaves(ledger:DamageLedger,input:HistoricalBleedInput){
 const unknown=(reason:string)=>({status:'unknown' as const,reason,events:[] as DamageEvent[],activationByDamageEvent:{},effects:[] as EffectOutcome[]});
 if(ledger.versionId!==HISTORICAL_TALENT_LEDGER_VERSION||!Array.isArray(input.events))return unknown('非同版完整父擊重播');
 const states=new Map<string,BleedState>(),parents=new Map<string,{sourceId:string;activationId:string}>();
 const rows:DamageEvent[]=[],activationByDamageEvent:Record<string,string>={},seenTicks=new Set<string>();
 let previous=-Infinity;
 for(const event of input.events){
  const time=event.kind==='parent'?event.hit.time:event.time;
  if(!finite(time)||time<previous||time>ledger.duration)return unknown('事件次序不符');
  previous=time;
  if(event.kind==='parent'){
   const h=event.hit,p=ledger.events.find(p=>p.id===h.id);
   if(!p||p.role!=='damage'||p.amount!==h.loggedRawDamage||p.targetId!==h.target.id||p.skillId!==h.src||p.time!==h.time||parents.has(h.id)||!token(event.activationId)||p.effectId?.startsWith('talent:'))return unknown('出血父擊未完整核對或重複');
   const r=addTalentBleed(event.selection,h,states.get(h.target.id)??emptyBleed(h.target.id),{dotBonusPercent:event.dotBonusPercent,otherBleedConfirmedAbsent:event.otherBleedConfirmedAbsent,observedSourcePart:event.sourcePart});
   if(r.status==='unknown')return unknown(r.reason);
   states.set(h.target.id,r.state);parents.set(h.id,{sourceId:'talent:'+event.selection.nodeId,activationId:event.activationId});
  }else{
   const key=JSON.stringify([event.targetId,time]);
   if(seenTicks.has(key))return unknown('出血 tick 重複');
   seenTicks.add(key);
   const state=states.get(event.targetId);
   if(!state)return unknown('找不到出血父擊');
   const r=settleTalentBleedTick(state,event);
   if(r.status==='unknown')return unknown(r.reason);
   const e=r.events[0],meta=parents.get(e.parentId);
   if(!meta)return unknown('出血來源未確認');
   // Only the old raw proc amount is calculable. An explicit receipt agreeing
   // with that amount allows model settlement; never invent a receipt.
   const amount=e.finalRaw===e.rawInput?e.rawInput:null;
   const f=amount===null?null:formula(ledger.versionId,'talent:shared-bleed-tick',amount,'max(1, round(sum(active DPS) × 0.5 × petrifiedMultiplier))',`max(1, round((${r.contributors.map(c=>c.dps).join(' + ')}) × 0.5 × ${event.petrifiedMultiplier}))`,{contributors:r.contributors,petrifiedMultiplier:event.petrifiedMultiplier,rawInput:e.rawInput});
   const id='talent:bleed:'+key;
   rows.push({id,versionId:ledger.versionId,time,targetId:e.targetId,skillId:e.src,effectId:meta.sourceId,parentId:e.parentId,role:'damage',amount,formula:f,evidence:refEvidence,reason:amount===null?'出血 tick 最終結算未核對':r.reason});
   activationByDamageEvent[id]=meta.activationId;
  }
 }
 // A tick may pool multiple selected talent sources under the latest source;
 // never assign the same amount to each contributor.
 const effects:EffectOutcome[]=[...new Set([...parents.values()].map(p=>p.sourceId))].map(effectId=>({effectId,status:'unknown',reason:'僅顯式出血 tick；未證明整場時序完整'}));
 return {status:'reference' as const,reason:'同版顯式出血事件參考，非完整戰報',events:rows,activationByDamageEvent,effects};
}

/** Only selected talents and current exact set membership produce expected
 * coverage. No historical set tier inference from raw base IDs. Unknown
 * membership blocks coverage even if some groups seem active. */
export function talentSetExpectedCoverage(catalog:TalentCatalog|null,job:string,packed:string,skills:readonly string[],membership:ReturnType<typeof latestRoleSetMembership>){
 const pairs=skills.flatMap(skill=>selectedTalentEventFacts(catalog,job,packed,skill).map(f=>({skillId:skill,effectId:'talent:'+f.nodeId,rank:f.rank,label:f.label,trigger:f.trigger,reference:f.event,status:'unknown' as const})));
 const setGroups=membership.status==='unknown'?[]:membership.groups.flatMap(g=>g.activeTiers.map(tier=>({
  effectId:'set:'+g.id+':'+tier,setId:g.id,tier,memberKeys:g.selected.map(c=>c.key),label:g.name,reference:g.text,status:'unknown' as const
 })));
 const effects:EffectOutcome[]=Array.from(new Set([...pairs.map(p=>p.effectId),...setGroups.map(g=>g.effectId)])).map(effectId=>({effectId,status:'unknown',reason:'選用來源已確認；同版全戰鬥事件尚未完成'}));
 if(membership.status!=='known')effects.push({effectId:'set:membership-unresolved',status:'unknown',reason:'目前圖鑑套裝成員未完整確認'});
 return {pairs,setGroups,effects};
}

/** Merge exact historical replay leaves for reconciliation tooling only.
 * Reject cross-version and duplicate leaves via the canonical ledger validator. */
export function appendHistoricalTalentLeaves(ledger:DamageLedger,events:readonly DamageEvent[],effects:readonly EffectOutcome[]){
 if(ledger.versionId!==HISTORICAL_TALENT_LEDGER_VERSION||events.some(e=>!e.effectId?.startsWith('talent:')))throw Error('Historical talent replay required');
 const ids=new Set(effects.map(e=>e.effectId));
 const merged=[...ledger.effects.filter(e=>!ids.has(e.effectId)),...effects.map(e=>events.some(r=>r.effectId===e.effectId&&r.amount!==null&&r.amount>0)?{...e,status:'triggered' as const}:e)];
 // Even a previously validated leaf stream is intentionally only a reference.
 if(!merged.some(e=>e.effectId==='talent:historical-scope'))merged.push({effectId:'talent:historical-scope',status:'unknown',reason:'歷史顯式條件參考，不代表完整現行角色傷害'});
 return createDamageLedger(ledger.versionId,ledger.duration,ledger.mainTargetId,[...ledger.events,...events],merged);
}

/** Current frozen catalogue event adapter. Exact membership is derived from
 * role slots; the caller cannot pass a historical member count. Explicit
 * documented coefficients are traceable but no settled current damage is
 * manufactured, nor do these events enter the native/card subtotal. */
export function currentSetEventReference(
 snapshot:Parameters<typeof latestGroupSetEvents>[0],
 bundle:Parameters<typeof latestGroupSetEvents>[1],
 table:Parameters<typeof latestGroupSetEvents>[2],
 slots:Parameters<typeof latestGroupSetEvents>[3],
 scene:Parameters<typeof latestGroupSetEvents>[4],
 event:SetEventInput,
 context:Readonly<{activationId:string;skillId:string;parentEventId:string|null}>
){
 const unknown=(reason:string)=>({status:'unknown' as const,reason,rows:[],operations:[]});
 if(!token(context.activationId)||!token(context.skillId)||context.parentEventId!==null&&!token(context.parentEventId))return unknown('套裝事件身份未核對');
 const membership=latestRoleSetMembership(snapshot,bundle,table,slots);
 if(membership.status!=='known')return unknown('目前圖鑑精確成員未完整確認');
 const group=membership.groups.find(g=>g.id===event.setId);
 if(!group||!group.activeTiers.length)return {status:'excluded' as const,reason:'目前精確套裝未激活',rows:[],operations:[]};
 const r=latestGroupSetEvents(snapshot,bundle,table,slots,scene,event);
 if(r.status!=='reference')return unknown(r.reason);
 const rows=r.events.flatMap(e=>{
  const o=e.operation;
  if(e.status!=='active'||o?.kind!=='damage-event'||e.tier===null||!group.activeTiers.includes(e.tier))return [];
  const effectId='set:'+e.setId+':'+e.tier;
  return o.targetIds.map(targetId=>({
   id:JSON.stringify([effectId,o.mechanism,context.activationId,event.time,targetId]),
   effectId,mechanism:o.mechanism,time:event.time,targetId,skillId:context.skillId,parentEventId:context.parentEventId,activationId:context.activationId,
   memberKeys:group.selected.map(c=>c.key),amount:null,nominalReference:o.damagePerTarget,
   trace:{expression:'explicit basis × documented multiplier',substituted:o.basis+' × '+o.multiplier,basis:o.basis,multiplier:o.multiplier,
    sourceVersion:snapshot.version,condition:e.reason},
   reason:'套裝條件倍率參考；完整事件時序及當前遊戲最終傷害未核對'
  }));
 });
 return {status:'reference' as const,reason:'精確套裝圖鑑與顯式事件係數參考，不是現行傷害戰報',rows,operations:r.events};
}
