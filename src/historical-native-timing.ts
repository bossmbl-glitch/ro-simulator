import layers from './old-client-job-factors.json' with {type:'json'};
import {HISTORICAL_NATIVE_ROLE_SOURCE as source} from './historical-native-source.ts';
/** Static timing operands may be supplied by the one-way role-state model only
 * when the old exact formula's units and scope have actually been verified.
 * This adapter does not derive card/talent values or accept current-preview
 * timing multipliers as historical evidence. */
export type HistoricalResolvedSkillTiming=Readonly<{
 job:string;skillId:string;version:'0.28.31';sourceSha:string;
 basis:'resolved-historical-static-timing';evidenceReference:string;
 skillCooldownHastePct:number;buffHastePct:number;skillCastHasteRatio:number;buffCastHasteRatio:number;
 skillProjectileSpeedRatio:number;endlessMultiplier:number;
}>;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function validateHistoricalResolvedSkillTiming(i:HistoricalResolvedSkillTiming,job:string,eligibleSkillIds:ReadonlySet<string>){
 if(!i||i.job!==job||!eligibleSkillIds.has(i.skillId)||i.version!==source.version||i.sourceSha!==source.mainSha||i.basis!=='resolved-historical-static-timing'||
  typeof i.evidenceReference!=='string'||!i.evidenceReference.trim()||![i.skillCooldownHastePct,i.buffHastePct,i.skillCastHasteRatio,i.buffCastHasteRatio,i.skillProjectileSpeedRatio,i.endlessMultiplier].every(finite)||i.endlessMultiplier<=0)return false;
 return true;
}
/** Exact static job basic skill multiplier table, not a weapon attack
 * scheduler. No conversion from older basicAttackPower/weapon source. */
export function historicalBasicAttackReference(job:string){
 if(!job.trim())return null;
 const exactJob=job==='rebellion_rank3'?'rebellion':job==='kagerou_rank3'?'kagerou':job;
 const factors=(layers.B as Record<string,Record<string,number>>)[exactJob];
 return {job,sourceVersion:source.version,sourceSha:source.mainSha,knownJobBasicFactors:factors?Object.entries(factors).map(([skillId,jobFactor])=>({skillId,jobFactor})):[],
  damage:null,attackPeriod:null,weaponPower:null,dualWieldClock:null,complete:false as const,
  reason:'Exact job-basic multiplier only when present; weapon-specific coefficient, hand/cadence and eligible contact/critical settlement are unverified.'};
}
