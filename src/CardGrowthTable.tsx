import {FUSION_LEVELS,levelMultiplier} from './card-fusion';

const tiers = ['normal','mini','mvp'] as const;
const ratio = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:3});

export function CardGrowthTable() {
 return <table className="combat-table" aria-label="以改⁵為基準的合成倍率">
  <thead><tr><th scope="col">等級</th><th scope="col">一般卡</th><th scope="col">小王卡</th><th scope="col">MVP／隱藏王</th></tr></thead>
  <tbody>{FUSION_LEVELS.map((label,level)=><tr key={label}>
   <th scope="row">{level ? '改⁵＋'+level : label}</th>
   {tiers.map(tier=><td key={tier}>×{ratio.format(levelMultiplier(tier,level)/levelMultiplier(tier,0))}</td>)}
  </tr>)}</tbody>
 </table>;
}
