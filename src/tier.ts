import type {Equipment,Source,Stage} from './types.ts';
import {PLAYER_OBSERVED_GEAR_LABELS,type ObservedT11Key} from './owner-observed-t11.ts';
import {CHAPTER4_LOOT,CHAPTER4_ENHANCED_PREVIEW,CHAPTER5_LOOT,CHAPTER5_ENHANCED_PREVIEW,BOUNDLESS_ENHANCED_PREVIEW,expandGearVersions,isBoundlessStage,isChapter5Festival,stageEquipmentTiers} from './equipment-difficulty.ts';

export type TierStatus='verified'|'candidate'|'unknown';
export interface EquipmentTier {text:string;status:TierStatus;levels:number[]}
export interface GearTierOption {tier:number;raid:boolean;difficulty?:number;hell5?:true;hell5Exclusive?:true;enhanced?:boolean;enhancedChapter?:4|5|60;observedT11?:ObservedT11Key;t11?:'gacha'|'mythic'|'raid'}
export const TIER_FILTER_OPTIONS:ReadonlyArray<readonly [string,string]>=[
 ['all','全部等級'],...Array.from({length:10},(_,i)=>[String(i+1),'T'+(i+1)] as const),['unknown','等級未確認']
];
export function parseTierFilter(v:string|null,allowObserved=false):string{
 if(allowObserved&&v==='11')return '11';
 return TIER_FILTER_OPTIONS.some(([key])=>key===v)?v!:'all';
}
export function sourceTierOptions(source:Source,stages:Map<string,Stage>,lap?:number,verifiedOnly=true):GearTierOption[]{
 if(verifiedOnly&&source.verificationState!=='official')return [];
 if(source.hell5===true)return source.sourceType==='raid'&&source.sourceTier===10&&source.verificationState==='official'?[{tier:10,raid:true,difficulty:6,hell5:true}]:[];
 const result:GearTierOption[]=[];
 if(Number.isInteger(source.sourceTier)&&source.sourceTier!>=1)result.push({tier:source.sourceTier!,raid:source.sourceType==='raid'});
 if(source.sourceType==='monsterDrop')for(const ref of source.stageRefs){
  if(verifiedOnly&&!ref.verified)continue;
  const stage=stages.get(ref.stageId);
  if(!stage)continue;
  const tiers=stageEquipmentTiers(stage,lap);
  for(const tier of tiers)if(typeof tier==='number'&&Number.isInteger(tier)&&tier>=1)result.push({tier,raid:false});
 }
 return uniqueOptions(result);
}
function uniqueOptions(values:GearTierOption[]):GearTierOption[]{
 return [...new Map(values.map(x=>[String(x.raid)+':'+x.tier+(x.hell5?':hell5':''),x])).values()].sort((a,b)=>Number(a.raid)-Number(b.raid)||a.tier-b.tier);
}
export function equipmentTierOptions(item:Equipment,stages:Map<string,Stage>,lap?:number,sourceFilter:(s:Source)=>boolean=()=>true):GearTierOption[]{
 return uniqueOptions(item.sources.filter(sourceFilter).flatMap(s=>sourceTierOptions(s,stages,lap)));
}
export function equipmentMatchesTier(item:Equipment,stages:Map<string,Stage>,filter:string,sourceFilter:(s:Source)=>boolean=()=>true,lap?:number):boolean{
 if(filter==='all')return true;
 const options=equipmentTierOptions(item,stages,lap,sourceFilter);
 return filter==='unknown'?options.length===0:options.some(x=>x.tier===Number(filter));
}
/** Difficulty describes an equipment instance, not a new base ID. */
export function equipmentVersionOptions(item:Equipment,stages:Map<string,Stage>,lap?:number,sourceFilter:(s:Source)=>boolean=()=>true,difficulty='all'):GearTierOption[]{
 return expandGearVersions(equipmentTierOptions(item,stages,lap,sourceFilter),difficulty);
}
export function equipmentEnhancedPreviews(item:Equipment):GearTierOption[]{
 const verifiedStages=item.sources.filter(source=>source.sourceType==='monsterDrop'&&source.verificationState==='official')
  .flatMap(source=>source.stageRefs.filter(ref=>ref.verified).map(ref=>ref.stageId));
 return [
  ...(verifiedStages.some(id=>CHAPTER4_LOOT.stages.includes(id))?[CHAPTER4_ENHANCED_PREVIEW]:[]),
  ...(verifiedStages.some(id=>CHAPTER5_LOOT.stages.includes(id)||isChapter5Festival(id))?[CHAPTER5_ENHANCED_PREVIEW]:[]),
  ...(verifiedStages.some(isBoundlessStage)?[BOUNDLESS_ENHANCED_PREVIEW]:[]),
 ];
}
export function equipmentMatchesVersion(item:Equipment,stages:Map<string,Stage>,tier:string,difficulty:string,sourceFilter:(s:Source)=>boolean=()=>true,lap?:number):boolean{
 if(difficulty==='all')return equipmentMatchesTier(item,stages,tier,sourceFilter,lap);
 const versions=equipmentVersionOptions(item,stages,lap,sourceFilter,difficulty);
 return versions.some(v=>tier==='all'||String(v.tier)===tier);
}
export function formatEquipmentTiers(options:GearTierOption[]):string{
 return [...[false,true].flatMap(raid=>{
  const levels=[...new Set(options.filter(x=>x.raid===raid&&!x.hell5&&!x.observedT11).map(x=>x.tier))].sort((a,b)=>a-b);
  if(!levels.length)return [];
  const prefix=raid?'副本 ':'';
  const groups:string[]=[];
  for(let i=0;i<levels.length;i++){const start=levels[i];let end=start;while(i+1<levels.length&&levels[i+1]===end+1)end=levels[++i];groups.push('T'+start+(end>start?'–T'+end:''));}
  return [prefix+groups.join('／')];
 }),...[...new Set(options.filter(x=>x.hell5).map(x=>x.tier))].sort((a,b)=>a-b).map(t=>'副本 T'+t+'・地獄Ⅴ'),...[...new Set(options.flatMap(x=>x.observedT11?[PLAYER_OBSERVED_GEAR_LABELS[x.observedT11]]:[]))]].join(' · ');
}
/** Tiers are source/loot-instance properties. Never infer a tier from a base item ID. */
export function equipmentTier(item:Equipment,stages:Map<string,Stage>):EquipmentTier{
 const confirmed=equipmentTierOptions(item,stages);
 if(confirmed.length)return {text:formatEquipmentTiers(confirmed),levels:[...new Set(confirmed.map(x=>x.tier))].sort((a,b)=>a-b),status:'verified'};
 const possible=uniqueOptions(item.sources.flatMap(s=>sourceTierOptions(s,stages,undefined,false)));
 if(possible.length)return {text:'可能 '+formatEquipmentTiers(possible),levels:[...new Set(possible.map(x=>x.tier))].sort((a,b)=>a-b),status:'candidate'};
 return {text:'Tier 未確認',levels:[],status:'unknown'};
}
