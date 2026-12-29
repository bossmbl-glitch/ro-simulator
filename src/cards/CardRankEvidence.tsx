import type {Card,LapRules,Stage} from '../types';
import {cardRankEvidence} from '../card-rank-evidence';

const rankLabel={normal:'一般',mini:'小王',mvp:'王卡',hidden:'隱藏王'} as const;
const display=(v:number|null)=>v===null?'—':v.toLocaleString('zh-TW',{maximumFractionDigits:4});
/** Explicit, view-only evidence. Do not change the hero title, GS or recipes. */
export function CardRankEvidence({card,rules,stages,lap,plus}:{card:Card;rules:LapRules;stages:ReadonlyMap<string,Stage>;lap:number;plus:number}){
 const e=cardRankEvidence(card,rules,stages,lap,plus);
 if(!e)return null;
 return <details className="combat-details card-rank-evidence">
  <summary>分級來源待核（怪物、GS 保底、合成分開）</summary>
  <dl>
   <div><dt>登錄怪物分類</dt><dd>{rankLabel[e.monsterRank]}</dd></div>
   <div><dt>登錄 GS 保底分類</dt><dd>{e.registeredGsFloorRank===null?'未登錄（模型回退：'+rankLabel[e.effectiveGsFloorRank]+'）':rankLabel[e.registeredGsFloorRank]}；所選階保底 {e.selectedBossFloor===null?'無獨立王卡保底':display(e.selectedBossFloor)+' GS（非最終GS）'}</dd></div>
   <div><dt>圖鑑分類／合成分級</dt><dd>{rankLabel[e.quickFilterRank]}／{rankLabel[e.fusionTier]}</dd></div>
   <div><dt>C4C 倍率組</dt><dd>{e.multiplierClass??'待核'}；所選效果倍率 ×{display(e.selectedMultiplier)}</dd></div>
   <div><dt>Jerry 升階配方</dt><dd>{rankLabel[e.jerryRecipeTier]}；{e.fusable?'模型最高 +'+e.maxPlus:'模型不能合成'}{e.plus5Cost&&'；+5 累計 '+display(e.plus5Cost.cards)+' 張改⁵／'+display(e.plus5Cost.fee)+' 點'}</dd></div>
  </dl>
  <p>{e.sourceNote}</p>
  <p>HANS 歷史費率 ×{display(e.historicalHansFeeMultiplier)}{e.historicalHansFeePending?'（待核）':''} 不套用 Jerry {e.ascensionAnnouncement} ＋N 配方。分級用途不同；維持現有模型，不代表同版遊戲已確認。GS 仍按原公式試算。</p>
 </details>;
}
