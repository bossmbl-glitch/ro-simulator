/** Static fallback in the HANS 2026-12-06 public client, not live server fee/eligibility settings. */
export const RAID_FUSION_SOURCE = {
  asset: 'main-BNOcv2PN.hzf33897c1.js',
  sha256: 'ab495e39dcd6ff32daccee00caf4bdd0575896c156d38728a057931f6feacfd5',
  verifiedAt: '2026-12-06',
} as const;

export const RAID_FUSION_PREVIEW = {
  mvp: {label: '首領卡', base: 4.2, levels: [8.4, 14.28, 21.42, 27.846, 33.432]},
  mini: {label: '精英卡', base: 4.2, levels: [8.4, 12.6, 16.8]},
} as const;
export type RaidFusionKind = keyof typeof RAID_FUSION_PREVIEW;

export function getRaidFusionPreview(kind: RaidFusionKind, level: number) {
  const {base, levels} = RAID_FUSION_PREVIEW[kind];
  if (!Number.isInteger(level) || level < 1 || level > levels.length) return null;
  const baseMultiplier = levels[level - 1];
  return {baseMultiplier, unenhancedRatio: baseMultiplier / base};
}
