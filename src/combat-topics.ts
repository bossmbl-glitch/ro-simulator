export const mainTopics = [
  ['戰鬥', [
    ['timing', '急速與冷卻'],
    ['cast', '詠唱速度'],
    ['formula', '傷害公式'],
    ['overflow', '溢出轉傷害'],
    ['terms', '詞條說明'],
  ]],
  ['掉落與養成', [
    ['discovery', '尋寶率與掉落'],
    ['boss-card-drop', '王卡掉落率計算機'],
    ['run-items', '寶箱道具圖鑑'],
    ['pets', '寵物圖鑑'],
    ['abilities', '卡片特殊能力'],
    ['reforge', '三轉洗鍊詞綴'],
    ['refine', '裝備強化'],
    ['worldboss', '世界王'],
  ]],
] as const;

export const moreTopics = [
  ['defense', '承傷與減傷'],
  ['geometry', '範圍與距離'],
  ['party', '組隊與掉落'],
  ['merge', '怪物合體'],
  ['recycler', '卡片回收員'],
  ['trading', '交易與拍賣'],
  ['newsys', '背包、傭兵與新系統'],
  ['cosmetics', '外觀與成就'],
  ['library', '圖書館速查'],
  ['experience', '經驗值計算'],
] as const;

export function legacyDestination(page: string | null, hash: string) {
  if (page === 'experience') return '?page=combat#experience';
  if (page === 'combat' && hash === '#gs') return '?page=cards&mode=gs';
  if (page === 'combat' && hash === '#sets') return '?page=sets';
  return null;
}
