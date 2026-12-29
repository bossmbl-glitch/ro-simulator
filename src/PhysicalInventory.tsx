import {ObservedSwapForm} from './ObservedSwapForm';
import {ObservedSocket} from './ObservedSocket';
import {unknownPhysical} from './observed-socket';
import {useState} from 'react';
import {actualCardTotals,type InventoryLedger,type InventoryPreview} from './inventory-ledger';
import {physicalObservation} from './physical-inventory';
import {commitManualInventory,previewManualInventory,type ManualInventoryJournal} from './manual-inventory';

type Options=ReadonlyMap<string,{name:string;version:string}>;
function Summary({state,options}:{state:InventoryLedger;options:Options}){
 const totals=actualCardTotals(state);
 return <>
  <ul>{Object.entries(state.occupied).map(([socket,{ownerId,cardKey}])=>
   <li key={socket}>角色 {ownerId} · 實體孔位 {socket} · {options.get(cardKey)?.name}（{cardKey}）</li>)}</ul>
  <ul>{Object.entries(totals).filter(([,n])=>n>0).map(([key,n])=>{
   const bag=state.bag[key]??0;
   return <li key={key}>{options.get(key)?.name}（{key}）未插 {bag} ＋ 實體已插 {n-bag} ＝ 總持有 {n}</li>;
  })}</ul>
 </>;
}

export function PhysicalInventory({journal,options,onCommit}:{journal:ManualInventoryJournal;options:Options;onCommit:(next:ManualInventoryJournal)=>void}){
 const {state}=journal;
 const unknown=unknownPhysical(state,options);
 const [text,setText]=useState(''),[message,setMessage]=useState('');
 const [checked,setChecked]=useState<InventoryLedger>();
 const [preview,setPreview]=useState<InventoryPreview>();
 const pending=checked===state&&preview;
 function prepare(){
  try{
   const keys=new Set(options.keys());
   const op=physicalObservation(text,state,keys,checked===state);
   setPreview(previewManualInventory(journal,{id:crypto.randomUUID(),at:new Date().toISOString(),operations:[op]},keys));
   setMessage('');
  }catch(error){setPreview(undefined);setMessage(error instanceof Error?error.message:'無法核對資料。');}
 }
 function save(){
  if(!pending)return;
  try{
   onCommit(commitManualInventory(journal,pending,new Set(options.keys())));
   setPreview(undefined);setChecked(undefined);setText('');setMessage('');
  }catch{setMessage('對帳未保存，請核對存檔後重試。');}
 }
 return <details className="loadout-section" style={{overflowWrap:'anywhere'}}>
  <summary>實體卡片占用對帳</summary>
  <section aria-label="實體卡片占用對帳">
   <p>同一份卡冊只登記一次。模擬角色、四武器方案不列入。只記錄觀察結果，不執行遊戲插卸或推定返還。</p>
   {state.reconciliationRequired?<>
    <p>總持有待核對。請逐筆比對遊戲未插卡冊，數量不符先在庫存表修正。未列出的版本視為未插 0 張。</p>
    <ul>{Object.entries(state.bag).filter(([,n])=>n>0).map(([key,n])=>
     <li key={key}>{options.get(key)?.name??'未知版本'}（{key}）未插 {n} 張</li>)}</ul>
    <p>每行填角色 ID、實體孔位 ID、卡片版本 ID，以逗號分隔。孔位用裝備實例編號加孔號，跨角色不得重複。留空表示已確認沒有實體插卡。</p>
    <label>實體占用清單<textarea aria-label="實體占用清單" rows={3} style={{width:'100%',boxSizing:'border-box'}}
     placeholder="角色A,披肩001:1,4678:0:6" value={text}
     onChange={e=>{setText(e.target.value);setChecked(undefined);setPreview(undefined);setMessage('');}}/></label>
    <label><input type="checkbox" checked={checked===state} onChange={e=>{
     setChecked(e.target.checked?state:undefined);setPreview(undefined);setMessage('');
    }}/>已逐筆確認未插卡冊張數及全部實體孔位</label>
    <button type="button" disabled={checked!==state||!!pending} onClick={prepare}>預覽實體對帳</button>
    {pending&&<>
     <p>預覽 · 實體占用 {Object.keys(pending.after.occupied).length} 孔，未插卡冊數量不變。後續相依交易會阻止撤銷。</p>
     <Summary state={pending.after} options={options}/>
     <button type="button" onClick={save}>確認保存實體對帳</button>
     <button type="button" onClick={()=>{setChecked(undefined);setPreview(undefined);setMessage('');}}>取消實體對帳</button>
    </>}
    {message&&<p role="alert">{message}</p>}
   </>:<>
    <p>僅含已登記的實體占用。可在庫存異動歷史撤銷無相依交易的對帳。</p>
    <Summary state={state} options={options}/>
    {unknown.length?<p role="alert">原始版本待查，保留歷史並暫停插卸：{unknown.join('、')}</p>:
     <><ObservedSocket journal={journal} options={options} onCommit={onCommit}/>
     <ObservedSwapForm journal={journal} options={options} onCommit={onCommit}/></>}
   </>}
  </section>
 </details>;
}
