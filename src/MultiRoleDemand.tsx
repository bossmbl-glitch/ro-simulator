import {useState} from 'react';
import {rolePlanOptions,multiRoleDemand,type DemandRole} from './multi-role-demand';
import type {Counts} from './inventory-ledger';
import type {Card,Equipment,LapRules,Stage} from './types';
const fmt=(n:number)=>n.toLocaleString('zh-TW');
type Props={roles:DemandRole[];bag:Counts|null;cards:Card[];rules:LapRules;gearItems:Map<number,Equipment>;stages:Map<string,Stage>};
export function MultiRoleDemand({roles,bag,cards,rules,gearItems,stages}:Props){
 const [open,setOpen]=useState(false),[selection,setSelection]=useState<Record<string,number>>({});
 const [result,setResult]=useState<{key:string;value:ReturnType<typeof multiRoleDemand>}|null>(null);
 const [error,setError]=useState<{key:string;message:string}|null>(null);
 const choiceKey=open&&bag?JSON.stringify([selection,roles.filter(role=>Object.hasOwn(selection,role.id)).map(role=>[role.id,role.rulesVersionId,role.draft]),bag]):'';
 const shown=result?.key===choiceKey?result.value:null;
 function choose(id:string,value:string){setSelection(prev=>{const next={...prev};if(!value)delete next[id];else next[id]=Number(value);return next;});setResult(null);setError(null);}
 function calculate(){
  if(!choiceKey||!bag)return;
  try{setResult({key:choiceKey,value:multiRoleDemand(roles,selection,bag,cards,rules,gearItems,stages)});setError(null);}
  catch(e){setResult(null);setError({key:choiceKey,message:e instanceof Error?e.message:'無法核對多角色需求'});}
 }
 return <details className="loadout-section" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>跨模擬角色卡片需求與升階缺口</summary>
  {open&&<section aria-label="跨模擬角色需求">
   <p>選擇每個已另存模擬角色的一個武器方案；目前角色使用最新工作區。假設所選模擬配裝同時需要各自卡片，按同一份記錄卡冊一次試算，不累加替代武器方案、歷史或未另存草稿。這不是實際角色占用、可轉移或合成交易；不修改卡冊。</p>
   {!bag?<p role="alert">卡冊資料無法核對，暫不試算。</p>:!roles.length?<p>請先新增模擬角色。</p>:<>
    <div className="loadout-fields">{roles.map((role,index)=>{const name=roles.filter(item=>item.name===role.name).length>1?role.name+'（角色 '+(index+1)+'）':role.name;return <label key={role.id}>{name}<select aria-label={'需求方案 '+name} value={Object.hasOwn(selection,role.id)?selection[role.id]:''} onChange={e=>choose(role.id,e.target.value)}>
     <option value="">不納入</option>
     {rolePlanOptions(role).map(p=><option key={p.index} value={p.index} disabled={!p.available}>方案 {p.index+1}{p.active?'（目前）':''}{!p.available?'（未設定或版本待核）':''}</option>)}
    </select></label>})}</div>
    <button type="button" disabled={!Object.keys(selection).length} onClick={calculate}>試算所選角色需求</button>
    {error?.key===choiceKey&&<p role="alert">{error.message}</p>}
    {shown?<div style={{overflowWrap:'anywhere'}}>
     <p>目前精確卡片選擇缺口：{fmt(shown.currentGap)} 張。升階材料於所選角色合併保留目標後，共用卡冊一次計算；未知或未達成部分不當成已完成。</p>
     <ul aria-label="各角色需求">{shown.roles.map(role=><li key={role.id}>{role.name} · 方案 {role.plan+1}：目前 {fmt(role.current)} 張／升階目標 {fmt(role.target)} 張{role.replacements?' · 待替換 '+role.replacements+' 孔':''}{role.limited?' · '+role.limited+' 孔升階上限或配方待核':''}{role.hidden?' · 隱藏／不適用孔位 '+role.hidden+' 筆未計入':''}</li>)}</ul>
     <details><summary>各版本目前配置與升階目標（{shown.lines.length} 種）</summary>
      <ul aria-label="跨角色精確卡片需求">{shown.lines.map(row=><li key={row.key} data-demand-key={row.key} data-demand-current={row.current} data-demand-target={row.target} data-demand-gap={row.currentGap}>{row.name}（{row.key}）：卡冊 {fmt(row.owned)} · 目前 {fmt(row.current)} · 目前缺 {fmt(row.currentGap)} · 升階目標 {fmt(row.target)}</li>)}</ul>
     </details>
     <details><summary>共享卡冊試算的升階材料缺口（{fmt(shown.materials.missingCount)} 張）</summary>
      <p>已知合成費 {fmt(shown.materials.points)} 點{shown.materials.unknownFees?'；'+fmt(shown.materials.unknownFees)+' 次費用待核':''}。不是待購現金、實際合成或可使用物理庫存。</p>
      <ul aria-label="跨角色升階材料缺口">{shown.materials.missing.map(m=><li key={m.key} data-material-key={m.key} data-material-missing={m.count}>{m.name}（{m.key}）：缺 {fmt(m.count)} 張</li>)}</ul>
     </details>
    </div>:<p>選擇方案或資料變更後，請明確執行試算。</p>}
   </>}
  </section>}
 </details>;
}
