import type {Equipment,Stage} from './types.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {equipmentUsableBy} from './weapon-filters.ts';
import {EQUIPMENT_QUALITIES,isTwoHandedGear} from './equipment-stats.ts';
import {gearVersionKey} from './equipment-difficulty.ts';
import {loadoutGearVersions,type LoadoutGear} from './loadout-equipment.ts';

export type GearHandoff={itemId:number;version:string;quality:number};
export const gearSlots:Record<string,string>={
 'head-top':'head_top','head-mid':'head_mid','head-low':'head_low',main:'weapon',armor:'armor',
 'off:weapon':'weapon','off:shield':'shield',garment:'garment',shoes:'shoes','accessory-left':'acc','accessory-right':'acc',
};
export function gearFitsSlot(item:Equipment,slot:string,job:string,twoHandedMain:boolean,hasOffGear:boolean){
 const isOff=slot.startsWith('off:');
 return item.slot===gearSlots[slot]&&equipmentUsableBy(item,job)&&
  !(item.slot==='weapon'&&(isOff||hasOffGear)&&isTwoHandedGear(item))&&
  !(isOff&&twoHandedMain);
}
/** Only the selected catalog ID/version/quality transfers; no assumed affixes, upgrades or actual GS. */
export function gearHandoffDraft(candidate:GearHandoff,item:Equipment|undefined,stages:Map<string,Stage>,latestMechanics?:ReleaseBundle):LoadoutGear|undefined{
 if(!item||candidate.itemId!==item.id||!Number.isInteger(candidate.quality)||candidate.quality<0||candidate.quality>=EQUIPMENT_QUALITIES.length||
  !loadoutGearVersions(item,stages,latestMechanics).some(v=>gearVersionKey(v)===candidate.version))return undefined;
 return {itemId:candidate.itemId,version:candidate.version,quality:candidate.quality,refine:0,stars:0,affixes:[]};
}
