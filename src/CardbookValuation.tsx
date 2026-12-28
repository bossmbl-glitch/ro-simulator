import {useMemo,useState} from 'react';
import {cardbookValuation} from './cardbook-valuation';
import {observedCardPrice} from './card-trade-prices';
import type {ManualInventoryJournal} from './manual-inventory';
import type {CardOption} from './card-loadout';
const pageSize=15;
const fmt=(value:number)=>value.toLocaleString('zh-TW',{maximumFractionDigits:1});
const sourceNames={manual:'自填成交均價',average:'歷史成交均價',reported:'玩家回報',listing:'歷史最低掛價（限記錄張數）',unknown:'價格待核'};
const reasons={version:'此版本未能核對',unpriced:'沒有同版本價格', 'listing-limit':'超過已記錄掛價數量'};
export function CardbookValuation({journal,options,manualPrices}:{journal:ManualInventoryJournal|null;options:readonly CardOption[];manualPrices:Readonly<Record<string,number>>}){
 const [open,setOpen]=useState(false),[page,setPage]=useState(0),[unknownOnly,setUnknownOnly]=useState(false);
 const names=useMemo(()=>open?new Map(options.map(o=>[o.key,o.name])):undefined,[open,options]);
 const result=useMemo(()=>{
  if(!open||!names||!journal)return undefined;
  try{return cardbookValuation(journal.state.bag,new Set(names.keys()),manualPrices,observedCardPrice)}catch{return null}
 },[open,journal,names,manualPrices]);
 const rows=result?.rows.filter(row=>!unknownOnly||row.unknown>0)??[];
 const pages=Math.max(1,Math.ceil(rows.length/pageSize)),visible=Math.min(page,pages-1);
 return <details className="loadout-section cardbook-valuation" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>卡冊參考估值</summary>
  {open&&<section aria-label="卡冊參考估值">
   <p>只估已記錄卡冊張數，不把模擬插卡、四武器方案或升階需求計入額外資產。採同版本自填成交均價優先，其次既有歷史成交均價、玩家回報、最低掛價；僅作點數參考，不是即時成交價或可售金額。最低掛價只涵蓋該筆記錄張數，不外推；未知不拿其他階級或估算底價補值。</p>
   {!journal?<p role="alert">實際卡冊紀錄無法核對，暫不估值。</p>:result===null?<p role="alert">價格或數量無法核對，暫不顯示估值。</p>:result&&<>
    <dl className="loadout-inventory-totals" aria-label="卡冊估值總計">
     <div><dt>已涵蓋參考小計</dt><dd data-cardbook-value={result.knownAmount??'unknown'}>{result.knownAmount===null?'未確認':fmt(result.knownAmount)+' 點'}</dd></div>
     <div><dt>價格涵蓋</dt><dd>{fmt(result.coveredCards)}／{fmt(result.totalCards)} 張</dd></div>
     <div><dt>未涵蓋</dt><dd>{fmt(result.unknownCards)} 張</dd></div>
    </dl>
    {result.unknownCards>0&&<p>仍有未取得可核對參考價格的張數，完整估值未知。</p>}
    {result.totalCards===0?<p>卡冊沒有非零張數的記錄。</p>:<>
     <label className="loadout-check"><input type="checkbox" checked={unknownOnly} onChange={e=>{setUnknownOnly(e.target.checked);setPage(0);}}/>只看未涵蓋張數</label>
     <ul aria-label="各卡片版本參考估值" style={{overflowWrap:'anywhere'}}>{rows.slice(visible*pageSize,(visible+1)*pageSize).map(row=><li key={row.key} data-valuation-key={row.key}>
      <details><summary>{names?.get(row.key)??row.key} · {fmt(row.count)} 張 · {row.amount===null?'金額未確認':fmt(row.amount)+' 點'}{row.unknown>0?'（部分或全部未涵蓋）':''}</summary>
       <p>版本 ID：{row.key} · {sourceNames[row.source]}{row.date?' · '+row.date:''} {row.unit!==null?' · '+fmt(row.unit)+' 點／張':''}</p>
       <p>涵蓋 {fmt(row.covered)} 張，未涵蓋 {fmt(row.unknown)} 張。{row.reason&&reasons[row.reason]+'。'}</p>
      </details>
     </li>)}</ul>
     <p>共 {rows.length} 種版本 · 第 {visible+1}／{pages} 頁</p>
     <div className="loadout-summary-actions"><button type="button" disabled={visible===0} onClick={()=>setPage(visible-1)}>上一頁估值</button><button type="button" disabled={visible+1>=pages} onClick={()=>setPage(visible+1)}>下一頁估值</button></div>
    </>}
   </>}
  </section>}
 </details>;
}
