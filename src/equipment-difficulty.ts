import data from './data/hans-equipment-difficulty.json' with {type:'json'};
import {CHAPTER4_LIVE} from './chapter4-live.ts';
import type {GearTierOption} from './tier.ts';
import type {Stage} from './types';

export const GEAR_DIFFICULTY_SOURCE={...data,version:CHAPTER4_LIVE.version,chapter4:CHAPTER4_LIVE.chapter4};
export const CHAPTER4_LOOT=CHAPTER4_LIVE.chapter4;
export const CHAPTER4_ENHANCED=CHAPTER4_LOOT.enhanced;
export const GEAR_DIFFICULTIES=data.difficulty;
export const raidGearDifficulty=(id?:number)=>GEAR_DIFFICULTIES.find(d=>d.id===id);
export const gearDifficultyMultiplier=(option?:GearTierOption)=>option?.enhanced?CHAPTER4_ENHANCED.multiplier:option?.raid?raidGearDifficulty(option.difficulty)?.multiplier??1:1;
// Enhanced preview follows the rg=1 branch used by the client for its special suffix.
// The server assignment is unverified; do not advertise this preview as an obtainable version.
export const gearEffectiveTier=(option:GearTierOption)=>option.tier+(option.raid||option.enhanced?1:0);
export const CHAPTER4_ENHANCED_PREVIEW:GearTierOption={tier:10,raid:false,enhanced:true};
export const CHAPTER4_ENHANCED_TEXT='第四章強化 T10：五／六週目公告有機會強化，設定機率 0.25%／0.5%，整件 ×1.08、額外詞綴 ×1.3。當前客戶端開關關閉，實際取得待確認。';
const percent=(p:number)=>Number((100*p).toFixed(4))+'%';
export function stageEquipmentTiers(stage:Stage,lap?:number):number[]{
 const tiers=(lap===undefined?stage.lapTiers:[stage.lapTiers[lap-1]]).filter((tier):tier is number=>Number.isInteger(tier)&&Number(tier)>0);
 if(CHAPTER4_LOOT.stages.includes(stage.id)&&(lap===undefined?CHAPTER4_LOOT.loot.some(x=>x.t10):CHAPTER4_LOOT.loot[lap-1]?.t10))tiers.push(10);
 return [...new Set(tiers)].sort((a,b)=>a-b);
}
export const CHAPTER4_T10_TEXT='一週目 T9；二、三週目 T9 裝備分別有 1%、3% 升為 T10（每場／每日各最多 1 件）；四至六週目全部 T10。節慶司儀抽獎一至三週目 T9、四至六週目 T10。';
export function chapter4LapLootText(lap:number):string{
 const r=CHAPTER4_LOOT.loot[lap-1];if(!r)return '';
 return '掉落 T'+r.tier+(r.t10?'，每件 '+percent(r.t10.p)+' 升為 T10（每場／日各最多 '+r.t10.perRun+'／'+r.t10.perDay+' 件）':'')+'。品質：擲 '+r.q.rolls+' 次，每次 '+percent(r.q.up)+' 升級，史詩 '+percent(r.q.leg)+' 升傳說；進階精煉材料 ×'+CHAPTER4_LOOT.advancedMaterialMultiplier[lap-1]+'；怪量 ×'+CHAPTER4_LOOT.count.c4_juperos[lap-1]+'。';
}
export function chapter4GearTierText(stage:Stage,lap:number,filter:string):string{
 const tiers=stageEquipmentTiers(stage,lap).filter(t=>filter==='all'||String(t)===filter);
 const p=CHAPTER4_LOOT.loot[lap-1]?.t10?.p;
 return '四章 '+tiers.map(t=>'T'+t+(t===10&&p?'（'+percent(p)+'）':'')).join('／');
}
export const gearVersionKey=(x:GearTierOption)=>x.enhanced?'c4:10:6':(x.raid?'raid:':'normal:')+x.tier+(x.raid&&x.difficulty?':'+x.difficulty:'');
export const gearVersionLabel=(x:GearTierOption)=>x.enhanced?'T10・第四章強化（理論）':(x.raid?'副本 ':'')+'T'+x.tier+(x.raid?'・'+(raidGearDifficulty(x.difficulty)?.name??'普通'):'');
export const gearVersionSuffix=(x:GearTierOption)=>x.enhanced?CHAPTER4_ENHANCED.suffix:x.raid?'・副本T'+x.tier+(raidGearDifficulty(x.difficulty)?.suffix??''):'・T'+x.tier;
export function expandGearVersions(options:GearTierOption[],difficulty='all'):GearTierOption[]{
 return options.flatMap(option=>{
  if(!option.raid)return difficulty==='all'?[option]:[];
  const variants=[{tier:option.tier,raid:true},...GEAR_DIFFICULTIES.map(d=>({tier:option.tier,raid:true,difficulty:d.id}))];
  return difficulty==='all'?variants:variants.filter(v=>String('difficulty' in v?v.difficulty:0)===difficulty);
 });
}
export function gearSetPieceEligible(set:{tier?:number|null;pieces:Array<Array<{id:number}>>},itemId:number,option:GearTierOption):boolean{
 return set.pieces.some(slot=>slot.some(piece=>piece.id===itemId))&&option.tier>=(set.tier??0);
}
