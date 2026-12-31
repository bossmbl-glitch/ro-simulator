import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {frozenNewCardOperation,type FrozenNewCardSource} from './frozen-new-card-coverage.ts';
import type {ReleaseEffectMode} from './game-release-effect-rules.ts';
import {isJerryReferenceCheckpoint,JERRY_REFERENCE_CHECKPOINT} from './jerry-reference-checkpoint.ts';
import type {EffectOutcome} from './damage-event-ledger.ts';
type Id=4699|4700|4705|4706|4707;
const ids=[4699,4700,4705,4706,4707] as const;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const token=(x:unknown):x is string=>typeof x==='string'&&!!x.trim();
const close=(a:number,b:number)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
type HpReceipt=Readonly<{before:number;after:number;confirmed:true}>;
type Common=Readonly<{id:string;time:number;confirmed:true;basis:'observed-game'|'explicit-model-receipt'}>;
export type AnomalyReceipt=Common&(
 | {kind:'cast';skillId:string;cooldownBefore:number;baseCooldownSeconds:number;hpCost?:HpReceipt}
 | {kind:'hurt';hp:HpReceipt}
 | {kind:'heal';hp:HpReceipt}
 | {kind:'hit';skillId:string;origin:'native'|'extra-basic'|'derived-unknown';attack:'basic'|'skill';critical:boolean;skillCooldownRemaining?:number;resetRoll?:number;extraRoll?:number}
);
export type AnomalyActorInitial=Readonly<{time:number;hp:number;maxHp:number;hpBonusPercent:number;freshEncounter:boolean;mode:ReleaseEffectMode}>;
type Loss=Readonly<{id:string;time:number;hp:number;origin:'hurt'|'blood-pact'}>;
export type AnomalyActorState=Readonly<{time:number;hp:number;maxHp:number;hpBonusPercent:number;historyCompleteFrom:number;losses:readonly Loss[];seen:readonly string[];mode:ReleaseEffectMode;cooldownObservations:Readonly<Record<string,{time:number;remaining:number}>>}>;
export type AnomalyActorOperation=Readonly<{effectId:string;receiptId:string;time:number;kind:'damage-modifier'|'cooldown-modifier'|'hp-cost'|'cooldown-reset'|'extra-basic-count';skillId?:string;value:number|null;unit:'%'|'×'|'HP'|'秒'|'次';status:'reference'|'observed'|'excluded'|'unknown';trace:Readonly<Record<string,unknown>>;reason:string}>;
type State=AnomalyActorState;
type Op=AnomalyActorOperation;
type BoundRow=Readonly<{label:string;value:number;unit:string}>;
type BoundOperation=Readonly<{status:'reference'|'unknown';rows:readonly BoundRow[];reason:string}>;
const rowValue=(r:BoundOperation,label:string,unit:string)=>r.status==='reference'?r.rows.find(x=>x.label===label&&x.unit===unit)?.value??null:null;
const roll=(n:unknown):n is number=>finite(n)&&n<1;
const percent=(v:number)=>v*100;
/** Serializable, source-bound DTO. Prepared in the role/encounter input
 * thread from the exact frozen registry. Only this small payload is sent to
 * the worker; all constant values come from the existing source calculator. */
