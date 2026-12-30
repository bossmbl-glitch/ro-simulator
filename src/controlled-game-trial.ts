/** Directly recorded A/B game results. No simulation formulas, derived hit
 * inference, version conversion, or automatic changes to character data. */
import type {SharedDummyScene} from './dummy-preferences';
export type TrialMeasurement=Readonly<{all:number;primary:number|null;hits:number|null}>;
export type TrialPair=Readonly<{baseline:TrialMeasurement;candidate:TrialMeasurement}>;
export type TrialContext=Readonly<{gameVersion:string;role:string;target:string;variable:string;duration:number;targetCount:number;conditionsMatched:boolean}>;
const valid=(n:unknown,max=1e30):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max;
const validCount=(n:unknown):n is number=>Number.isSafeInteger(n)&&valid(n);
const validSide=(s:TrialMeasurement)=>!!s&&valid(s.all)&&(s.primary===null||valid(s.primary)&&s.primary<=s.all)&&(s.hits===null||validCount(s.hits));
const median=(xs:number[])=>{const v=[...xs].sort((a,b)=>a-b);const m=Math.floor(v.length/2);return v.length%2?v[m]:(v[m-1]+v[m])/2};
const range=(xs:number[])=>xs.length?{median:median(xs),min:Math.min(...xs),max:Math.max(...xs),count:xs.length}:null;
const ratio=(a:number,b:number)=>a>0&&Number.isFinite(b/a)?b/a:null;
const textOK=(s:unknown)=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=140;
export function compareControlledGameTrials(context:TrialContext,pairs:readonly TrialPair[]){
 if(!context||!textOK(context.gameVersion)||!textOK(context.role)||!textOK(context.target)||!textOK(context.variable)||
  !valid(context.duration,3600)||context.duration<=0||!validCount(context.targetCount)||context.targetCount<1||context.targetCount>1000||
  context.conditionsMatched!==true||!Array.isArray(pairs)||pairs.length<1||pairs.length>30||pairs.some(p=>!p||!validSide(p.baseline)||!validSide(p.candidate)))return null;
 const rows=pairs.map((p,index)=>({index:index+1,baselineDps:p.baseline.all/context.duration,candidateDps:p.candidate.all/context.duration,
  deltaDps:(p.candidate.all-p.baseline.all)/context.duration,ratio:ratio(p.baseline.all,p.candidate.all),
  primaryRatio:p.baseline.primary===null||p.candidate.primary===null?null:ratio(p.baseline.primary,p.candidate.primary),
  hitDelta:p.baseline.hits===null||p.candidate.hits===null?null:p.candidate.hits-p.baseline.hits}));
 if(rows.some(r=>![r.baselineDps,r.candidateDps,r.deltaDps].every(Number.isFinite)))return null;
 return {scope:'reported-game-measurements-only' as const,context:{...context},rows,pairCount:rows.length,
  status:rows.length>=3?'repeated-observation' as const:'limited-observation' as const,
  ratio:range(rows.flatMap(r=>r.ratio===null?[]:[r.ratio])),primaryRatio:range(rows.flatMap(r=>r.primaryRatio===null?[]:[r.primaryRatio])),
  baselineDps:range(rows.map(r=>r.baselineDps)),candidateDps:range(rows.map(r=>r.candidateDps)),deltaDps:range(rows.map(r=>r.deltaDps)),hitDelta:range(rows.flatMap(r=>r.hitDelta===null?[]:[r.hitDelta])),
  zeroBaselineCount:pairs.filter(p=>p.baseline.all===0).length,mechanismVerified:false as const};
}

/** Explicitly exported observations. Derived rows may be recomputed; the
 * raw reported inputs and no-mechanism-proof boundary are retained. */
export function makeControlledTrialReceipt(context:TrialContext,pairs:readonly TrialPair[],notes='',scene:SharedDummyScene|null=null){
 const result=compareControlledGameTrials(context,pairs);
 if(!result||typeof notes!=='string'||notes.length>2000)return null;
 if(scene&&(scene.duration!==context.duration||scene.targetCount!==context.targetCount||
  !['raid','expedition'].includes(scene.mode)||typeof scene.primaryBoss!=='boolean'||
  !validCount(scene.targetsHit)||scene.targetsHit<1||scene.targetsHit>scene.targetCount||!valid(scene.radius,60)))return null;
 return {
  schema:'jerry-controlled-game-trial-v1' as const,
  provenance:'user-reported-game-measurements' as const,
  context:{...result.context},
  scene:scene?{...scene}:null,
  pairs:pairs.map(p=>({baseline:{...p.baseline},candidate:{...p.candidate}})),
  notes:notes.trim(),
  comparison:result,
  mechanismVerified:false as const
 };
}
