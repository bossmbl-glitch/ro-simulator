import data from './data/hans-equipment-difficulty.json' with {type:'json'};
import {CHAPTER4_LIVE} from './chapter4-live.ts';
import type {GearTierOption} from './tier.ts';
import {PLAYER_OBSERVED_GEAR_LABELS} from './owner-observed-t11.ts';
import type {Stage} from './types';

export const GEAR_DIFFICULTY_SOURCE={...data,version:CHAPTER4_LIVE.version,chapter4:CHAPTER4_LIVE.chapter4,chapter5:CHAPTER4_LIVE.chapter5};
export const CHAPTER4_LOOT=CHAPTER4_LIVE.chapter4;
export const CHAPTER4_ENHANCED=CHAPTER4_LOOT.enhanced;
export const CHAPTER5_LOOT=CHAPTER4_LIVE.chapter5;
export const CHAPTER5_ENHANCED=CHAPTER5_LOOT.enhanced;
export const BOUNDLESS_ENHANCED=data.boundless;
export const isBoundlessStage=(stageId:string)=>BOUNDLESS_ENHANCED.stages.includes(stageId);
export const GEAR_DIFFICULTIES=data.difficulty;
export const raidGearDifficulty=(id?:number)=>GEAR_DIFFICULTIES.find(d=>d.id===id);
const enhancedInfo=(option:GearTierOption)=>option.enhancedChapter===60?BOUNDLESS_ENHANCED:option.enhancedChapter===5?CHAPTER5_ENHANCED:CHAPTER4_ENHANCED;
export const gearDifficultyMultiplier=(option?:GearTierOption)=>option?.enhanced?enhancedInfo(option).multiplier:option?.raid?raidGearDifficulty(option.difficulty)?.multiplier??1:1;
// Enhanced preview follows the rg=1 branch used by the client for its special suffix.
export const gearEffectiveTier=(option:GearTierOption)=>option.tier+(option.raid||option.enhanced?1:0);
export const CHAPTER4_ENHANCED_PREVIEW:GearTierOption={tier:10,raid:false,enhanced:true,enhancedChapter:4};
export const CHAPTER5_ENHANCED_PREVIEW:GearTierOption={tier:10,raid:false,enhanced:true,enhancedChapter:5};
export const BOUNDLESS_ENHANCED_PREVIEW:GearTierOption={tier:10,raid:false,enhanced:true,enhancedChapter:60};
export const CHAPTER4_ENHANCED_TEXT='第四章強化 T10：五／六週目公告有機會強化，設定機率 0.25%／0.5%，整件 ×1.08、額外詞綴 ×1.3。當前客戶端開關關閉，實際取得待確認。';
export const isChapter5Festival=(stageId:string)=>stageId.startsWith('c5f_');
export const CHAPTER5_FESTIVAL_T10_TEXT='第五章節慶關卡六個週目皆掉落 T10 裝備；四週目起，撿取裝備於伺服器認領後有機會升級為「T10・第五章」，機率由伺服器設定。';
export const CHAPTER5_T10_TEXT='第五章六個週目皆掉落 T10 裝備，撿取裝備於伺服器認領後有小機率升級為「T10・第五章」（有效 Tier 11、整件 ×1.08、額外詞綴 ×1.3，每日件數上限與機率由伺服器設定，未開放時遊戲會顯示「目前沒有開放」）。第五章專屬套裝「沙之王朝套裝」僅採計「T10・第五章」精良品。';
export const CHAPTER5_ENHANCED_TEXT='T10・第五章（T11 級精良品）：撿取的第五章裝備由伺服器認領後有機會升級，整件 ×1.08、額外詞綴 ×1.3、有效 Tier 11，機率與每日上限依伺服器即時設定為準；「沙之王朝套裝」僅計算此精良品。';
const percent=(p:number)=>Number((100*p).toFixed(4))+'%';
export function stageEquipmentTiers(stage:Stage,lap?:number):number[]{
 const tiers=(lap===undefined?stage.lapTiers:[stage.lapTiers[lap-1]]).filter((tier):tier is number=>Number.isInteger(tier)&&Number(tier)>0);
 if(CHAPTER4_LOOT.stages.includes(stage.id)&&!isChapter4FestivalStage(stage.id)&&(lap===undefined?CHAPTER4_LOOT.loot.some(x=>x.t10):CHAPTER4_LOOT.loot[lap-1]?.t10))tiers.push(10);
 return [...new Set(tiers)].sort((a,b)=>a-b);
}
export const CHAPTER4_FESTIVAL_STAGES:readonly string[]=(CHAPTER4_LIVE as {festStages?:string[]}).festStages??['c4f_dongzhi','c4f_newyear'];
export const isChapter4FestivalStage=(stageId:string)=>CHAPTER4_FESTIVAL_STAGES.includes(stageId);
export const CHAPTER4_T10_TEXT='一週目 T9；二、三週目 T9 裝備分別有 1%、3% 升為 T10（每場／每日各最多 1 件）；四至六週目全部 T10。第四章節慶關卡（冬至、新年）一至三週目純 T9、四至六週目純 T10（無升階與強化版），MVP 與闖入 Boss 會掉落各關專屬節慶卡（伺服器擲骰、寄至信箱），通關另累積獨立節慶點數至節慶司儀抽獎（裝備一至三週目 T9、四至六週目 T10，冬至與新年獎池各有小機率抽到對應的 2 張專屬卡）。';
export function chapter4LapLootText(lap:number,stageId?:string):string{
 if(stageId&&isChapter4FestivalStage(stageId)){
  const fest=(CHAPTER4_LIVE as {festivalLoot?:Array<{tier:number;quality:{rolls:number;upgrade:number;legendary:number}}>}).festivalLoot?.[lap-1];
  const r=CHAPTER4_LOOT.loot[lap-1];
  const tier=fest?.tier??(lap<=3?9:10);
  const rolls=fest?.quality.rolls??r?.q.rolls;
  const up=fest?.quality.upgrade??r?.q.up;
  const leg=fest?.quality.legendary??r?.q.leg;
  if(rolls===undefined||up===undefined||leg===undefined)return '';
  const countList=(CHAPTER4_LOOT.count as Record<string,number[]>)[stageId]??CHAPTER4_LOOT.count.c4_juperos;
  return '節慶關卡掉落 T'+tier+'（無 T10 升階與第四章強化版；戰力門檻由伺服器判定；伺服器開放時，MVP 與闖入 Boss 掉落該關專屬節慶卡並擲骰寄至信箱，通關另累積獨立節慶點數至節慶司儀抽獎，獎池含 2 張對應專屬卡）。品質：擲 '+rolls+' 次，每次 '+percent(up)+' 升級，史詩 '+percent(leg)+' 升傳說；進階精煉材料 ×'+CHAPTER4_LOOT.advancedMaterialMultiplier[lap-1]+'；怪量 ×'+countList[lap-1]+'。';
 }
 const r=CHAPTER4_LOOT.loot[lap-1];if(!r)return '';
 return '掉落 T'+r.tier+(r.t10?'，每件 '+percent(r.t10.p)+' 升為 T10（每場／日各最多 '+r.t10.perRun+'／'+r.t10.perDay+' 件）':'')+'。品質：擲 '+r.q.rolls+' 次，每次 '+percent(r.q.up)+' 升級，史詩 '+percent(r.q.leg)+' 升傳說；進階精煉材料 ×'+CHAPTER4_LOOT.advancedMaterialMultiplier[lap-1]+'；怪量 ×'+CHAPTER4_LOOT.count.c4_juperos[lap-1]+'。';
}
export function chapter5LapLootText(lap:number,stageId?:string):string{
 const tier=CHAPTER5_LOOT.tiers[lap-1]??10;
 const countList=stageId?(CHAPTER5_LOOT.count as Record<string,number[]>)[stageId]:undefined;
 const baseCount=countList?.[lap-1]??1;
 const mapK=stageId?(CHAPTER5_LOOT.mapK as Record<string,number>)[stageId]??1:1;
 const effectiveCount=Number((baseCount*mapK).toFixed(4));
 const countDesc=mapK!==1?`怪量 ×${effectiveCount}（週目 ×${baseCount} × 地圖 ×${mapK}）`:`怪量 ×${effectiveCount}`;
 return `掉落 T${tier}（撿取後於伺服器認領有機會升級為「T10・第五章」，機率與每日上限由伺服器設定）；進階精煉材料 ×${CHAPTER5_LOOT.advancedMaterialMultiplier}；${countDesc}。`;
}
export function chapter5StageMechanics(stageId:string):string[]{
 const stages=CHAPTER5_LOOT.bossMechanics.stages as Record<string,{mech:string;duo:{ids:string[];heal:number;r:number}|null}>;
 const text=CHAPTER5_LOOT.bossMechanics.text as Record<string,string>;
 const info=stages[stageId];
 if(!info)return [];
 const stripEn=(s:string)=>s.split(/\s+\[[A-Z]/)[0].split(/\s+The twin bosses/)[0].trim();
 const lines:string[]=[];
 if(text[info.mech])lines.push(stripEn(text[info.mech]));
 if(info.duo&&text.duo)lines.push(stripEn(text.duo).replace('{p}',String(Number((info.duo.heal*100).toFixed(2)))));
 return lines;
}
export function chapter4GearTierText(stage:Stage,lap:number,filter:string):string{
 const tiers=stageEquipmentTiers(stage,lap).filter(t=>filter==='all'||String(t)===filter);
 const p=isChapter4FestivalStage(stage.id)?undefined:CHAPTER4_LOOT.loot[lap-1]?.t10?.p;
 return (isChapter4FestivalStage(stage.id)?'四章節慶 ':'四章 ')+tiers.map(t=>'T'+t+(t===10&&p?'（'+percent(p)+'）':'')).join('／');
}
export const gearVersionKey=(x:GearTierOption)=>x.t11?(x.t11==='gacha'?'gacha:11':x.t11==='mythic'?'gacha:11:6':'raid:11:6'):x.observedT11??(x.enhanced?(x.enhancedChapter===60?'bd1:10:6':x.enhancedChapter===5?'c5:10:6':'c4:10:6'):(x.raid?'raid:':'normal:')+x.tier+(x.raid&&x.difficulty?':'+x.difficulty:''));
export const gearVersionLabel=(x:GearTierOption)=>x.t11?(x.t11==='gacha'?'轉蛋 T11':x.t11==='mythic'?'轉蛋神話 T11・地獄Ⅴ':'副本 T11・地獄Ⅴ'):x.observedT11?PLAYER_OBSERVED_GEAR_LABELS[x.observedT11]:x.hell5?'副本 T'+x.tier+'・地獄Ⅴ':x.enhanced?(x.enhancedChapter===60?BOUNDLESS_ENHANCED.name+'（精良品）':x.enhancedChapter===5?'T10・第五章（精良品）':'T10・第四章強化（理論）'):(x.raid?'副本 ':'')+'T'+x.tier+(x.raid?'・'+(raidGearDifficulty(x.difficulty)?.name??'普通'):'');
export const gearVersionSuffix=(x:GearTierOption)=>x.t11?'・'+gearVersionLabel(x):x.observedT11?'・'+PLAYER_OBSERVED_GEAR_LABELS[x.observedT11]:x.hell5?'・副本T'+x.tier+'・地獄Ⅴ':x.enhanced?enhancedInfo(x).suffix:x.raid?'・副本T'+x.tier+(raidGearDifficulty(x.difficulty)?.suffix??''):'・T'+x.tier;
// 地獄Ⅴ是掉落來源，擲骰沿用地獄Ⅳ；王掉落的 T11 另計。
export const raidRollDifficulty=(id:string)=>id==='6'?'5':id;
export function expandGearVersions(options:GearTierOption[],difficulty='all'):GearTierOption[]{
 return options.flatMap(option=>{
  if(option.observedT11)return difficulty==='all'?[option]:[];
  if(option.hell5)return difficulty==='all'||difficulty==='6'?[option]:[];
  if(!option.raid)return difficulty==='all'?[option]:[];
  const variants=[{tier:option.tier,raid:true},...GEAR_DIFFICULTIES.map(d=>({tier:option.tier,raid:true,difficulty:d.id}))];
  return difficulty==='all'?variants:variants.filter(v=>String('difficulty' in v?v.difficulty:0)===raidRollDifficulty(difficulty));
 });
}
export function gearSetPieceEligible(set:{tier?:number|null;needT11?:boolean;boundless?:boolean;needH5?:boolean;pieces:Array<Array<{id:number}>>},itemId:number,option:GearTierOption):boolean{
 if(option.observedT11||option.t11)return false;
 if(!set.pieces.some(slot=>slot.some(piece=>piece.id===itemId)))return false;
 if(set.needH5)return Boolean(option.hell5&&option.tier===10);
 if(set.boundless)return Boolean(option.enhanced&&option.enhancedChapter===60);
 if(set.needT11)return Boolean(option.enhanced&&option.enhancedChapter===5);
 return option.tier>=(set.tier??0);
}
