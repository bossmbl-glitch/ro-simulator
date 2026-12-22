import fusion from './data/hans-card-fusion.json' with {type:'json'};

/** Static fallback in the HANS 2026-12-07 public client, not live server fee/eligibility settings. */
export const RAID_FUSION_SOURCE = {
  asset: 'main-BNOcv2PN.hz8777eef7.js',
  sha256: 'db59c670f743960eae7b28f407f007150f9ae177f83648bc5b7b14c075ffd5e9',
  verifiedAt: '2026-12-07',
  /** In-game 卡片合成師 window, 2026-12-07: raid MVP up to +5, raid mini up to +3. */
} as const;

export const RAID_FUSION_PREVIEW = {
  mvp: {label: '首領卡', base: 4.2, levels: [8.4, 14.28, 21.42, 27.846, 33.432]},
  mini: {label: '精英卡', base: 4.2, levels: [8.4, 12.6, 16.8]},
} as const;
export type RaidFusionKind = keyof typeof RAID_FUSION_PREVIEW;

// Per output card, as shown by the in-game card synthesis NPC.
export const RAID_PLUS_FEES = fusion.plus.fees;
export const RAID_DIFFICULTY_FEES = {2:100000,3:200000,4:400000,5:600000,6:800000} as Readonly<Partial<Record<number,number>>>;
export const RAID_FUSION_COUNTS = {mvp:3,mini:5} as const;

export function getRaidFusionPreview(kind: RaidFusionKind, level: number) {
  const {base, levels} = RAID_FUSION_PREVIEW[kind];
  if (!Number.isInteger(level) || level < 1 || level > levels.length) return null;
  const baseMultiplier = levels[level - 1];
  return {baseMultiplier, unenhancedRatio: baseMultiplier / base};
}
