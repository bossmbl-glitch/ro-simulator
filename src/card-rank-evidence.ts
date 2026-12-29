/** Read-only registration evidence. Monster rank, GS floor rank, fusion tier
 * and C4C multiplier class are separate fields. Never normalize one to
 * another or change the actual scoring/fusion functions. */
import type {Card,LapRules,Stage} from './types.ts';
import {cardRankOf} from './card-quick-filters.ts';
import {fusionTier,jerryFusionTier,canFuse,levelCost,feeMultiplier,feeMultiplierPending} from './card-fusion.ts';
import {chapter4CardClass} from './chapter4-live.ts';
import {cardMultiplier,cardPlusLimit,cardPlusMultiplier} from './laps.ts';
import {jerryAscensionAnnouncement} from './jerry-card-ascension.ts';

export const CARD_RANK_REVIEW_IDS=Object.freeze([4687,4688,27298,27304] as const);
export type CardRankReviewId=typeof CARD_RANK_REVIEW_IDS[number];
const sources=Object.freeze({
 4687:'V0.28.31 匯入：怪物 bossRank=normal，GS保底沿用怪物欄；RO_CARDFLOOR CL=mini 列入合成小王組，C4C=c5_mini。',
 4688:'V0.28.31 匯入：怪物 bossRank=normal，GS保底沿用怪物欄；RO_CARDFLOOR CL=mini 列入合成小王組，C4C=c5_mini。',
 27298:'無際篇章匯入：怪物 bossRank=normal；RO_CARDFLOOR CL 與 C4C=bd1_mini 核對後，獨立設定 GS保底 mini。',
 27304:'無際篇章匯入：怪物 bossRank=normal；RO_CARDFLOOR CL 與 C4C=bd1_mini 核對後，獨立設定 GS保底 mini。'
} as const);
export const RANK_REVIEW_SOURCE=Object.freeze({
 candidateCommit:'e8abed067f84c8ce93a42c652f2ed5173190aa85',
 catalogSha256:'ea1b76e0aad2ab5fc9d1168b3142682ca8f5f251f571d214dae445afdfb9d1f9',
 fusionSha256:'2cfeb49864eccbe8f29bf97654b0b9372d52ea2e486599c7a990db1512b2dfff',
 c4cSha256:'15c54262ff955d4643e75944fc7683b95cff9417e775217425adaf96ac219fab',
 importScripts:Object.freeze(['scripts/import-hans-v02831.cjs','scripts/import-hans-bd1.cjs']),
 gameVerified:false as const
});
/** Intended for the exact audited ordinary catalog ID only: no raid offset,
 * base-ID normalization, inferred correction or overriding unknown ranks. */
export function cardRankEvidence(card:Card,rules:LapRules,stages?:ReadonlyMap<string,Stage>,lap=rules.max,plus=0){
 if(card.raidVariant||!CARD_RANK_REVIEW_IDS.includes(card.id as CardRankReviewId))return undefined;
 const id=card.id as CardRankReviewId,sourceTier=fusionTier(card),recipeTier=jerryFusionTier(card,stages),floorRank=card.gsFloorRank??card.bossRank;
 const validPlus=Number.isInteger(plus)&&plus>=0&&plus<=cardPlusLimit(card,rules);
 const validLap=Number.isInteger(lap)&&lap>=1&&lap<=rules.max;
 const selectedMultiplier=validPlus&&validLap?(plus?cardPlusMultiplier(card,rules,plus):cardMultiplier(card,rules,lap)):null;
 const floorBase=floorRank==='mini'||floorRank==='mvp'?rules.bossFloors[floorRank]:null;
 const fusable=canFuse(card),maxPlus=cardPlusLimit(card,rules);
 return Object.freeze({
  id,monsterRank:card.bossRank,registeredGsFloorRank:card.gsFloorRank??null,effectiveGsFloorRank:floorRank,
  quickFilterRank:cardRankOf(card),fusionTier:sourceTier,jerryRecipeTier:recipeTier,multiplierClass:chapter4CardClass(card.id)??null,
  selectedMultiplier,selectedBossFloor:floorBase!==null&&selectedMultiplier!==null?Math.round(floorBase*selectedMultiplier):null,
  fusable,maxPlus,baseMultiplier:cardMultiplier(card,rules,rules.max),
  plus5Multiplier:fusable&&maxPlus>=5?cardPlusMultiplier(card,rules,5):null,
  plus5Cost:fusable&&maxPlus>=5?Object.freeze(levelCost(5,recipeTier)):null,
  historicalHansFeeMultiplier:feeMultiplier(sourceTier),historicalHansFeePending:feeMultiplierPending(sourceTier),
  ascensionAnnouncement:jerryAscensionAnnouncement,sourceNote:sources[id],
  source:RANK_REVIEW_SOURCE,gameVerified:false as const
 });
}
