import type {Equipment,Stage} from './types.ts';
import {equipmentEnhancedPreviews,equipmentVersionOptions,type GearTierOption} from './tier.ts';
import {gearVersionKey} from './equipment-difficulty.ts';
import {equipmentBaseGs,type GsClass} from './equipment-gs.ts';
import {equipmentBaseStats,fixedEquipmentEffects,gearRecord,scaleEquipmentEffect,type OneHandGrip} from './equipment-stats.ts';
import {refineMultiplier,starMultiplier} from './equipment-upgrade.ts';

export type GearPanelGs = {base?:number;final?:number;panelCardGs?:number;cardGs?:number};
export type GearPanelGsField = 'base'|'final'|'panelCardGs';
export type LoadoutGear = {itemId:number;version:string;quality:number;refine:number;stars:number;affixes:string[];disabledAffixSources?:OptionalGearAffixSource[];actualGs?:GearPanelGs};

export const GEAR_AFFIX_SOURCES = [
 ['total','面板合計'],['ordinary','一般詞綴'],['difficulty','額外難度詞綴'],['seal','刻印'],
] as const;
export type GearAffixSource = (typeof GEAR_AFFIX_SOURCES)[number][0];
export const OPTIONAL_GEAR_AFFIX_SOURCES = ['seal','difficulty'] as const;
export type OptionalGearAffixSource = (typeof OPTIONAL_GEAR_AFFIX_SOURCES)[number];
export const isOptionalGearAffixSource = (source:unknown):source is OptionalGearAffixSource => source==='seal'||source==='difficulty';

export function readGearAffix(entry:string):{source:GearAffixSource;line:string}{
 const tagged=GEAR_AFFIX_SOURCES.find(([source])=>source!=='total'&&entry.startsWith(source+'|'));
 return tagged ? {source:tagged[0],line:entry.slice(tagged[0].length+1).trim()} : {source:'total',line:entry.trim()};
}

export const canRefineEquipment = (item:Equipment) =>
 !gearRecord(item)?.starter && ['weapon','shield','armor','head_top','garment','shoes'].includes(item.slot);

// The player-provided Jerry panel confirms this item instance, without identifying its drop source.
const JERRY_FEATHER_BERET:GearTierOption = {tier:10,raid:true,difficulty:5};
export function loadoutGearVersions(item:Equipment,stages:Map<string,Stage>){
 const options = [...equipmentVersionOptions(item,stages),...equipmentEnhancedPreviews(item)];
 const observedKey = gearVersionKey(JERRY_FEATHER_BERET);
 if(item.id===5170&&!options.some(option=>gearVersionKey(option)===observedKey))options.push(JERRY_FEATHER_BERET);
 return options;
}

export function evaluateLoadoutGear(item:Equipment,gear:LoadoutGear,stages:Map<string,Stage>,job:GsClass,grip:OneHandGrip) {
 const version=loadoutGearVersions(item,stages).find(option=>gearVersionKey(option)===gear.version);
 const starter=!!gearRecord(item)?.starter;
 const multiplier=refineMultiplier(canRefineEquipment(item) ? gear.refine : 0)*starMultiplier(starter ? 0 : gear.stars);
 const affixes=gear.affixes.map(readGearAffix)
  .filter(({source})=>!isOptionalGearAffixSource(source)||!gear.disabledAffixSources?.includes(source))
  .map(({line})=>line).filter(Boolean);
 const base=version ? equipmentBaseGs(item,version,gear.quality,undefined,grip,{multiplier:1,affixes}) : null;
 const refined=version ? equipmentBaseGs(item,version,gear.quality,undefined,grip,{multiplier,affixes}) : null;
 return {
  version,multiplier,baseGs:base?.values[job],gearGs:refined?.values[job],partial:refined?.partial ?? false,
  effects:[...(version ? equipmentBaseStats(item,version,gear.quality,multiplier) : []),
   ...[...fixedEquipmentEffects(item,version),...affixes].map(effect=>scaleEquipmentEffect(effect,multiplier))],
 };
}


export function loadoutGearScores(result:ReturnType<typeof evaluateLoadoutGear>|null,actual:GearPanelGs|undefined,cardGs:number){
 const cardDelta=cardGs-(actual?.cardGs ?? cardGs);
 const cards=actual?.panelCardGs===undefined ? cardGs : Math.max(0,actual.panelCardGs+cardDelta);
 const base=actual?.base ?? result?.baseGs;
 const estimatedUpgrade=result?.gearGs===undefined || result.baseGs===undefined ? undefined : result.gearGs-result.baseGs;
 const estimatedGear=base===undefined||estimatedUpgrade===undefined ? undefined : base+estimatedUpgrade;
 const gear=actual?.final===undefined ? estimatedGear : actual.final-(actual.panelCardGs ?? actual.cardGs ?? cardGs);
 const final=actual?.final===undefined ? gear===undefined ? undefined : gear+cards : Math.max(0,actual.final+cardDelta);
 const upgrade=actual?.final!==undefined && base!==undefined && gear!==undefined
  ? gear>=base ? gear-base : undefined
  : estimatedUpgrade;
 return {base,cards,upgrade,final,gear};
}

export function updateGearPanelGs(actual:GearPanelGs|undefined,field:GearPanelGsField,value:number|undefined,cardGs:number):GearPanelGs{
 const scores=loadoutGearScores(null,actual,cardGs);
 return {base:actual?.base,final:scores.final,panelCardGs:actual?.panelCardGs===undefined?undefined:scores.cards,
  cardGs,[field]:value};
}
