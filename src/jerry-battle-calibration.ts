/** Pure comparator for real in-game JERRY wood-dummy receipts and simulated
 * receipts. The caller must explicitly link a trusted game version and
 * matching saved scenario. No inferred aliases, missing values or live writes. */
export type CalibrationIdentity=Readonly<{
 gameVersion:string;profileFingerprint:string;scenarioFingerprint:string;
 durationSeconds:number;targetCount:number;
}>;
export type CalibrationRow=Readonly<{
 sourceId:string;label:string;damage:number|null;primaryDamage:number|null;
 hits:number|null;activations:number|null;
}>;
export type CalibrationReceipt=Readonly<{
 identity:CalibrationIdentity;origin:'game-observation'|'wiki-model';
 totalDamage:number|null;primaryDamage:number|null;
 completeSourceBreakdown:boolean;rows:readonly CalibrationRow[];
}>;
export type CalibrationMetric={
 actual:number|null;predicted:number|null;delta:number|null;errorFraction:number|null;
 state:'within-tolerance'|'outside-tolerance'|'unknown';
};
const validAmount=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const validCount=(v:unknown):v is number=>validAmount(v)&&Number.isSafeInteger(v);
const nullable=(v:unknown,check:(x:unknown)=>boolean)=>v===null||check(v);
const idString=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<4096&&v!=='unknown'&&v!=='待確認';
function validId(i:CalibrationIdentity){
 return !!i&&idString(i.gameVersion)&&idString(i.profileFingerprint)&&idString(i.scenarioFingerprint)&&validAmount(i.durationSeconds)&&i.durationSeconds>0&&validCount(i.targetCount)&&i.targetCount>0;
}
function validReceipt(r:CalibrationReceipt){
 if(!r||!validId(r.identity)||!['game-observation','wiki-model'].includes(r.origin)||!nullable(r.totalDamage,validAmount)||!nullable(r.primaryDamage,validAmount)||typeof r.completeSourceBreakdown!=='boolean'||!Array.isArray(r.rows))return false;
 if(r.totalDamage!==null&&r.primaryDamage!==null&&r.primaryDamage>r.totalDamage)return false;
 const ids=new Set<string>();
 for(const s of r.rows){
  if(!s||!idString(s.sourceId)||!idString(s.label)||ids.has(s.sourceId)||!nullable(s.damage,validAmount)||!nullable(s.primaryDamage,validAmount)||!nullable(s.hits,validCount)||!nullable(s.activations,validCount))return false;
  if(s.damage!==null&&s.primaryDamage!==null&&s.primaryDamage>s.damage)return false;
  ids.add(s.sourceId);
 }
 return true;
}
function metric(actual:number|null,predicted:number|null,relativeTolerance:number):CalibrationMetric{
 if(actual===null||predicted===null)return {actual,predicted,delta:null,errorFraction:null,state:'unknown'};
 const delta=predicted-actual;
 const errorFraction=actual===0?(predicted===0?0:null):delta/actual;
 return {actual,predicted,delta,errorFraction,state:errorFraction!==null&&Math.abs(errorFraction)<=relativeTolerance+1e-12?'within-tolerance':'outside-tolerance'};
}
function consistent(r:CalibrationReceipt,field:'damage'|'primaryDamage',total:number|null){
 if(!r.completeSourceBreakdown||total===null||r.rows.some(x=>x[field]===null))return null;
 const sum=r.rows.reduce((acc,x)=>acc+x[field]!,0);
 return Number.isFinite(sum)&&Math.abs(sum-total)<=Math.max(1e-8,total*1e-9);
}
/** Match only exact source IDs supplied by a verified mapping, never labels.
 * Matching duration is required for damage/trigger comparisons. No result may
 * certify stochastic equivalence from a single run. */
export function compareJerryBattleReceipts(actual:CalibrationReceipt,predicted:CalibrationReceipt,options:{traceKind:'fixed'|'random';relativeTolerance?:number}){
 const tolerance=options.relativeTolerance??.01;
 const reject=(reason:string)=>({status:'rejected' as const,reason,rows:[],totals:null,passes:false});
 if(!validReceipt(actual)||!validReceipt(predicted)||actual.origin!=='game-observation'||predicted.origin!=='wiki-model'||!validAmount(tolerance)||tolerance>1||!['fixed','random'].includes(options.traceKind))return reject('invalid-receipt');
 const a=actual.identity,b=predicted.identity;
 for(const k of ['gameVersion','profileFingerprint','scenarioFingerprint','durationSeconds','targetCount'] as const)if(a[k]!==b[k])return reject('mismatch:'+k);
 const left=new Map(actual.rows.map(s=>[s.sourceId,s])),right=new Map(predicted.rows.map(s=>[s.sourceId,s]));
 const rows=[...new Set([...left.keys(),...right.keys()])].map(sourceId=>{
  const l=left.get(sourceId),r=right.get(sourceId);
  return {sourceId,label:l?.label??r!.label,match:l&&r?'exact' as const:l?'game-only' as const:'model-only' as const,
   damage:metric(l?.damage??null,r?.damage??null,tolerance),
   primaryDamage:metric(l?.primaryDamage??null,r?.primaryDamage??null,tolerance),
   hits:metric(l?.hits??null,r?.hits??null,0),
   activations:metric(l?.activations??null,r?.activations??null,0)};
 });
 const totals={all:metric(actual.totalDamage,predicted.totalDamage,tolerance),primary:metric(actual.primaryDamage,predicted.primaryDamage,tolerance),
  actualSourceSum:consistent(actual,'damage',actual.totalDamage),predictedSourceSum:consistent(predicted,'damage',predicted.totalDamage),
  actualPrimarySum:consistent(actual,'primaryDamage',actual.primaryDamage),predictedPrimarySum:consistent(predicted,'primaryDamage',predicted.primaryDamage)};
 // Complete all-damage receipts and all explicitly compared metrics must
 // match. Missing optional source counts do not falsely earn a pass.
 const fixedPass=options.traceKind==='fixed'&&actual.completeSourceBreakdown&&predicted.completeSourceBreakdown&&
  totals.all.state==='within-tolerance'&&totals.actualSourceSum===true&&totals.predictedSourceSum===true&&
  [totals.primary.state,...rows.flatMap(row=>[row.damage.state,row.primaryDamage.state,row.hits.state,row.activations.state])].every(s=>s==='within-tolerance')&&
  totals.actualPrimarySum===true&&totals.predictedPrimarySum===true&&rows.every(row=>row.match==='exact');
 return {status:'compared' as const,reason:options.traceKind==='random'?'random-trials-require-repeat-observations':fixedPass?'fixed-observed-trace-within-tolerance':'incomplete-or-different',
  tolerance,traceKind:options.traceKind,rows,totals,passes:fixedPass};
}
