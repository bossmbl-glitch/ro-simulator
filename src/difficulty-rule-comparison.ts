import {resolveRule,type VersionRegistry} from './version-core.ts';

export type Coefficients={multiplier:number;affixMultiplier:number};
type Pair={a:number;b:number;relativePct:number|null};
function coefficients(value:unknown,id:number,exact=false):Coefficients|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 if(exact&&Object.keys(value).length!==5)return null;
 const row=value as Record<string,unknown>;
 if(row.id!==id||typeof row.name!=='string'||!row.name.trim()||typeof row.suffix!=='string'||
  typeof row.multiplier!=='number'||!Number.isFinite(row.multiplier)||row.multiplier<=0||
  typeof row.affixMultiplier!=='number'||!Number.isFinite(row.affixMultiplier)||row.affixMultiplier<0)return null;
 return {multiplier:row.multiplier,affixMultiplier:row.affixMultiplier};
}
// Only the closed five-field schema can prove that a change is display-only.
// Unknown fields, mismatched IDs and malformed coefficients retain full comparison.
export function difficultyDisplayOnly(key:string,left:unknown,right:unknown){
 const id=difficultyId(key);
 if(id===null)return false;
 const a=coefficients(left,id,true),b=coefficients(right,id,true);
 return !!a&&!!b&&
  a.multiplier===b.multiplier&&a.affixMultiplier===b.affixMultiplier;
}
const pair=(a:number,b:number):Pair=>{
 const ratio=a===0?NaN:(b/a-1)*100;
 return {a,b,relativePct:Number.isFinite(ratio)?ratio:null};
};
/** Format/identity checks only, not source validation. Never apply candidate values to a character. */
export function compareDifficultyCoefficients(registry:VersionRegistry<unknown>,from:string,to:string,key:string){
 const id=difficultyId(key);if(id===null)return null;
 const left=resolveRule(registry,from,key),right=resolveRule(registry,to,key);
 if(left.status!=='known'||right.status!=='known')return null;
 const a=coefficients(left.value,id),b=coefficients(right.value,id);
 if(!a||!b)return null;
 return {whole:pair(a.multiplier,b.multiplier),affix:pair(a.affixMultiplier,b.affixMultiplier)};
}
function difficultyId(key:string){
 const match=/^difficulty:([1-9]\d*)$/.exec(key);if(!match)return null;
 const id=Number(match[1]);if(!Number.isSafeInteger(id))return null;
 return id;
}

/** Only a closed, validated coefficient record is eligible for isolated model
 * sensitivity. This is not evidence of candidate applicability to the game. */
export function resolveDifficultyForModel(registry:VersionRegistry<unknown>,versionId:string,key:string){
 const id=difficultyId(key);if(id===null)return null;
 const cell=resolveRule(registry,versionId,key);
 return cell.status==='known'?coefficients(cell.value,id,true):null;
}
