import type {Equipment,Stage} from './types.ts';
import {equipmentEnhancedPreviews,equipmentVersionOptions} from './tier.ts';
import {gearVersionKey} from './equipment-difficulty.ts';
import {equipmentBaseGs,type GsClass} from './equipment-gs.ts';
import {equipmentBaseStats,fixedEquipmentEffects,gearRecord,scaleEquipmentEffect,type OneHandGrip} from './equipment-stats.ts';
import {refineMultiplier,starMultiplier} from './equipment-upgrade.ts';

export type LoadoutGear = {itemId:number;version:string;quality:number;refine:number;stars:number;affixes:string[];actualGs?:{base?:number;final?:number;cardGs?:number}};

export const canRefineEquipment = (item:Equipment) =>
 !gearRecord(item)?.starter && ['weapon','shield','armor','head_top','garment','shoes'].includes(item.slot);

export const loadoutGearVersions = (item:Equipment,stages:Map<string,Stage>) =>
 [...equipmentVersionOptions(item,stages),...equipmentEnhancedPreviews(item)];

export function evaluateLoadoutGear(item:Equipment,gear:LoadoutGear,stages:Map<string,Stage>,job:GsClass,grip:OneHandGrip) {
 const version=loadoutGearVersions(item,stages).find(option=>gearVersionKey(option)===gear.version);
 const starter=!!gearRecord(item)?.starter;
 const multiplier=refineMultiplier(canRefineEquipment(item) ? gear.refine : 0)*starMultiplier(starter ? 0 : gear.stars);
 const base=version ? equipmentBaseGs(item,version,gear.quality,undefined,grip) : null;
 const affixes=gear.affixes.map(affix=>affix.trim()).filter(Boolean);
 const refined=version ? equipmentBaseGs(item,version,gear.quality,undefined,grip,{multiplier,affixes}) : null;
 return {
  version,multiplier,baseGs:base?.values[job],gearGs:refined?.values[job],partial:refined?.partial ?? false,
  effects:[...(version ? equipmentBaseStats(item,version,gear.quality) : []),...fixedEquipmentEffects(item,version),...affixes]
   .map(effect=>scaleEquipmentEffect(effect,multiplier)),
 };
}
