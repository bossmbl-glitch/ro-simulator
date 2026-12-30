import {numericDirection} from './semantic-number';
import {useState,useMemo} from 'react';
import {jobBalanceRows,soloTableChanges} from './job-balance-version';
import type {LapRules} from './types';
const text=(n:number|null)=>n===null?'未登錄／待核':n.toLocaleString('zh-TW',{maximumFractionDigits:5});
export function JobBalanceComparison({jobs,savedJob}:{jobs:LapRules['jobs'];savedJob?:string}){
 const [open,setOpen]=useState(false),[job,setJob]=useState(savedJob&&jobs.some(j=>j.id===savedJob)?savedJob:'guillotine_cross');
 const rows=useMemo(()=>open?jobBalanceRows(job):[],[open,job]),changes=useMemo(()=>open?soloTableChanges():[],[open]);
 const label=(key:string)=>jobs.find(j=>j.id===key)?.name??key;
 return <details className="loadout-stat-baseline" onToggle={e=>setOpen(e.currentTarget.open)}>
 <summary>職業／技能倍率來源版本差異（HANS 公開資料）</summary>
 {open&&<section aria-label="職業倍率來源差異">
 <p>舊專案歷史 HANS 來源（職業倍率 v0.18.0、首領倍率另版）與 12/29 公開 SHA 3bd9cc2d… 的登錄表比較。未核定新版號、伺服器適用性或 Jerry 規則；沒有獨立驗證實際戰鬥倍率、缺失值不以零或 1 補上。只讀參考，不套用到角色存檔或公式。</p>
 <p>ES 登錄表（歷史來源稱單人倍率）共 {changes.length} 筆不同或新增登錄。其他已重疊的 M、ER、K、B、S 值維持一致。</p>
 <div className="equipment-comparison-scroll"><table aria-label="ES 登錄差異"><thead><tr><th scope="col">職業</th><th scope="col">舊來源</th><th scope="col">12/29 HANS</th><th scope="col">數值差</th></tr></thead>
 <tbody>{changes.map(row=><tr key={row.id}><th scope="row">{label(row.id)}</th><td>{text(row.left)}</td><td>{text(row.right)}</td><td data-change={numericDirection(row.delta)}>{row.delta===null?'不可比較':text(row.delta)}</td></tr>)}</tbody></table></div>
 <label>查看職業倍率<select aria-label="職業倍率比較職業" value={job} onChange={e=>setJob(e.target.value)}>{jobs.map(j=><option key={j.id} value={j.id}>{j.name}</option>)}</select></label>
 <div className="equipment-comparison-scroll"><table aria-label="指定職業倍率差異"><thead><tr><th scope="col">登錄鍵</th><th scope="col">舊來源</th><th scope="col">12/29 HANS</th><th scope="col">差值</th></tr></thead><tbody>
 {rows.map(row=><tr key={row.key}><th scope="row">{row.label}</th><td>{text(row.left)} {row.oldSource&&<small>（{row.oldSource}）</small>}</td><td>{text(row.right)}</td><td data-change={numericDirection(row.delta)}>{row.delta===null?'不可比較':text(row.delta)}</td></tr>)}
 </tbody></table></div>
 <small>M、ER、ES 是原資料表鍵；K 的 0／1 為原版二元素登錄順序；B 普攻、S 首領。僅比較登錄值，不代表目前套用或實戰傷害。</small>
 </section>}
 </details>;
}
