import {useMemo,useState} from 'react';
import {summarizeIncome,type IncomePeriod} from './income-statistics';
import type {ManualInventoryJournal,IncomeOption} from './manual-inventory';

const pageSize=12;
export function InventoryIncomeStatistics({journal,options}:{journal:ManualInventoryJournal;options:readonly IncomeOption[]}){
 const [open,setOpen]=useState(false),[period,setPeriod]=useState<IncomePeriod>('day'),[page,setPage]=useState(0);
 const result=useMemo(()=>{
  if(!open)return undefined;
  try{return summarizeIncome(journal.state.history,period)}catch{return null}
 },[open,period,journal.state.history]);
 const names=useMemo(()=>open?new Map(options.map(o=>[o.key,o.name])):null,[open,options]);
 const totalPages=Math.max(1,Math.ceil((result?.rows.length??0)/pageSize)),visiblePage=Math.min(page,totalPages-1);
 const show=(n:number)=>n.toLocaleString('zh-TW');
 return <details className="loadout-section" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>單次收入日／週／月統計</summary>
  {open&&<section aria-label="單次收入統計">
   <p>依台灣時間的原始入帳日期統計（週一至週日），只計尚有效的單次收入增量；撤銷回扣原日期，不把手動修正、初始庫存、累計截圖或模擬插卡當成收入。這不是實際掉落時間或金額。</p>
   <div className="loadout-fields"><label>統計週期<select aria-label="收入統計週期" value={period} onChange={e=>{setPeriod(e.target.value as IncomePeriod);setPage(0);}}>
    <option value="day">日</option><option value="week">週</option><option value="month">月</option>
   </select></label></div>
   {result===null?<p role="alert">收入紀錄無法核對或數量超出安全範圍，暫不提供統計；原紀錄未變。</p>:result&&<>
    <p aria-label="收入統計總計">已確認 {show(result.totalBatches)} 批 · {show(result.totalCards)} 張；排除已撤銷 {show(result.reversedBatches)} 批、非單次收入或空白歷史 {show(result.excludedBatches)} 筆。</p>
    {!result.rows.length?<p>沒有可統計的單次收入；不代表遊戲沒有掉落。</p>:<>
     <ul style={{overflowWrap:'anywhere'}} aria-label="各期收入統計">{result.rows.slice(visiblePage*pageSize,(visiblePage+1)*pageSize).map(row=><li key={row.key} data-income-period={row.key} data-income-cards={row.cards} data-income-batches={row.batches}>
      <details><summary>{row.label} · {show(row.batches)} 批／{show(row.cards)} 張 · {Object.keys(row.versions).length} 種版本</summary>
       <ul>{Object.entries(row.versions).sort(([a],[b])=>a.localeCompare(b)).map(([key,n])=><li key={key}>{names?.get(key)??key}（{key}）：{show(n)} 張</li>)}</ul>
      </details>
     </li>)}</ul>
     <p>共 {result.rows.length} 期 · 第 {visiblePage+1}／{totalPages} 頁</p>
     <div className="loadout-summary-actions"><button type="button" disabled={visiblePage===0} onClick={()=>setPage(visiblePage-1)}>上一頁收入</button>
      <button type="button" disabled={visiblePage+1>=totalPages} onClick={()=>setPage(visiblePage+1)}>下一頁收入</button></div>
    </>}
   </>}
  </section>}
 </details>;
}
