import {useState} from 'react';
import {physicalComparison} from './physical-comparison';
import {rolePlanOptions,type DemandRole} from './multi-role-demand';
import type {InventoryLedger} from './inventory-ledger';
import type {Card,Equipment,LapRules,Stage} from './types';

type Props={state?:InventoryLedger;roles:DemandRole[];cards:Card[];rules:LapRules;gearItems:Map<number,Equipment>;stages:Map<string,Stage>};
export function PhysicalComparison({state,roles,cards,rules,gearItems,stages}:Props){
 const [open,setOpen]=useState(false),[owner,setOwner]=useState(''),[id,setId]=useState(''),[plan,setPlan]=useState('');
 const owners=open&&state&&!state.reconciliationRequired?[...new Set(Object.values(state.occupied).map(o=>o.ownerId))]:[];
 const role=roles.find(r=>r.id===id);
 function result(){
  if(!state||!owner||!id||!plan)return <p>待核對，請選擇實體角色、模擬角色與一個方案。</p>;
  try{
   const {rows,hidden}=physicalComparison(state,owner,roles,id,Number(plan),cards,rules,gearItems,stages);
   return <>
    <p>共缺 {rows.reduce((sum,r)=>sum+r.gap,0)} 張。隱藏或不適用孔位 {hidden} 筆未計入。</p>
    <ul>{rows.map(r=><li key={r.key} data-comparison-key={r.key}>
     <strong>{r.name}（{r.key}）</strong> · 實體已插 {r.physical} · 模擬需求 {r.demand} · 需增加 {r.add} · 需移除 {r.remove} · 未插卡冊 {r.bag} · 缺口 {r.gap}
    </li>)}</ul>
   </>;
  }catch(e){return <p role="alert">待核對：{e instanceof Error?e.message:'無法解析方案'}</p>;}
 }
 return <details className="loadout-section" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>實體占用與單一模擬方案差異</summary>
  {open&&<section aria-label="實體方案差異" style={{overflowWrap:'anywhere'}}>
   <p>只比較各版本張數，不對應實體孔位。缺口只扣本角色已插與共用未插卡冊，不借用其他角色，也不預計卸卡返還。比較不會變更庫存。遊戲內完成後請另用單孔插卸或批次換卡登記。</p>
   {!owners.length?<p>待核對：請先完成實體對帳並確認有已登記的角色占用。</p>:<>
    <div className="loadout-fields">
     <label>實體角色<select value={owners.includes(owner)?owner:''} onChange={e=>setOwner(e.target.value)}>
      <option value="">請選擇</option>{owners.map(o=><option key={o} value={o}>{o}</option>)}
     </select></label>
     <label>模擬角色<select value={role?id:''} onChange={e=>{setId(e.target.value);setPlan('');}}>
      <option value="">請選擇</option>{roles.map((r,i)=><option key={r.id} value={r.id}>{i+1} · {r.name}</option>)}
     </select></label>
     <label>比對武器方案<select disabled={!role} value={plan} onChange={e=>setPlan(e.target.value)}>
      <option value="">請選擇</option>{role&&rolePlanOptions(role).map(p=><option key={p.index} value={p.index} disabled={!p.available}>方案 {p.index+1}{p.active?'（目前）':''}{!p.available?'（未設定或版本待核）':''}</option>)}
     </select></label>
    </div>
    {result()}
   </>}
  </section>}
 </details>;
}