export type BoundAnomalyRule=Readonly<{
 catalogId:Id;effectId:string;equipped:FrozenNewCardSource['equipped'];aggregation:FrozenNewCardSource['aggregation'];
 reference:BoundOperation;
}>;
export type BoundAnomalyRules=Readonly<{
 schemaVersion:1;sourceVersion:string;mechanicsSha:string;terminologyCommit:string;
 mode:ReleaseEffectMode;hpBonusPercent:number;rules:readonly BoundAnomalyRule[];
}>;
export function prepareFrozenAnomalyActorRules(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,groups:readonly FrozenNewCardSource[],context:Pick<AnomalyActorInitial,'mode'|'hpBonusPercent'>):BoundAnomalyRules|null{
 if(!isJerryReferenceCheckpoint(snapshot)||!finite(context.hpBonusPercent)||!['ordinary','world-boss','pvp'].includes(context.mode))return null;
 const seen=new Set<number>(),rules:BoundAnomalyRule[]=[];
 for(const group of groups){
  if(!ids.includes(group.catalogId as Id))continue;
  const id=group.catalogId as Id;
  if(seen.has(id)||group.effectId!=='card:'+id)return null;
  seen.add(id);
  // 4705's source formula is linear in a complete, integer loss-percent
  // operand. Evaluate the documented helper at exactly 1% on the upstream
  // source, saving its exact per-1%-loss coefficient. No coefficient table.
  const reference=frozenNewCardOperation(snapshot,bundle,group,{mode:context.mode,hpBonusPercent:context.hpBonusPercent,...(id===4705?{hpLossLastFiveSecondsPercent:1}:{})});
  rules.push({catalogId:id,effectId:group.effectId,equipped:structuredClone(group.equipped),aggregation:group.aggregation,reference:{status:reference.status,rows:reference.rows,reason:reference.reason}});
 }
 return {schemaVersion:1,sourceVersion:JERRY_REFERENCE_CHECKPOINT.version,mechanicsSha:JERRY_REFERENCE_CHECKPOINT.mechanicsSha,terminologyCommit:JERRY_REFERENCE_CHECKPOINT.terminologyCommit,mode:context.mode,hpBonusPercent:context.hpBonusPercent,rules};
}
const expectedRows:Readonly<Record<Id,readonly [string,string][]>>={
 4699:[['每次暴擊的冷卻重置機率','%']],
 4700:[['所有傷害額外加成','%']],
 4705:[['最近 5 秒 HP 損失所給傷害加成','%']],
 4706:[['所有技能冷卻倍率','×'],['每次施放的目前 HP 成本','%']],
 4707:[['每次普攻保底額外命中','次'],['再多一次命中的機率','%']]
};
/** Structural checks of the trusted upstream DTO, not a second catalog
 * lookup. The worker cannot grant source-binding authority to arbitrary
 * user-entered parameters; only the preparer above is the binding authority. */
function validBoundRules(dto:BoundAnomalyRules):boolean {
 if(!dto||dto.schemaVersion!==1||dto.sourceVersion!==JERRY_REFERENCE_CHECKPOINT.version||dto.mechanicsSha!==JERRY_REFERENCE_CHECKPOINT.mechanicsSha||
  dto.terminologyCommit!==JERRY_REFERENCE_CHECKPOINT.terminologyCommit||!finite(dto.hpBonusPercent)||!['ordinary','world-boss','pvp'].includes(dto.mode)||
  !Array.isArray(dto.rules)||dto.rules.length>ids.length)return false;
 const seen=new Set<number>(),slots=new Set<string>();
 for(const rule of dto.rules as readonly BoundAnomalyRule[]){
  if(!rule||!ids.includes(rule.catalogId)||seen.has(rule.catalogId)||rule.effectId!=='card:'+rule.catalogId||!['homogeneous','mixed-rank'].includes(rule.aggregation)||!Array.isArray(rule.equipped)||!rule.equipped.length)return false;
  seen.add(rule.catalogId);
  for(const card of rule.equipped){
   if(!card||card.catalogId!==rule.catalogId||!Number.isInteger(card.rank)||card.rank<1||card.rank>22||!token(card.slotId)||slots.has(card.slotId)||!token(card.cardKey)||!token(card.description)||
    !card.params||Object.values(card.params).some(v=>!finite(v)))return false;
   slots.add(card.slotId);
  }
  const ref=rule.reference;
  if(!ref||!token(ref.reason)||!Array.isArray(ref.rows)||!['reference','unknown'].includes(ref.status)||(ref.rows as readonly BoundRow[]).some(row=>!row||!token(row.label)||!token(row.unit)||!finite(row.value)))return false;
  if(ref.status==='reference'){
   if(rule.aggregation!=='homogeneous'||(rule.equipped as BoundAnomalyRule['equipped']).some(e=>e.rank!==rule.equipped[0].rank)||ref.rows.length!==expectedRows[rule.catalogId].length||
    expectedRows[rule.catalogId].some(([label,unit])=>(ref.rows as readonly BoundRow[]).filter(row=>row.label===label&&row.unit===unit).length!==1))return false;
   if(rule.catalogId===4699&&ref.rows[0].value>100||rule.catalogId===4706&&(rowValue(ref,'所有技能冷卻倍率','×')!>1||rowValue(ref,'每次施放的目前 HP 成本','%')!>100)||
    rule.catalogId===4707&&(!Number.isSafeInteger(rowValue(ref,'每次普攻保底額外命中','次'))||rowValue(ref,'再多一次命中的機率','%')!>100))return false;
  }else if(ref.rows.length)return false;
 }
 return true;
}
/** Worker-side actor: accepts only the prepared serializable rules and
 * explicit initial/step receipts. No frozen bundle or role re-decoding. */
