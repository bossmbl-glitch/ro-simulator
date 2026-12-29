import {useState} from 'react';
import type {InventoryLedger,InventoryPreview} from './inventory-ledger';
import {previewManualInventory,commitManualInventory,type ManualInventoryJournal} from './manual-inventory';
import {parseSwap,type ObservedSwap} from './observed-swap';

const empty={owner:'',slots:'',bag:''};
export function ObservedSwapForm({journal,options,onCommit}:{journal:ManualInventoryJournal;options:ReadonlyMap<string,{name:string}>;onCommit:(next:ManualInventoryJournal)=>void}){
 const [data,setData]=useState(empty),[error,setError]=useState('');
 const [checked,setChecked]=useState<InventoryLedger>();
 const [preview,setPreview]=useState<{op:ObservedSwap;transaction:InventoryPreview}>();
 const pending=checked===journal.state&&preview;
 function reset(){setChecked(undefined);setPreview(undefined);setError('');}
 function edit(key:keyof typeof data,value:string){reset();setData({...data,[key]:value});}
 function prepare(){
  if(checked!==journal.state)return;
  try{
   const op=parseSwap(data.owner,data.slots,data.bag);
   const transaction=previewManualInventory(journal,{id:crypto.randomUUID(),at:new Date().toISOString(),operations:[op]},new Set(options.keys()));
   setPreview({op,transaction});setError('');
  }catch(e){setError(e instanceof Error?e.message:'無法核對換卡。');}
 }
 function save(){
  if(!pending)return;
  try{
   onCommit(commitManualInventory(journal,pending.transaction,new Set(options.keys())));
   reset();setData(empty);
  }catch{setError('換卡未保存，請核對存檔後重試。');}
 }
 return <details><summary>登記已完成的批次換卡</summary>
  <section aria-label="批次換卡觀察">
   <p>僅登記同一實體角色已完成的換卡。每孔原有一張且換後仍有一張，各版本總持有不變。不支援損耗或跨角色移轉。</p>
   <div className="loadout-fields">
    <label>換卡角色 ID<input value={data.owner} onChange={e=>edit('owner',e.target.value)}/></label>
    <label>換卡孔位（每行填孔位 ID,舊卡版本 ID,新卡版本 ID）<textarea rows={4} value={data.slots} onChange={e=>edit('slots',e.target.value)}/></label>
    <label>未插卡冊（每行填版本 ID,前張數,後張數，含不變版本）<textarea rows={4} value={data.bag} onChange={e=>edit('bag',e.target.value)}/></label>
   </div>
   <label><input type="checkbox" checked={checked===journal.state} onChange={e=>{reset();if(e.target.checked)setChecked(journal.state);}}/>已逐孔核對遊戲中的換卡結果與各版本未插張數</label>
   <button type="button" disabled={checked!==journal.state||!!pending} onClick={prepare}>預覽整批換卡</button>
   {pending&&<>
    <p>角色 {pending.op.ownerId} · 實體占用差異</p>
    <ul>{pending.op.sockets.map(r=><li key={r.socketId}>{r.socketId} · {r.before} → {r.after}</li>)}</ul>
    <ul>{pending.op.counts.map(r=><li key={r.cardKey}>{options.get(r.cardKey)?.name}（{r.cardKey}）未插 {r.before} → {r.after}</li>)}</ul>
    <button type="button" onClick={save}>確認保存整批換卡</button>
    <button type="button" onClick={reset}>取消換卡預覽</button>
   </>}
   {error&&<p role="alert">{error}</p>}
  </section>
 </details>;
}
