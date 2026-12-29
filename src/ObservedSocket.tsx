import {useState} from 'react';
import type {InventoryLedger,InventoryPreview} from './inventory-ledger';
import {previewManualInventory,commitManualInventory,type ManualInventoryJournal} from './manual-inventory';

const count=(raw:string)=>/^\d+$/.test(raw)?Number(raw):NaN;
export function ObservedSocket({journal,options,onCommit}:{journal:ManualInventoryJournal;options:ReadonlyMap<string,{name:string}>;onCommit:(next:ManualInventoryJournal)=>void}){
 const [data,setData]=useState({owner:'',socket:'',card:'',before:'',after:''});
 const [remove,setRemove]=useState(false),[error,setError]=useState('');
 const [checked,setChecked]=useState<InventoryLedger>(),[preview,setPreview]=useState<InventoryPreview>();
 const {state}=journal;
 const pending=checked===state&&preview;
 const ownerId=data.owner.trim(),socketId=data.socket.trim(),card=data.card.trim();
 function reset(){setChecked(undefined);setPreview(undefined);setError('');}
 function field(key:keyof typeof data,label:string){
  return <label>{label}<input value={data[key]} onChange={e=>{reset();setData({...data,[key]:e.target.value});}}/></label>;
 }
 function prepare(){
  if(checked!==state)return;
  try{
   const next=previewManualInventory(journal,{id:crypto.randomUUID(),at:new Date().toISOString(),operations:[{
    kind:'observe-socket',socketId,ownerId,before:remove?card:null,after:remove?null:card,
    bagBefore:count(data.before),bagAfter:count(data.after),confirmed:true,
   }]},new Set(options.keys()));
   setPreview(next);setError('');
  }catch(e){setError(e instanceof Error?e.message:'無法核對本次插卸。');}
 }
 function save(){
  if(!pending)return;
  try{
   onCommit(commitManualInventory(journal,pending,new Set(options.keys())));
   reset();setData({owner:'',socket:'',card:'',before:'',after:''});
  }catch{setError('插卸未保存，請保留輸入並核對存檔後重試。');}
 }
 return <details><summary>登記已完成的單孔插卸</summary>
  <section aria-label="單孔插卸觀察">
   <p>只登記遊戲中已完成、同一角色且總持有不變的單孔操作。請填入實際看到的前後張數。換卡請用批次登記。損耗或跨角色移轉暫不支援。</p>
   <div className="loadout-fields">
    <label>已完成操作<select value={remove?'remove':'insert'} onChange={e=>{reset();setRemove(e.target.value==='remove');}}>
     <option value="insert">空孔插入一張</option><option value="remove">卸下一張並已收到</option>
    </select></label>
    {field('owner','實體角色 ID')}{field('socket','實體孔位 ID')}{field('card','精確卡片版本 ID')}
    {field('before','操作前未插張數')}{field('after','操作後未插張數')}
   </div>
   <label><input type="checkbox" checked={checked===state} onChange={e=>{reset();if(e.target.checked)setChecked(state);}}/>已核對遊戲中的角色、孔位和卡冊前後數量</label>
   <button type="button" disabled={checked!==state||!!pending} onClick={prepare}>預覽插卸</button>
   {pending&&<>
    <p>角色 {ownerId} · 孔位 {socketId} · {options.get(card)?.name} · {remove?card:'空孔'} → {remove?'空孔':card} · 未插 {data.before} → {data.after}</p>
    <button type="button" onClick={save}>確認保存插卸</button>
    <button type="button" onClick={reset}>取消插卸預覽</button>
   </>}
   {error&&<p role="alert">{error}</p>}
  </section>
 </details>;
}
