import data from './data/hans-equipment-difficulty.json' with {type:'json'};
import type {GearTierOption} from './tier.ts';
import type {Stage} from './types';

export const GEAR_DIFFICULTY_SOURCE=data;
export const CHAPTER4_LOOT=data.chapter4;
export const GEAR_DIFFICULTIES=data.difficulty;
export const raidGearDifficulty=(id?:number)=>GEAR_DIFFICULTIES.find(d=>d.id===id);
export const gearDifficultyMultiplier=(option?:GearTierOption)=>option?.raid?raidGearDifficulty(option.difficulty)?.multiplier??1:1;

export function stageEquipmentTiers(stage:Stage,lap?:number):number[]{
 const tiers=(lap===undefined?stage.lapTiers:[stage.lapTiers[lap-1]]).filter((tier):tier is number=>Number.isInteger(tier)&&Number(tier)>0);
 if(CHAPTER4_LOOT.stages.includes(stage.id)&&tiers.includes(CHAPTER4_LOOT.baseTier)&&(lap===undefined||lap===CHAPTER4_LOOT.t10.lap))tiers.push(10);
 return [...new Set(tiers)].sort((a,b)=>a-b);
}
export const CHAPTER4_T10_TEXT='六週目每件掉落裝備有 '+(CHAPTER4_LOOT.t10.p*100)+'% 機會成為 T10，每場最多 '+CHAPTER4_LOOT.t10.perRun+' 件、每天最多 '+CHAPTER4_LOOT.t10.perDay+' 件';
export const gearVersionKey=(x:GearTierOption)=>(x.raid?'raid:':'normal:')+x.tier+(x.raid&&x.difficulty?':'+x.difficulty:'');
export const gearVersionLabel=(x:GearTierOption)=>(x.raid?'副本 ':'')+'T'+x.tier+(x.raid?'・'+(raidGearDifficulty(x.difficulty)?.name??'普通'):'');
export const gearVersionSuffix=(x:GearTierOption)=>x.raid?'・副本T'+x.tier+(raidGearDifficulty(x.difficulty)?.suffix??''):'・T'+x.tier;
export function expandGearVersions(options:GearTierOption[],difficulty='all'):GearTierOption[]{
 return options.flatMap(option=>{
  if(!option.raid)return difficulty==='all'?[option]:[];
  const variants=[{tier:option.tier,raid:true},...GEAR_DIFFICULTIES.map(d=>({tier:option.tier,raid:true,difficulty:d.id}))];
  return difficulty==='all'?variants:variants.filter(v=>String('difficulty' in v?v.difficulty:0)===difficulty);
 });
}
/** The source checks item ID and minimum displayed tier, not raid grade/difficulty. */
export function gearSetPieceEligible(set:{tier?:number|null;pieces:Array<Array<{id:number}>>},itemId:number,option:GearTierOption):boolean{
 return set.pieces.some(slot=>slot.some(piece=>piece.id===itemId))&&option.tier>=(set.tier??0);
}
