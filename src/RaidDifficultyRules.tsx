import './raid-rules.css';
import rules from './data/hans-raids.json';
import {formatPrice} from './format-price';
const R=rules.difficultyRules;
const yi=(n:number)=>n.toLocaleString('zh-TW')+' 億';
export function RaidDifficultyRules({hard}:{hard:{bossHpYi:number[];minutes:number;dailyNormal:number}}) {
 return <details className="stage-lap-note raid-difficulty-rules"><summary>惡夢／地獄難度規則</summary>
  <div className="table-scroll"><table>
   <thead><tr><th>難度</th><th>王血（固定）</th><th>小怪與精英血</th><th>怪物傷害</th><th>全隊倒地上限</th></tr></thead>
   <tbody>{R.names.map((name,i)=><tr key={name}><th scope="row">{name}</th><td>{yi(hard.bossHpYi[i])}</td><td>×{R.minionHp[i]}</td><td>×{R.damage[i]}</td><td>{R.wipeCap[i]}</td></tr>)}</tbody>
  </table></div>
  <p>惡夢以上時限 {hard.minutes} 分鐘；普通每日 {hard.dailyNormal} 次。{R.dailyNote}</p>
  <p>入場費：首次通關前免費；惡夢 ×{R.feeMultiplier.nightmare}、地獄以上 ×{R.feeMultiplier.hell}（一場最多 {formatPrice(R.feeMultiplier.maxFee)} 點）。{R.unlock}{R.firstDrop}</p>
  <p className="raid-detail-meta">來源：遊戲內遠征副本管理員視窗（{R.verifiedAt}）。</p>
 </details>;
}
