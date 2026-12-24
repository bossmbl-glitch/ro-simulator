import type {CardOption} from './card-loadout.ts';
import {cardRankOf,isHeroCard} from './card-quick-filters.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {stageChapterLabels} from './stage-chapter.ts';
import type {Stage} from './types.ts';
import fusionData from './data/hans-card-fusion.json' with {type:'json'};

const hiddenBosses = new Set<number>(fusionData.tiers.hidden);
export const inventoryCategoryNames = {level:'等級',kind:'卡種',slot:'部位',source:'來源'} as const;
export type InventoryCategory = keyof typeof inventoryCategoryNames;
export const inventoryCategories = Object.keys(inventoryCategoryNames) as InventoryCategory[];
export const orderedInventoryCategories:Record<InventoryCategory,readonly string[]> = {
 level:['原卡','改1','改2','改3','改4','改5','改⁵＋N','副本',...RAID_DIFFICULTIES.slice(1).map(difficulty=>difficulty.name),'待辨識'],
 kind:['一般','小王','MVP','隱藏王','英雄卡','待辨識'],
 slot:['武器','盔甲','盾牌','披肩','鞋子','頭飾','飾品','部位未確認'],
 source:[...Object.values(stageChapterLabels),'副本','世界王','活動','來源未確認'],
};
const rankNames = {normal:'一般',mini:'小王',mvp:'MVP'};

export function inventoryCardCategories(option:CardOption|undefined,stages:ReadonlyMap<string,Stage>,slotLabel:string) {
 if (!option) return {level:['待辨識'],kind:['待辨識'],slot:[slotLabel],source:['來源未確認']};
 const {card,lap,plus} = option;
 const difficulty = RAID_DIFFICULTIES.find(entry=>entry.id===card.raidDifficulty);
 const level = card.raidVariant ? difficulty?.id ? difficulty.name : '副本' : plus ? '改⁵＋N' :
  lap===1 ? '原卡' : lap ? '改'+(lap-1) : '待辨識';
 const kind = [hiddenBosses.has(card.id%1_000_000) ? '隱藏王' : rankNames[cardRankOf(card)]];
 if (isHeroCard(card.id)) kind.push('英雄卡');
 const sources = new Set<string>();
 for (const source of card.sources) {
  if (source.verificationState!=='official') continue;
  if (source.sourceType==='raid') sources.add('副本');
  if (source.sourceType==='event') sources.add(/世界王/.test(source.detail ?? '') ? '世界王' : '活動');
  for (const ref of source.stageRefs) {
   if (!ref.verified) continue;
   const stage = stages.get(ref.stageId);
   if (stage?.chapter) sources.add(stageChapterLabels[stage.chapter]);
   if (stage?.season) sources.add('活動');
  }
 }
 return {level:[level],kind,slot:[slotLabel],source:sources.size ? [...sources] : ['來源未確認']};
}
