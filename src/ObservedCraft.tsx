import {useState} from 'react';
import {isObservedCraft,observedAscensionOutput,type ObservedCraft as Observation} from './observed-craft.ts';
import {isObservedCraftSocket,type ObservedCraftSocket} from './observed-craft-socket.ts';
import {unknownPhysical} from './observed-socket.ts';
import {previewManualInventory,commitManualInventory,type ManualInventoryJournal,type IncomeOption} from './manual-inventory.ts';
import type {InventoryLedger,InventoryPreview} from './inventory-ledger.ts';

const integer=(input:string)=>/^\d+$/.test(input)&&Number.isSafeInteger(Number(input))?Number(input):NaN;
export function ObservedCraft({journal,options,onCommit}:{journal:ManualInventoryJournal;options:readonly IncomeOption[];onCommit:(j:ManualInventoryJournal)=>void}){
 const [open,setOpen]=useState(false),[source,setSource]=useState(''),[consumed,setConsumed]=useState(''),[produced,setProduced]=useState(''),[fee,setFee]=useState('');
 const [confirmedState,setConfirmedState]=useState<InventoryLedger|null>(null),[id,setId]=useState(()=>crypto.randomUUID()),[preview,setPreview]=useState<InventoryPreview|null>(null),[message,setMessage]=useState('');
 const [insert,setInsert]=useState(false),[owner,setOwner]=useState(''),[socket,setSocket]=useState(''),[sourceAfter,setSourceAfter]=useState(''),[outputAfter,setOutputAfter]=useState('');
 const confirmed=confirmedState===journal.state;
 const byKey=open?new Map(options.map(o=>[o.key,o])):new Map<string,IncomeOption>();
 const output=observedAscensionOutput(source),eligible=Object.keys(journal.state.bag).filter(key=>(journal.state.bag[key]??0)>0&&byKey.has(key)&&byKey.has(observedAscensionOutput(key)??''));
 const craft:Observation={kind:'observe-craft',sourceKey:source,outputKey:output??'',consumed:integer(consumed),produced:integer(produced),fee:fee===''?null:integer(fee),confirmed:true};
 const known=new Set(byKey.keys());
 const physicalReady=!journal.state.reconciliationRequired&&!unknownPhysical(journal.state,known).length;
 const request:Observation|ObservedCraftSocket=insert?{...craft,kind:'observe-craft-socket',
  ownerId:owner.trim(),socketId:socket.trim(),sourceBefore:journal.state.bag[source]??0,sourceAfter:integer(sourceAfter),
  outputBefore:journal.state.bag[output??'']??0,outputAfter:integer(outputAfter)}:craft;
 const valid=confirmed&&eligible.includes(source)&&!!output&&byKey.has(output)&&
  (request.kind==='observe-craft-socket'?physicalReady&&!!request.ownerId&&!!request.socketId&&isObservedCraftSocket(request):isObservedCraft(request));
 const duplicate=journal.state.history.some(row=>row.id===id);
 const label=(key:string)=>byKey.get(key)?.name??key;
 function invalidate(){setPreview(null);setConfirmedState(null);setMessage('');}
 function prepare(){
  if(!valid||duplicate)return;
  try{setPreview(previewManualInventory(journal,{id,at:new Date().toISOString(),operations:[request]},insert?known:undefined));setMessage('請核對材料與成品卡冊，以及已選的實體孔位前後差異，再確認登記。');}
  catch(error){setPreview(null);setMessage('無法登記：卡冊材料不足或資料無效。請先核對實際遊戲卡冊。'+(insert&&error instanceof Error?' '+error.message:''));}
 }
 return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>已完成的實際合成登記</summary>
  {open&&<section aria-label="實際合成卡冊登記">
   <p>只記錄你在遊戲已完成的同卡單階升階。手填實際消耗、收到張數及選填點數，不從模型推定配方、不執行遊戲合成、不計入模擬插卡。請先核對真實卡冊數量。可選擇同時登記一張已完成的成品插入原本空的實體孔位；不支援孔內直接升階、換卡、卸卡或損耗。</p>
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
   <label className="loadout-check"><input type="checkbox" checked={insert} onChange={e=>{setInsert(e.target.checked);invalidate();}}/>同時登記一張成品已插入原本空的實體孔位</label>
   {insert&&<section aria-label="已完成合成與實體插卡">
    {!physicalReady&&<p role="alert">請先完成實體卡片占用對帳並確認所有版本，才能同時登記。</p>}
    <p>實際遊戲空孔已插入合成成品；必須由同一觀察確認卡冊與實體孔位。不會更改模擬配裝或推定遊戲合成規則。</p>
    <div className="loadout-fields">
     <label>實際角色 ID<input aria-label="合成插卡角色 ID" value={owner} onChange={e=>{setOwner(e.target.value);invalidate();}}/></label>
     <label>原本空的實體孔位 ID<input aria-label="合成插卡實體孔位 ID" value={socket} onChange={e=>{setSocket(e.target.value);invalidate();}}/></label>
     <label>材料卡冊張數（前 {request.kind==='observe-craft-socket'?request.sourceBefore:0}，確認後值）<input aria-label="合成插卡材料卡冊後值" type="number" min={0} step={1} inputMode="numeric" value={sourceAfter} onChange={e=>{setSourceAfter(e.target.value);invalidate();}}/></label>
     <label>成品未插卡冊張數（前 {request.kind==='observe-craft-socket'?request.outputBefore:0}，確認後值）<input aria-label="合成插卡成品卡冊後值" type="number" min={0} step={1} inputMode="numeric" value={outputAfter} onChange={e=>{setOutputAfter(e.target.value);invalidate();}}/></label>
    </div>
    {request.kind==='observe-craft-socket'&&!isObservedCraftSocket(request)&&<p>請輸入合法前後張數：材料減去實際消耗；成品未插張數增加實際收到量再減去一張已插卡。</p>}
   </section>}
   <label className="loadout-check"><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmedState(e.target.checked?journal.state:null);setPreview(null);}}/>我已在遊戲完成這次升階，並核對材料來自卡冊及實際收到成品數量。{insert?'已核對原空孔插入一張成品、實際角色與孔位 ID，及材料/成品最終卡冊張數。':''}</label>
   <p>本次登記編號：{id}。{duplicate?'此編號已登記，不會重複入帳。':''}</p>
   <button type="button" onClick={()=>{setId(crypto.randomUUID());setPreview(null);setConfirmedState(null);setMessage('已建立新登記，請核對另一次實際合成。');}}>開始新合成登記</button>
   <button type="button" disabled={!valid||duplicate} onClick={prepare}>預覽實際合成</button>
   {preview&&<section aria-label="實際合成異動預覽">
    <ul>{preview.changes.flatMap(change=>change.resource==='bag'?[<li key={'bag:'+change.key}>{label(change.key)}（{change.key}）：{change.before} → {change.after}</li>]:
     change.resource==='socket'&&change.after?[<li key={'socket:'+change.key}>實際角色 {change.after.ownerId} · {change.key}：空孔 → {label(change.after.cardKey)}（{change.after.cardKey}）</li>]:[])}</ul>
    {request.kind==='observe-craft-socket'&&request.outputBefore===request.outputAfter&&<p>成品未插卡冊維持 {request.outputAfter} 張（收到一張後，已插入一張）。</p>}
    <p>實際支付點數：{request.fee===null?'未記錄':request.fee.toLocaleString('zh-TW')}；僅作交易備註，不調整點數餘額。</p>
    <button type="button" disabled={duplicate||!valid} onClick={()=>{
     try{onCommit(commitManualInventory(journal,preview,insert?known:undefined));setPreview(null);setConfirmedState(null);setMessage(insert?'實際合成與實體插卡已整筆登記；本機已保存，雲端仍待同步。':'實際合成已登記；本機已保存，雲端仍待同步。');}
     catch(error){setMessage(String(error));}
    }}>確認登記已完成合成</button>
    <button type="button" onClick={()=>{setPreview(null);setMessage('已取消，卡冊未變。');}}>取消合成預覽</button>
   </section>}
   {message&&<p role="status">{message}</p>}
  </section>}
 </details>;
}
