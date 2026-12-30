import {attackPower} from './damage-formula.ts';
import {currentJobId} from './retired-jobs.ts';
import balance from './data/hans-job-balance-layers.json' with {type:'json'};

export type JerryCurrentDescriptor={kind:'melee'|'ranged'|'magic';base:number;sourceVersion:string;notes:string};
export type JerryCurrentPanel={meleeAtk:number;rangedAtk:number;matk:number;damageBonus:number;critMult:number};
const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const legacyM:Readonly<Record<string,number>>=balance.M;
const legacyK:Readonly<Record<string,Readonly<Record<string,number[]>>>>=balance.K;
/** JERRY current local estimate, not game measurement. Uses the pre-existing
 * project baseline power curve + archived skill base + legacy job multipliers.
 * Restricted to Lv1 expedition normal target. Absent K/M remain explicit and
 * the partial base estimate does not assert the missing multiplier is verified.
 * No HANS V0.37 public calculator data enters this function. */
export function estimateJerryCurrentHit(desc:JerryCurrentDescriptor,job:string,skill:string,rank:number,panel:JerryCurrentPanel,skillBonus=0){
 if(desc.sourceVersion!=='0.28.31'||!['melee','ranged','magic'].includes(desc.kind)||![1,2,3].includes(rank)||
  !valid(desc.base)||desc.base<=0||![panel.meleeAtk,panel.rangedAtk,panel.matk,panel.damageBonus,panel.critMult,skillBonus].every(valid))return null;
 if(job==='guillotine_cross'&&skill==='rolling_cutter')return null;
 const atk=desc.kind==='melee'?panel.meleeAtk:desc.kind==='ranged'?panel.rangedAtk:panel.matk;
 const power=attackPower(atk,rank===1?1:2);
 const key=Object.keys(balance.idMap).find(k=>currentJobId(k)===job)??job;
 const m=legacyM[key]??null,k=legacyK[key]?.[skill]?.[1]??null;
 if((m!==null&&(!valid(m)||m<=0))||(k!==null&&(!valid(k)||k<=0)))return null;
 const damageFactor=1+panel.damageBonus/100;
 const normal=desc.base*power*damageFactor*(m??1)*(k??1)*(1+skillBonus/100);
 if(!Number.isFinite(normal))return null;
 return {normal,power,damageFactor,jobFactor:m,skillFactor:k,skillBonus,
  theoreticalCritical:Number.isFinite(normal*panel.critMult)?normal*panel.critMult:null,
  evidence:{skillCatalog:desc.sourceVersion,powerCurve:'V0.19.1',jobLayer:balance.version},dps:null as null};
}
