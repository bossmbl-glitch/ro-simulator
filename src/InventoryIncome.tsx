import {useMemo,useState} from 'react';
import {parseIncome,previewManualInventory,commitManualInventory} from './manual-inventory.ts';
import type {ManualInventoryJournal,IncomeOption} from './manual-inventory.ts';
import {isUndoReceipt,type InventoryPreview} from './inventory-ledger.ts';
import {InventoryIncomeStatistics} from './InventoryIncomeStatistics';
import {ObservedCraft} from './ObservedCraft';
import {isObservedCraft} from './observed-craft';
import {isObservedCraftSocket} from './observed-craft-socket';
export function InventoryIncome({journal,options,onCommit}:{journal:ManualInventoryJournal|null;options:readonly IncomeOption[];onCommit:(j:ManualInventoryJournal)=>void}){
 const [text,setText]=useState(''),[batchId,setBatchId]=useState<string>(()=>crypto.randomUUID()),[preview,setPreview]=useState<InventoryPreview|null>(null),[message,setMessage]=useState('');
 const parsed=useMemo(()=>parseIncome(text,options),[text,options]);
 function prepare(){
  if(!journal||!parsed.valid)return;
  if(journal.state.history.some(row=>row.id===batchId)){setMessage('批次編號已使用，未重複入帳。');setPreview(null);return;}
  try{setPreview(previewManualInventory(journal,{id:batchId,at:new Date().toISOString(),operations:[{kind:'income',counts:parsed.counts}]}));setMessage('請核對增量與結果，再確認入帳。');}catch(error){setMessage(String(error));}
 }
 return <details className="loadout-section inventory-income">
  <summary>單次收入／批次預覽與歷史</summary>
  <p>只支援單次增量，不把累計截圖當新增。每行「卡名,版本,張數」或「卡片版本ID,數量」；同批重複列會合併，名稱歧義請改用ID。可先修改文字再預覽。</p>
  {!journal?<p role="alert">庫存或歷史資料不完整，已停用入帳；請先保存原始資料並還原有效備份。</p>:<>
   <label>批次編號<input aria-label="收入批次編號" value={batchId} onChange={e=>{setBatchId(e.target.value);setPreview(null);}}/></label>
   <button type="button" onClick={()=>{setBatchId(crypto.randomUUID());setPreview(null);setMessage('已建立新批次；同內容可作為另一次收入，請確認不是重送。');}}>開始新收入批次</button>
   <label>單次收入文字<textarea aria-label="單次收入文字" rows={4} value={text} placeholder="4678:0:6,19" onChange={e=>{setText(e.target.value);setPreview(null);}}/></label>
   {parsed.rows.length>0&&<ul>{parsed.rows.map(row=><li key={row.line}>第{row.line}行：{row.token}，{row.count??'數量格式錯誤'} — {({matched:'已匹配',ambiguous:'多版本，請修正',unknown:'找不到，請修正',invalid:'數量不合法'})[row.status]}{row.status==='ambiguous'&&<small> {row.candidates.map(c=>c.key).join('／')}</small>}</li>)}</ul>}
   <button type="button" disabled={!parsed.valid||!batchId.trim()} onClick={prepare}>預覽收入</button>
   {preview&&<div aria-label="收入異動預覽"><ul>{preview.changes.flatMap(change=>change.resource==='bag'?[<li key={change.key}>{change.key}：{change.before} → {change.after}</li>]:[])}</ul><button type="button" onClick={()=>{
    try{onCommit(commitManualInventory(journal,preview));setPreview(null);setText('');setMessage('已確認收入；本機已保存，雲端仍待同步。');}catch(error){setMessage(String(error));}
   }}>確認收入入帳</button><button type="button" onClick={()=>{setPreview(null);setMessage('已取消，庫存未變。');}}>取消收入預覽</button></div>}
   <ObservedCraft journal={journal} options={options} onCommit={onCommit}/>
   <p>僅登記已完成且親自核對的合成，以及對帳後觀察到的插卸與換卡。自動配方扣料、返還與共享規則未核實，仍停用。模擬配裝不扣卡冊。</p>
   <InventoryIncomeStatistics journal={journal} options={options}/>
   <details><summary>庫存異動歷史（{journal.state.history.length}）</summary><ul>{journal.state.history.map(row=>{const craft=JSON.parse(row.signature).request?.operations?.[0];return <li key={row.id}>{new Date(row.at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})}　{row.id}{craft?.kind==='observe-swap'&&<span> · {craft.ownerId} 批次換卡</span>}{craft?.kind==='observe-socket'&&<span> · {craft.ownerId} 孔位 {craft.socketId} · {craft.before??'空孔'} → {craft.after??'空孔'}</span>}{craft?.kind==='reconcile'&&<span> · 實體占用初次對帳</span>}{isObservedCraft(craft)&&<span> · 已完成合成登記（實際支付點數：{craft.fee===null?'未記錄':craft.fee.toLocaleString('zh-TW')}）</span>}{isObservedCraftSocket(craft)&&<span> · 已完成合成及實體插卡登記（實際支付點數：{craft.fee===null?'未記錄':craft.fee.toLocaleString('zh-TW')}）</span>}<ul>{row.changes.flatMap(change=>change.resource==='bag'?[<li key={change.key}>{options.find(o=>o.key===change.key)?.name??change.key}（{change.key}）：{change.before} → {change.after}（{change.after-change.before>=0?'+':''}{change.after-change.before}）</li>]:change.resource==='socket'?[<li key={'socket:'+change.key}>實體孔位 {change.key} · {change.before&&change.after&&change.before.cardKey+' → '}{change.after?change.after.ownerId+' / '+change.after.cardKey:'撤回登記'}</li>]:[])}</ul>　{row.reversedBy?'已撤銷':isUndoReceipt(row)?'撤銷紀錄':!row.changes.length?'無數量變更':<button type="button" onClick={()=>{
    try{const next=previewManualInventory(journal,{id:crypto.randomUUID(),at:new Date().toISOString(),undo:row.id});onCommit(commitManualInventory(journal,next));setPreview(null);setMessage('已整筆撤銷；相依後續異動會阻止撤銷。');}catch(error){setMessage(String(error));}
   }}>撤銷此筆</button>}</li>})}</ul></details>
  </>}
  {message&&<p role="status">{message}</p>}
 </details>;
}
