import difficultyData from './data/hans-equipment-difficulty.json' with {type:'json'};
import {createVersionRegistry,resolveRule} from './version-core.ts';
import {equipmentBaseValues,difficultyAffixValue,gearAffixMultiplier} from './equipment-stats.ts';
import {equipmentBaseGs} from './equipment-gs.ts';
import {equipmentVersionOptions,equipmentEnhancedPreviews} from './tier.ts';
import {currentGearVersions} from './current-equipment-versions.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {gearVersionKey,gearDifficultyMultiplier,raidGearDifficulty} from './equipment-difficulty.ts';
import type {Equipment,Stage} from './types';
import type {GearTierOption} from './tier.ts';

export const CURRENT_MODEL='jerry:legacy-baseline-d744708';
export const PREVIEW_MODEL='hans:unverified-preview';
const evidence={reference:'src/data/hans-equipment-difficulty.json',sourceVersion:difficultyData.version,
 confidence:'estimated' as const,scope:'Existing code model; Jerry applicability not independently verified'};
type DifficultyRule=(typeof difficultyData.difficulty)[number];
export const equipmentVersions=createVersionRegistry<DifficultyRule>([
 {id:CURRENT_MODEL,channel:'jerry-current',evidence,entries:Object.fromEntries(difficultyData.difficulty.map(row=>['difficulty:'+row.id,{status:'known' as const,value:row,evidence}]))},
 {id:PREVIEW_MODEL,channel:'hans-preview',evidence:{...evidence,confidence:'unverified'},entries:Object.fromEntries(difficultyData.difficulty.map(row=>['difficulty:'+row.id,{status:'unknown' as const,reason:'No complete same-version preview evidence',evidence:{...evidence,confidence:'unverified' as const}}]))},
],CURRENT_MODEL);
export function catalogTierRange(items:readonly Equipment[],stages:ReadonlyMap<string,Stage>):number[]{
 const stageMap=new Map(stages),tiers=items.flatMap(item=>equipmentVersionOptions(item,stageMap).map(o=>o.tier));
 const maximum=tiers.length?Math.max(...tiers):0;
 return Array.from({length:maximum},(_,i)=>i+1);
}
export function itemComparisonOptions(item:Equipment,stages:ReadonlyMap<string,Stage>,bundle?:ReleaseBundle):GearTierOption[]{
 return [...new Map([...currentGearVersions(item,new Map(stages),bundle),...equipmentEnhancedPreviews(item)].map(o=>[gearVersionKey(o),o])).values()];
}
/** Only verified raid equipment options in the selected tier are eligible for the growth view. */
export function catalogDifficultyIdsByTier(items:readonly Equipment[],stages:ReadonlyMap<string,Stage>,bundle?:ReleaseBundle):Map<number,Set<number>> {
 const stageMap=new Map(stages),byTier=new Map<number,Set<number>>();
 for(const item of items)for(const option of currentGearVersions(item,stageMap,bundle)){
  if(!option.raid||option.difficulty===undefined)continue;
  const ids=byTier.get(option.tier)??new Set<number>();ids.add(option.difficulty);byTier.set(option.tier,ids);
 }
 return byTier;
}
/** B relative to A, not a percent-point difference; an absent/zero baseline is not comparable. */
export function comparisonRelative(a:number|null,b:number|null):number|null {
 return a===null||b===null||!Number.isFinite(a)||!Number.isFinite(b)||a===0?null:(b/a-1)*100;
}
export function modelDifficulty(versionId:string,id:number){return resolveRule(equipmentVersions,versionId,'difficulty:'+id);}
/** No preview fallback into the current model and no default multiplier for unknown versions. */
export function compareEquipmentModel(item:Equipment,option:GearTierOption|undefined,versionId:string,quality:number,affixKey:string,baseOverride?:number){
 if(versionId!==CURRENT_MODEL)return {status:'unknown' as const,reason:'先行版資料未核實，未套用現行模型'};
 if(!option)return {status:'not-existent' as const,reason:'此裝備來源沒有該版本'};
 const difficulty=option.raid&&option.difficulty?modelDifficulty(versionId,option.difficulty):null;
 if(difficulty&&difficulty.status!=='known')return {status:'unknown' as const,reason:'難度係數待核'};
 const record=raidGearDifficulty(option.difficulty);
 const invalidBase=baseOverride!==undefined&&(!Number.isFinite(baseOverride)||baseOverride<=0);
 const affix=record&&!invalidBase?difficultyAffixValue(affixKey,option.tier,record,gearAffixMultiplier(item),baseOverride):null;
 return {status:'known' as const,values:equipmentBaseValues(item,option,quality),gs:equipmentBaseGs(item,option,quality),affix,
  wholeMultiplier:gearDifficultyMultiplier(option),extraAffixMultiplier:record?.affixMultiplier??null,
  provenance:'現有程式模型；來源分屬不同歷史版本，非完整同版實測'};
}
