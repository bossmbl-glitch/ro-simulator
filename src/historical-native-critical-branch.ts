import type {NativePreCardOperand,SharedNativeV2Event} from './dummy-v2-engine.ts';
import {HISTORICAL_NATIVE_ROLE_SOURCE as source} from './historical-native-source.ts';
/** Exact arithmetic already recorded in two independently extracted historical
 * narrow damageEnemy settlement models (0.28.31 cutter/ambush and bounce/zone).
 * Their child payload excludes native skill-local critical modifiers. This
 * adapter therefore requires explicitly resolved *native* per-contact flags
 * and effective operands; it cannot infer them from skill registry tags,
 * role panel critMult, or a newer calculator. */
export type HistoricalNativeCriticalContext=Readonly<{
 version:'0.28.31';mainSha:string;soulSha:string;skillId:string;job:string;
 basis:'explicit-historical-native-branch';handler:'damageEnemy';nativeSkillFlagsConfirmed:true;
 /** Includes applicable skill-specific chance and buff at this contact, as a
  * fraction (4.95 = 495%), not display percent. */
 canCrit:boolean;effectiveCritChanceFraction:number;
 /** Includes applicable native skill crit damage, but EXCLUDES both critical
  * overflow and other overflow; never substitute overflow-inclusive panel. */
 effectiveCritMultiplier:number;criticalMultiplierBasis:'without-overflow';trueSight:number;
 critRoll:number;damageRoll:number;
 overflow:Readonly<
  {kind:'resolved-same-source-native-other-overflow';value:number;confirmed:true}|
  {kind:'ordinary-cutter-double-overflow';ordinaryFlagsConfirmed:true;enabled:boolean;doubleChanceFraction:number;doubleWeight:number;capPercent:number}
 >;
 /** This is a deliberately isolated pre-card native damage hit. All
  * remaining status/target/hook factors must already match the baseline. */
 remainingHooksNeutralConfirmed:true;
 evidenceReference:string;
}>;
export type HistoricalNativeBranchTrace=Readonly<{
 context:HistoricalNativeCriticalContext;critical:boolean;critOverflow:number;otherOverflow:number;criticalOrNoncriticalFactor:number;randomFactor:number;
 noExtraCastInferred:true;
}>;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const roll=(n:unknown):n is number=>finite(n)&&n<1;
const token=(s:unknown):s is string=>typeof s==='string'&&!!s.trim();
/** No roll generation, no skill eligibility inference, no doublecast event. */
export function historicalNativeCriticalBranch(i:HistoricalNativeCriticalContext):HistoricalNativeBranchTrace|null{
 if(!i||i.version!==source.version||i.mainSha!==source.mainSha||i.soulSha!==source.soulSha||i.basis!=='explicit-historical-native-branch'||i.handler!=='damageEnemy'||
  i.nativeSkillFlagsConfirmed!==true||i.remainingHooksNeutralConfirmed!==true||!token(i.skillId)||!token(i.job)||!token(i.evidenceReference)||
  typeof i.canCrit!=='boolean'||!finite(i.effectiveCritChanceFraction)||!finite(i.effectiveCritMultiplier)||i.criticalMultiplierBasis!=='without-overflow'||!finite(i.trueSight)||!roll(i.critRoll)||!roll(i.damageRoll)||!i.overflow)return null;
 let otherOverflow:number;
 const o=i.overflow;
 if(o.kind==='resolved-same-source-native-other-overflow'){
  if(o.confirmed!==true||!finite(o.value))return null;
  otherOverflow=o.value;
 }else if(o.kind==='ordinary-cutter-double-overflow'){
  if(i.job!=='guillotine_cross'||i.skillId!=='rolling_cutter'||o.ordinaryFlagsConfirmed!==true||typeof o.enabled!=='boolean'||!finite(o.doubleChanceFraction)||!finite(o.doubleWeight)||o.doubleWeight>10||!finite(o.capPercent))return null;
  otherOverflow=o.enabled?5*o.doubleWeight*Math.max(0,o.doubleChanceFraction-1):0;
  if(o.enabled&&o.capPercent>0)otherOverflow=Math.min(otherOverflow,5*o.capPercent/100);
 }else return null;
 const critical=i.canCrit&&i.critRoll<i.effectiveCritChanceFraction;
 const critOverflow=i.canCrit?5*Math.max(0,i.effectiveCritChanceFraction-1):0;
 const criticalOrNoncriticalFactor=critical?i.effectiveCritMultiplier+i.trueSight+critOverflow+otherOverflow:1+otherOverflow;
 const randomFactor=.9+i.damageRoll*.2;
 if(!finite(critOverflow)||!finite(otherOverflow)||!finite(criticalOrNoncriticalFactor)||criticalOrNoncriticalFactor<=0)return null;
 return {context:i,critical,critOverflow,otherOverflow,criticalOrNoncriticalFactor,randomFactor,noExtraCastInferred:true};
}
const near=(a:number,b:number)=>Math.abs(a-b)<=16*Number.EPSILON*Math.max(1,Math.abs(a),Math.abs(b));
/** Baseline must be unrounded, exact same-source ordinary-midpoint operands;
 * never multiply an already rounded normal hit or a settled game total. */
