import fusion from './data/hans-card-fusion.json' with {type:'json'};
import {chapter4CardMultiplier} from './chapter4-live.ts';
// HANS V0.15.1 2026-11-25, audited RO_CARDFLOOR and soul lap generation.
export const RAID_GS_RULES:Readonly<Record<number,{rank:'mvp'|'mini';coefficient:number}>>={
 4143:{rank:'mvp',coefficient:7},4145:{rank:'mvp',coefficient:4.9},
 4456:{rank:'mvp',coefficient:4.2},4533:{rank:'mini',coefficient:1.4},
 4534:{rank:'mvp',coefficient:4.2},4601:{rank:'mvp',coefficient:2.8},
 4603:{rank:'mini',coefficient:1.12},4980:{rank:'mvp',coefficient:1.26},
 4981:{rank:'mini',coefficient:1.15},4982:{rank:'mini',coefficient:1.68},
 4983:{rank:'mvp',coefficient:1.96},4984:{rank:'mini',coefficient:3.5},
 4985:{rank:'mvp',coefficient:5.6},4986:{rank:'mini',coefficient:2.8},
 4987:{rank:'mini',coefficient:1.75},
};
export const RAID_GS_MIN_COEFFICIENT=3.5;
export const RAID_GS_EXTRA_MULTIPLIER=1.2;
// Osiris effect multiplier = lap; GS = rounded base raw GS × (1 + .3 × (lap-1)).
export const CARD_PER_LAP_IDS:ReadonlySet<number>=new Set([4144]);
export const PER_LAP_GS_INCREMENT=.3;
/** 俄塞里斯 4144 改⁵＋1 的戰力：2026-12-07 遊戲內卡片詳情截圖實測 240 GS（8 次復活、單次傷害 8 倍）。＋2 以上沒有實測，不顯示。 */
export const OSIRIS_PLUS1_GS=240;

/** ・改⁵＋1～＋5 效果倍率（相對卡片原值）。依卡片分級不同：一般／小王／王卡／隱藏王；伺服器合成設定 V0.18.8（2026-12-01）。V0.19.2 客戶端將四張隱藏王卡歸入 MVP 倍率組。GS 換算屬試算，未與遊戲內分數逐張比對。 */
export const PLUS_LEVELS=5;
type PlusTier='normal'|'mini'|'mvp'|'hidden';
function plusTier(cardId:number):PlusTier{
 return fusion.tiers.hidden.includes(cardId)?'hidden':fusion.tiers.mvp.includes(cardId)?'mvp':fusion.tiers.mini.includes(cardId)?'mini':'normal';
}
/** 該卡最高能合成到的 ＋N（一般／小王 ＋3，王卡／隱藏王 ＋5）。 */
export function plusLimit(cardId:number):number{
 if(fusion.notFusable.includes(cardId))return 0;
 const overrides:Readonly<Record<string,number>>=fusion.plus.maxId;
 return overrides[cardId]??fusion.plus.maxBy[plusTier(cardId)];
}
export function plusMultiplier(cardId:number,plus:number):number{
 // 歐西里斯：客戶端 PL 表，改⁵＋N 的效果倍率為 6+2N（每升一級多 2 次滿血復活，12/6 公告已確認可合成）。
 if(cardId===4144)return 6+2*plus;
 return chapter4CardMultiplier(cardId,7+plus)??fusion.multipliers[plusTier(cardId)][plus-1];
}
