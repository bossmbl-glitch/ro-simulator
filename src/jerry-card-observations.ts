import type {Card} from './types.ts';

/** 2026-12-29 Jerry ordinary raid item report. The HANS catalog still owns its
 * original registration, ×4.2 multiplier and raid floor; only the exact current
 * Jerry variant uses the reported ×3.5 effects. GS127 was observed in melee. */
export const JERRY_BEELZEBUB={id:6004145,multiplier:3.5,meleeGs:127} as const;
export function isJerryBeelzebub(card:Card){
 return card.id===JERRY_BEELZEBUB.id&&card.raidVariant===true&&card.raidDifficulty===0;
}
