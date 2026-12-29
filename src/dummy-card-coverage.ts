import type {CardOption} from './card-loadout.ts';
import {cardAbilityDetails,abilityTriggers,cardSets,cardSetEffect,chapterSets,HERO_BASE_CARD} from './card-abilities.ts';
import {cardAbilityLevel} from './raid-difficulties.ts';
import {cardAbilities} from './card-combat-score.ts';
import {dummyCardAbility} from './dummy-v2-engine.ts';
import {excludedEffects} from './dummy-v2-status.ts';

export type CoverageStatus='modeled-partial'|'missing'|'support';
const reasons:Readonly<Record<number,string>>={
 4357:'斬殺的傷害、血量判定與死亡事件須核對；不能套用另一張低血增傷卡。',
 4363:'聖母之祈涉及保護／存活條件；目前木樁不模擬角色死亡或復活。',
 4994:'爆竹驅年機率、爆炸傷害及賀歲套裝交互仍待同版驗證。',
 4988:'開場庇護屬存活／護盾效果；不是可直接相加的 DPS。',
 4995:'賀歲紅包涉及定時、機率或資源等條件；不能先猜傷害換算。',
 4144:'重生之怒須復活事件；目前固定 HP 木樁無死亡／復活。',
 4996:'不死之心的存活條件及冰霜新星套裝連鎖未完整接入。',
 4403:'超頻影響特效或裝備的頻率／冷卻；不可直接當額外傷害。',
 4407:'英靈審判本體未建模；夢魘套裝標記部分由已接入的搭檔模型處理。',
 4991:'魔王降臨與魔王之血的觸發、機率及彈射條件未完整接入。',
 4145:'別西卜冷卻效果不是直接傷害；固定命中間隔不自動套用冷卻縮短。',
};
export function cardCoverage(card:CardOption,cardStep:number){
 const id=card.card.id%cardStep,base=HERO_BASE_CARD[id]??id;
 const level=cardAbilityLevel(card.card.raidVariant?7:card.lap??6,card.card.raidDifficulty,card.plus,!!card.card.raidVariant);
 const detail=cardAbilityDetails[id];
 const model=dummyCardAbility(card,cardStep);
 const excluded=excludedEffects(id,card.special);
 const status:CoverageStatus=model?'modeled-partial':excluded.support&&!excluded.unknown?'support':'missing';
 const reason=model?'現有 v2 模型有此特效入口；模型條件與實際遊戲尚未完整驗證。未建模的交互、輔助或存活效果不當作零。':
   status==='support'?'輔助開場技能選擇，與直接傷害分開；固定命中木樁不模擬選技。':
   reasons[id]??'只有圖鑑文字／參數，尚缺完整同版觸發、傷害基準或交互證據；不加入傷害排名。';
 return {id,base,level,status,reason,trigger:detail?.trigger?abilityTriggers[detail.trigger]:'條件待核',
  model:model?.effect,params:cardAbilities[id]?.levels[level-1]??null};
}
export type EffectGroup={id:number;base:number;versions:CardOption[];defaultCard:CardOption};
export function effectGroups(options:readonly CardOption[],cardStep:number):EffectGroup[]{
 const groups=new Map<number,CardOption[]>();
 for(const card of options){
  if(!card.special.length)continue;
  const id=card.card.id%cardStep;const list=groups.get(id)??[];
  if(!list.some(other=>other.key===card.key))list.push(card);
  groups.set(id,list);
 }
 return [...groups].map(([id,versions])=>({id,base:HERO_BASE_CARD[id]??id,versions,
  defaultCard:versions.find(v=>v.lap===6&&!v.plus&&!v.card.raidVariant)??versions[0]}))
  .sort((a,b)=>a.defaultCard.card.name.localeCompare(b.defaultCard.card.name,'zh-TW'));
}
type GroupSet={id:string;name:string;members:number[];tiers:number[];text:string;alias?:Record<string,number>;need?:Record<string,number>;pairs?:number[][];pairsAny?:string[][];byRegion?:Record<string,number[]>;boundless?:boolean;region?:string};
type SetCoverage={id:string;name:string;kind:'group'|'pair';members:number[];equipped:number[];count:number;unit:string;tiers:number[];eligible:number[];
 description:string;status:CoverageStatus;reason:string};
/** Exact observed membership only. No duplicate slots, fuzzy alias or new formula. */
export function setCoverage(equippedCards:readonly CardOption[],cardStep:number):SetCoverage[]{
 const ids=new Set(equippedCards.map(c=>c.card.id%cardStep));
 const counts=(set:GroupSet)=>{
  const equipped=set.members.filter(id=>ids.has(id));
  if(set.pairsAny&&set.byRegion){
   const pairCount=set.pairsAny.filter(pair=>pair.every(region=>set.byRegion![region]?.some(id=>ids.has(id)))).length;
   return {equipped,count:pairCount,unit:'配對',eligible:pairCount?set.tiers:[]};
  }
  if(set.pairs){
   const count=set.pairs.filter(pair=>pair.every(id=>ids.has(id))).length;
   return {equipped,count,unit:'對',eligible:set.tiers.filter(tier=>tier<=count)};
  }
  const count=new Set(equipped.map(id=>set.alias?.[id]??id)).size;
  return {equipped,count,unit:'件',eligible:set.tiers.filter(tier=>tier<=count&&(!set.need?.[tier]||ids.has(set.need[tier])))};
 };
 const groupRows: SetCoverage[]=(chapterSets as unknown as GroupSet[]).map(set=>({id:set.id,name:set.name,kind:'group',
  members:set.members,...counts(set),tiers:set.tiers,description:set.text,status:'missing',
  reason:'已核對圖鑑會員／件數或配對；完整套裝觸發尚未建模，不加入 DPS。'+(set.boundless?'另有無際篇章場景限制，固定木樁未判定。':'')}));
 const partial:Record<number,string>={
  4485:'模型部分接入標記持續時間與標記增傷；來源版本及其他效果待驗。',
  4487:'模型部分接入焰王火柱及伊芙莉特燃燒倍率；實戰刷新規則待驗。',
  4488:'模型部分接入亡魂數量上限；死亡印記召喚未模擬。',
  4993:'模型部分接入冬至／狼嚎的時間增傷及範圍；實戰共用冷卻待驗。',
 };
 const pairRows:SetCoverage[]=cardSets.map(set=>{
  const members=[set.sealed,set.partner],equipped=members.filter(id=>ids.has(id));
  const sealed=equippedCards.find(c=>c.card.id%cardStep===set.sealed);
  const level=sealed?cardCoverage(sealed,cardStep).level:1;
  return {id:'K'+set.sealed,name:set.name,kind:'pair',members,equipped,count:equipped.length,unit:'件',tiers:[2],eligible:equipped.length===2?[2]:[],
   description:(sealed?'目前裝配階級：':'基礎能力 Lv.1 參照：')+(cardSetEffect(set.sealed,level)??'套裝係數資料待核。'),
   status:partial[set.sealed]?'modeled-partial':'missing',reason:partial[set.sealed]??'雙卡套裝成員可核對，完整機制未建模；不另外加入 DPS。'};
 });
 return [...groupRows,...pairRows];
}