export function applyHistoricalNativeCriticalBranch(base:NativePreCardOperand,context:HistoricalNativeCriticalContext){
 const branch=historicalNativeCriticalBranch(context);
 if(!branch||!base||base.sourceVersion!==source.version||base.sourceSha!==source.mainSha||base.rounding!=='nearest-min-one'||base.branch||!finite(base.baseComponent)||base.baseComponent<=0||
  base.factors.randomMidpoint!==1||Object.hasOwn(base.factors,'criticalOrNoncriticalFactor')||Object.hasOwn(base.factors,'randomRoll')||Object.values(base.factors).some(v=>!finite(v)))return null;
 const recomputed=base.baseComponent*Object.values(base.factors).reduce((n,v)=>n*v,1);
 if(!finite(recomputed)||!near(recomputed,base.unrounded))return null;
 const {randomMidpoint,...rest}=base.factors;
 // Replace midpoint and apply explicit critical-or-noncritical branch before
 // final rounding, not to a previous integer damage total.
 const factors={...rest,randomRoll:branch.randomFactor,criticalOrNoncriticalFactor:branch.criticalOrNoncriticalFactor};
 const unrounded=base.baseComponent*Object.values(factors).reduce((n,v)=>n*v,1);
 if(!finite(unrounded)||!Number.isSafeInteger(Math.max(1,Math.round(unrounded))))return null;
 return {amount:Math.max(1,Math.round(unrounded)),critical:branch.critical,operand:{...base,factors,unrounded,branch},noExtraCastInferred:true as const};
}
/** Verify a portable operand supplied to the shared ledger. It must be the
 * exact branch arithmetic and same skill, not an arbitrary 'critical' flag. */
export function verifyHistoricalNativeBranchOperand(skillId:string,critical:boolean,operand:NativePreCardOperand):boolean{
 if(!operand.branch)return !critical&&!Object.hasOwn(operand.factors,'criticalOrNoncriticalFactor')&&!Object.hasOwn(operand.factors,'randomRoll');
 const branch=historicalNativeCriticalBranch(operand.branch.context);
 if(!branch||branch.context.skillId!==skillId||branch.critical!==critical||branch.critOverflow!==operand.branch.critOverflow||
  branch.otherOverflow!==operand.branch.otherOverflow||branch.criticalOrNoncriticalFactor!==operand.branch.criticalOrNoncriticalFactor||
  branch.randomFactor!==operand.branch.randomFactor||operand.branch.noExtraCastInferred!==true||
  operand.factors.randomRoll!==branch.randomFactor||operand.factors.criticalOrNoncriticalFactor!==branch.criticalOrNoncriticalFactor||
  Object.hasOwn(operand.factors,'randomMidpoint'))return false;
 return operand.sourceVersion===source.version&&operand.sourceSha===source.mainSha;
}
/** Re-settle an existing ordinary candidate with explicit context per contact.
 * Partial/missing branches remain separate issues; do not silently pass the
 * ordinary candidate as confirmed critical-capable combat. */
export function resolveHistoricalNativeBranchStream(events:readonly SharedNativeV2Event[],contexts:Readonly<Record<string,HistoricalNativeCriticalContext>>,expectedJob:string){
 const contacts=new Set(events.filter(e=>e.kind==='contact').map(e=>e.id));
 if(!token(expectedJob)||new Set(events.map(e=>e.id)).size!==events.length||Object.keys(contexts).some(id=>!contacts.has(id)))return null;
 const settled:SharedNativeV2Event[]=[],issues:{id:string;skillId:string;reason:string}[]=[];
 for(const event of events){
  if(event.kind==='cast'){settled.push(event);continue;}
  const context=contexts[event.id];
  if(!event.operand||!context||context.skillId!==event.skillId||context.job!==expectedJob||event.critical||Math.max(1,Math.round(event.operand.unrounded))!==event.preCardDamage){issues.push({id:event.id,skillId:event.skillId,reason:'Explicit native event context or ordinary base operand missing.'});continue;}
  const result=applyHistoricalNativeCriticalBranch(event.operand,context);
  if(!result){issues.push({id:event.id,skillId:event.skillId,reason:'Historical native critical/overflow branch cannot be verified.'});continue;}
  settled.push({...event,critical:result.critical,preCardDamage:result.amount,operand:result.operand});
 }
 return {events:settled,issues,canReplayResolvedCandidate:issues.length===0,completeConfiguration:false as const,canReplayAsCompleteGame:false as const};
}
