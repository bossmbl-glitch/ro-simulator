import {useState} from 'react';
import {isObservedCraft,observedAscensionOutput,type ObservedCraft as Observation} from './observed-craft.ts';
import {previewManualInventory,commitManualInventory,type ManualInventoryJournal,type IncomeOption} from './manual-inventory.ts';
import type {InventoryPreview} from './inventory-ledger.ts';

const integer=(input:string)=>/^\d+$/.test(input)&&Number.isSafeInteger(Number(input))?Number(input):NaN;
export function ObservedCraft({journal,options,onCommit}:{journal:ManualInventoryJournal;options:readonly IncomeOption[];onCommit:(j:ManualInventoryJournal)=>void}){
 const [open,setOpen]=useState(false),[source,setSource]=useState(''),[consumed,setConsumed]=useState(''),[produced,setProduced]=useState(''),[fee,setFee]=useState('');
 const [confirmed,setConfirmed]=useState(false),[id,setId]=useState(()=>crypto.randomUUID()),[preview,setPreview]=useState<InventoryPreview|null>(null),[message,setMessage]=useState('');
 const byKey=open?new Map(options.map(o=>[o.key,o])):new Map<string,IncomeOption>();
 const output=observedAscensionOutput(source),eligible=Object.keys(journal.state.bag).filter(key=>(journal.state.bag[key]??0)>0&&byKey.has(key)&&byKey.has(observedAscensionOutput(key)??''));
 const request:Observation={kind:'observe-craft',sourceKey:source,outputKey:output??'',consumed:integer(consumed),produced:integer(produced),fee:fee===''?null:integer(fee),confirmed:true};
 const valid=confirmed&&eligible.includes(source)&&!!output&&byKey.has(output)&&isObservedCraft(request);
 const duplicate=journal.state.history.some(row=>row.id===id);
 const label=(key:string)=>byKey.get(key)?.name??key;
 function invalidate(){setPreview(null);setConfirmed(false);setMessage('');}
 function prepare(){
  if(!valid||duplicate)return;
  try{setPreview(previewManualInventory(journal,{id,at:new Date().toISOString(),operations:[request]}));setMessage('請核對材料與成品的卡冊前後數量，再確認登記。');}
  catch{setPreview(null);setMessage('無法登記：卡冊材料不足或資料無效。請先核對實際遊戲卡冊。');}
 }
 return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>已完成的實際合成登記</summary>
  {open&&<section aria-label="實際合成卡冊登記">
   <p>只記錄你在遊戲已完成的同卡單階升階。手填實際消耗、收到張數及選填點數，不從模型推定配方、不執行遊戲合成、不計入模擬插卡。請先核對真實卡冊數量；實體插卸及跨角色占用尚待核實。</p>
   {!eligible.length&&<p>沒有可核對前後階級且已有材料的卡冊版本。</p>}
   <div className="loadout-fields">
    <label>材料版本<select aria-label="合成材料版本" value={source} onChange={e=>{setSource(e.target.value);invalidate();}}>
     <option value="">選擇卡冊材料</option>{eligible.map(key=><option key={key} value={key}>{label(key)}（{key} · 卡冊 {journal.state.bag[key]} 張）</option>)}
    </select></label>
    <p>成品版本：{output&&byKey.has(output)?label(output)+'（'+output+'）':'待選擇材料'}</p>
    <label>實際消耗張數<input aria-label="實際合成消耗張數" type="number" min={1} step={1} inputMode="numeric" value={consumed} onChange={e=>{setConsumed(e.target.value);invalidate();}}/></label>
    <label>實際收到張數<input aria-label="實際合成收到張數" type="number" min={1} step={1} inputMode="numeric" value={produced} onChange={e=>{setProduced(e.target.value);invalidate();}}/></label>
    <label>實際支付點數（選填）<input aria-label="實際合成支付點數" type="number" min={0} step={1} inputMode="numeric" value={fee} onChange={e=>{setFee(e.target.value);invalidate();}} placeholder="未記錄"/></label>
   </div>
   <label className="loadout-check"><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setPreview(null);}}/>我已在遊戲完成這次升階，並核對材料來自卡冊及實際收到成品數量。</label>
   <p>本次登記編號：{id}。{duplicate?'此編號已登記，不會重複入帳。':''}</p>
   <button type="button" onClick={()=>{setId(crypto.randomUUID());setPreview(null);setConfirmed(false);setMessage('已建立新登記，請核對另一次實際合成。');}}>開始新合成登記</button>
   <button type="button" disabled={!valid||duplicate} onClick={prepare}>預覽實際合成</button>
   {preview&&<section aria-label="實際合成異動預覽">
    <ul>{preview.changes.flatMap(change=>change.resource==='bag'?[<li key={change.key}>{label(change.key)}（{change.key}）：{change.before} → {change.after}</li>]:[])}</ul>
    <p>實際支付點數：{request.fee===null?'未記錄':request.fee.toLocaleString('zh-TW')}；僅作交易備註，不調整點數餘額。</p>
    <button type="button" disabled={duplicate||!valid} onClick={()=>{
     try{onCommit(commitManualInventory(journal,preview));setPreview(null);setConfirmed(false);setMessage('實際合成已登記；本機已保存，雲端仍待同步。');}
     catch(error){setMessage(String(error));}
    }}>確認登記已完成合成</button>
    <button type="button" onClick={()=>{setPreview(null);setMessage('已取消，卡冊未變。');}}>取消合成預覽</button>
   </section>}
   {message&&<p role="status">{message}</p>}
  </section>}
 </details>;
}