export function createFrozenAnomalyActorFromBoundRules(dto:BoundAnomalyRules,initial:AnomalyActorInitial){
 if(!validBoundRules(dto)||dto.mode!==initial.mode||dto.hpBonusPercent!==initial.hpBonusPercent||
  !finite(initial.time)||!finite(initial.maxHp)||initial.maxHp<=0||!finite(initial.hp)||initial.hp>initial.maxHp||
  !finite(initial.hpBonusPercent)||typeof initial.freshEncounter!=='boolean')return null;
 const selected=new Map(dto.rules.map(rule=>[rule.catalogId,rule]));
 const coverage:EffectOutcome[]=dto.rules.map(rule=>({effectId:rule.effectId,status:'unknown',reason:rule.reference.status==='unknown'?rule.reference.reason:'顯式事件操作參考；完整共同傷害與施放結算未核對'}));
 const initialState:State={time:initial.time,hp:initial.hp,maxHp:initial.maxHp,hpBonusPercent:initial.hpBonusPercent,historyCompleteFrom:initial.freshEncounter?initial.time-5:initial.time,losses:[],seen:[],mode:initial.mode,cooldownObservations:{}};
 function step(state:State,event:AnomalyReceipt){
  const invalid=(reason:string)=>({status:'blocked' as const,reason,state,operations:[] as Op[],coverage});
  if(!event||event.confirmed!==true||!['observed-game','explicit-model-receipt'].includes(event.basis)||!token(event.id)||state.seen.includes(event.id)||!finite(event.time)||event.time<state.time||
   state.maxHp!==initial.maxHp||state.hpBonusPercent!==initial.hpBonusPercent||state.mode!==initial.mode||!finite(state.hp)||state.hp>state.maxHp)return invalid('事件順序、身份或角色狀態不符');
  const ops:Op[]=[];
  const emit=(id:Id,kind:Op['kind'],value:Op['value'],unit:Op['unit'],status:Op['status'],reason:string,trace:Record<string,unknown>,skillId?:string)=>{ops.push({effectId:'card:'+id,receiptId:event.id,time:event.time,kind,value,unit,status,trace,reason,...(skillId?{skillId}:{})});};
  const result=(id:Id)=>selected.get(id)?.reference;
  let hp=state.hp,losses=state.losses.filter(l=>event.time-l.time<=5),cooldownObservations={...state.cooldownObservations};
  const receipt=(h:HpReceipt|undefined,direction:'loss'|'gain',origin:Loss['origin'])=>{
   if(!h||h.confirmed!==true||!finite(h.before)||!finite(h.after)||!close(h.before,hp)||h.after>state.maxHp||direction==='loss'&&h.after>h.before||direction==='gain'&&h.after<h.before)return false;
   const amount=h.before-h.after;
   hp=h.after;
   if(direction==='loss'&&amount>0)losses=[...losses,{id:event.id,time:event.time,hp:amount,origin}];
   return true;
  };
  if(event.kind==='hurt'){if(!receipt(event.hp,'loss','hurt'))return invalid('受擊實際 HP 變化未核對');}
  else if(event.kind==='heal'){if(!receipt(event.hp,'gain','hurt'))return invalid('治療實際 HP 變化未核對');}
  else if(event.kind==='cast'){
   if(!token(event.skillId)||!finite(event.cooldownBefore)||!finite(event.baseCooldownSeconds))return invalid('施放／技能冷卻未核對');
   if(selected.has(4706)){
    const r=result(4706)!,mult=rowValue(r,'所有技能冷卻倍率','×'),cost=rowValue(r,'每次施放的目前 HP 成本','%');
    emit(4706,'cooldown-modifier',mult,'×',mult===null?'unknown':'reference','血祭自身冷卻倍率；其他冷卻乘區與排程順序未核對',{baseCooldownSeconds:event.baseCooldownSeconds,isolatedCooldownSeconds:mult===null?null:event.baseCooldownSeconds*mult},event.skillId);
    // Do not silently assume a rounded HP cost. At very low HP the source
    // only promises nonlethal, not exact minimum HP rounding. Actual loss
    // is supplied by an attributed cast receipt, not synthesized.
    if(!event.hpCost||event.hpCost.after<=0||!receipt(event.hpCost,'loss','blood-pact'))return invalid('血祭施放需明示非致死實際自扣 HP receipt');
    const nominal=cost===null?null:event.hpCost.before*cost/100,actual=event.hpCost.before-event.hpCost.after;
    emit(4706,'hp-cost',actual,'HP',event.basis==='observed-game'?'observed':'reference','顯式血祭自扣 HP receipt，保留名義值與不致死限制；不代替其他 HP 事件',{nominalHpCost:nominal,actualHpLoss:actual,before:event.hpCost.before,after:event.hpCost.after,costPercent:cost,nominalMatches:nominal===null?null:close(actual,nominal),basis:event.basis},event.skillId);
   }else if(event.hpCost)return invalid('沒有血祭來源，不接受血祭自扣 HP receipt');
   // Record observed cooldown only; no invented post-cast scheduling.
   cooldownObservations[event.skillId]={time:event.time,remaining:event.cooldownBefore};
  }else if(event.kind==='hit'){
   if(!token(event.skillId)||typeof event.critical!=='boolean'||!['native','extra-basic','derived-unknown'].includes(event.origin)||!['basic','skill'].includes(event.attack))return invalid('命中來源未核對');
   if(selected.has(4699)){
    const value=rowValue(result(4699)!,'每次暴擊的冷卻重置機率','%');
    if(!event.critical||value===0)emit(4699,'cooldown-reset',0,'次','excluded','非暴擊或此模式不生效',{critical:event.critical,chancePercent:value},event.skillId);
    else if(event.origin!=='native'||value===null||!finite(event.skillCooldownRemaining)||value<100&&!roll(event.resetRoll))emit(4699,'cooldown-reset',null,'次','unknown','衍生命中、現有技能冷卻或明示機率抽樣未核對',{critical:event.critical,chancePercent:value},event.skillId);
    else {
     const reset=value>=100||event.resetRoll!<value/100;
     cooldownObservations[event.skillId]={time:event.time,remaining:reset?0:event.skillCooldownRemaining};
     emit(4699,'cooldown-reset',reset?1:0,'次','reference','只重置這次命中所屬技能，未生成額外施放',{chancePercent:value,roll:event.resetRoll??null,before:event.skillCooldownRemaining,after:reset?0:event.skillCooldownRemaining},event.skillId);
    }
   }
   if(selected.has(4707)){
    const r=result(4707)!,base=rowValue(r,'每次普攻保底額外命中','次'),prob=rowValue(r,'再多一次命中的機率','%');
    if(event.attack!=='basic'||event.origin==='extra-basic')emit(4707,'extra-basic-count',0,'次','excluded','非普攻，或連打自身禁止再連打',{origin:event.origin,attack:event.attack},event.skillId);
    else if(event.origin!=='native'||base===null||prob===null||prob>0&&!roll(event.extraRoll))emit(4707,'extra-basic-count',null,'次','unknown','來源或殘餘機率抽樣未核對',{base,probabilityPercent:prob},event.skillId);
    else emit(4707,'extra-basic-count',base+(prob>0&&event.extraRoll!<prob/100?1:0),'次','reference','只產生額外普攻次數操作；不建立假命中時刻或第二擊傷害',{guaranteed:base,residualProbabilityPercent:prob,roll:event.extraRoll??null,sourceDamageRatio:1,noSelfRecursion:true},event.skillId);
   }
  }else return invalid('不支援事件');
  // Static and recent HP-loss modifiers are operations only. Neither one
  // specifies the full global damage settlement / multiplication order.
  if(selected.has(4700)){
   const value=rowValue(result(4700)!,'所有傷害額外加成','%');
   emit(4700,'damage-modifier',value,'%',value===null?'unknown':'reference','鐵血獨立增傷；不直接乘入 V2 原擊',{hpBonusPercent:state.hpBonusPercent,rank:selected.get(4700)!.equipped[0]?.rank??null,copies:selected.get(4700)!.equipped.length});
  }
  if(selected.has(4705)){
   const atBoundary=losses.some(l=>close(event.time-l.time,5)),historyComplete=event.time-state.historyCompleteFrom>=5;
   const recent=losses.filter(l=>event.time-l.time<5);
   const lossPercent=percent(recent.reduce((sum,l)=>sum+l.hp,0)/state.maxHp);
   // The exact helper deliberately rejects sub-1% fractions and an unknown
   // left boundary. Do not round or fabricate a completed 5-second history.
   const operand=Math.abs(lossPercent-Math.round(lossPercent))<1e-10?Math.round(lossPercent):lossPercent;
   const perOnePercent=rowValue(selected.get(4705)!.reference,'最近 5 秒 HP 損失所給傷害加成','%');
   const value=historyComplete&&!atBoundary&&Number.isInteger(operand)&&perOnePercent!==null?operand*perOnePercent:null;
   emit(4705,'damage-modifier',value,'%',value===null?'unknown':'reference',value===null?'5秒歷史、窗口邊界、整百分比或階級條件未核對':'血流獨立增傷；不合成全部乘區',{windowSeconds:5,maxHp:state.maxHp,lossPercent,losses:recent,historyComplete,atBoundary,perOnePercent});
  }
  const next:State={...state,time:event.time,hp,losses,cooldownObservations,seen:[...state.seen,event.id]};
  return {status:'stepped' as const,state:next,operations:ops,coverage,completeCombat:false as const};
 }
 return {initialState,step,coverage};
}

/** Compatibility wrapper: upstream binds the DTO then uses the same worker path. */
export function createFrozenAnomalyActor(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,groups:readonly FrozenNewCardSource[],initial:AnomalyActorInitial){
 const dto=prepareFrozenAnomalyActorRules(snapshot,bundle,groups,initial);
 return dto?createFrozenAnomalyActorFromBoundRules(dto,initial):null;
}

/** Worker-friendly batch of explicit receipts, not a generated schedule. */
export function replayFrozenAnomalyActor(dto:BoundAnomalyRules,initial:AnomalyActorInitial,receipts:readonly AnomalyReceipt[]){
 const actor=createFrozenAnomalyActorFromBoundRules(dto,initial);if(!actor||!Array.isArray(receipts))return null;
 let state=actor.initialState;const operations:Op[]=[];
 for(const receipt of receipts){const r=actor.step(state,receipt);if(r.status==='blocked')return {status:'blocked' as const,state,operations,coverage:actor.coverage,blockedReceiptId:receipt?.id??null,reason:r.reason,completeCombat:false as const};state=r.state;operations.push(...r.operations);}
 return {status:'reference' as const,state,operations,coverage:actor.coverage,completeCombat:false as const};
}
