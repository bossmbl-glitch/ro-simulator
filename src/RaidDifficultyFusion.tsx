import './raid-rules.css';
import {useState} from 'react';
import {CatalogSelect} from './cards/controls';
import {DIFFICULTY_CHAIN, difficultyFusionPlan} from './raid-difficulty-fusion';
import {feeMultiplier, feeMultiplierPending, formatFee} from './card-fusion';
import {PendingBadge} from './PendingBadge';
import type {DifficultyFusionKind} from './raid-difficulty-fusion';
import {formatPrice} from './format-price';

const number=new Intl.NumberFormat('zh-TW');
export function RaidDifficultyFusion({kind}:{kind:DifficultyFusionKind}) {
 const [from,setFrom]=useState(0);
 const targets=DIFFICULTY_CHAIN.map((_,i)=>i).filter(i=>i>from);
 const steps=difficultyFusionPlan(kind,0,DIFFICULTY_CHAIN.length-1)?.steps??[];
 return <section className="raid-difficulty-fusion" aria-label="難度卡合成">
  <h3>難度卡合成（卡片合成師）</h3>
  <CatalogSelect label="起點難度" value={String(from)} options={DIFFICULTY_CHAIN.slice(0,-1).map((name,i)=>[String(i),name] as const)} onChange={value=>setFrom(Number(value))}/>
  <div className="table-scroll"><table>
   <thead><tr><th>目標</th><th>效果（原卡）</th><th>需要{DIFFICULTY_CHAIN[from]}卡</th><th>手續費合計</th></tr></thead>
   <tbody>{targets.map(to=>{const plan=difficultyFusionPlan(kind,from,to);return plan&&<tr key={to}>
    <th scope="row">{DIFFICULTY_CHAIN[to]}</th><td>×{plan.multiplier}</td><td>{number.format(plan.cardsNeeded)} 張</td><td>{formatPrice(plan.totalFee)} 點</td></tr>})}</tbody>
  </table></div>
  <p className="raid-detail-meta">每次只升一級，{kind==='mvp'?'首領卡 3':'精英卡 5'} 張合 1 張；單次手續費依目標難度（{steps.map(step=>'→'+step.to+' '+formatFee(step.fee)).join('、')}），每合成 1 張收一次。地獄Ⅴ是最高級。來源：遊戲內卡片合成師視窗（2026-12-07）、V0.28.37 公告及 V0.28.40 合成預覽；{feeMultiplier(kind)!==1?'V0.27.0 起手續費依卡片分級套用倍率（'+(kind==='mvp'?'首領卡':'精英卡')+' ×'+feeMultiplier(kind)+'，原價見上述視窗）。':'V0.27.0 的合成費調整只降低一般卡，首領卡維持原價。'}{feeMultiplierPending(kind)&&<> <PendingBadge/> 倍率尚未在遊戲內核對。</>}</p>
 </section>;
}
