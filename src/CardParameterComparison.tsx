import {numericDirection} from './semantic-number';
import {useState} from 'react';
import type {Card} from './types';
import {cardParameterCoverage,cardParameterCounts,cardParameterChanges,compareCardParameters} from './card-parameter-version';
const number=(n:number|null)=>n===null?'待核':n.toLocaleString('zh-TW',{maximumFractionDigits:6});
export function CardParameterComparison({cards,cardStep}:{cards:Card[];cardStep:number}){
 const [open,setOpen]=useState(false),[id,setId]=useState(4430),[level,setLevel]=useState(16);
 const name=(id:number)=>cards.find(c=>c.id%cardStep===id&&!c.raidVariant)?.name??cards.find(c=>c.id%cardStep===id)?.name??'卡片';
 const changed=open?cardParameterChanges.filter(row=>row.id===id):[];
 const rows=open?compareCardParameters(id,level):null;
 return <details className="loadout-stat-baseline" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>原39特效卡參數版本 A/B（HANS 公開來源）</summary>
  {open&&<section aria-label="卡片參數來源差異">
   <p>12/29 HANS 公開數值表 SHA 3bd9cc2d… 與既有專案基礎參數的核對。{cardParameterCounts.base} 類、含現有英雄變體 {cardParameterCounts.identities} 個精確 ID，{cardParameterCounts.levelRows} 筆等階資料；{cardParameterCounts.changedCards} 個 ID、{cardParameterCounts.changedFields} 個欄位值有差異。來源另有 {cardParameterCounts.outsideNewIds} 個新增登錄，不納入本次凍結範圍。</p>
   <p>數值為登錄參數，不是角色實際傷害、技能觸發、合法升階或 Jerry 遊戲版本。相同數值經比對才共用基礎；不改現行模型、卡冊或正式規則。</p>
   <label>精確卡片版本<select aria-label="參數比較卡片" value={id} onChange={e=>setId(+e.target.value)}>{cardParameterCoverage.map(key=><option key={key} value={key}>{name(key)}（#{key}）{cardParameterChanges.some(d=>d.id===key)?' · 有差異':''}</option>)}</select></label>
   <label>登錄參數階<select aria-label="卡片參數階" value={level} onChange={e=>setLevel(+e.target.value)}>{Array.from({length:22},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label>
   <p>{name(id)} #{id}：{changed.length?changed.length+' 個登錄值有差異':'22 階已核登錄數值相同；不表示實際觸發規則相同。'}</p>
   {!!changed.length&&<div className="equipment-comparison-scroll"><table aria-label="卡片全部參數差異"><thead><tr><th>階</th><th>參數</th><th>基礎</th><th>HANS 12/29</th></tr></thead><tbody>{changed.map(row=><tr key={row.level+':'+row.field}><td>{row.level}</td><th scope="row">{row.field}</th><td>{number(row.before)}</td><td>{number(row.after)}</td></tr>)}</tbody></table></div>}
   {!rows?<p>無法核對所選版本或基礎，未補代數值。</p>:<div className="equipment-comparison-scroll"><table aria-label="卡片指定階參數比較"><thead><tr><th>參數鍵</th><th>基礎</th><th>HANS 12/29</th><th>差值</th></tr></thead><tbody>{rows.map(row=><tr key={row.field}><th scope="row">{row.field}</th><td>{number(row.before)}</td><td>{number(row.after)}</td><td data-change={numericDirection(row.delta)}>{number(row.delta)}</td></tr>)}</tbody></table></div>}
   <small>階為資料表的 1–22 登錄索引，不直接等於任一張卡的強化級別。參數鍵按實際資料保留，無相同版遊戲證據不新增計算。</small>
  </section>}
 </details>
}
