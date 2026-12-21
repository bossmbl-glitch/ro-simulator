// HANS 客戶端：每級精煉增加的倍率（+1～+10），累加後為 1 + 合計；武器與防具相同。
export const REFINE_STEPS = [.04, .04, .04, .04, .06, .06, .06, .12, .12, .12] as const;
// HANS 客戶端升星：每星 ×1.05，最多 ★10，與精煉倍率相乘。
export const STAR_STEP = 1.05;
export const MAX_STARS = 10;

export function refineMultiplier(level: number) {
  const capped = Math.max(0, Math.min(REFINE_STEPS.length, level));
  return 1 + REFINE_STEPS.slice(0, capped).reduce((sum, step) => sum + step, 0);
}

export function starMultiplier(stars: number) {
  return STAR_STEP ** Math.max(0, Math.min(MAX_STARS, stars));
}
