import {useState} from 'react';
import {saveSimulationProfile,selectSimulationProfile,snapshotSimulationProfile} from './simulation-workspace.ts';
import type {SimulationWorkspace} from './simulation-workspace.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';

export function SimulationProfiles<T>({workspace,draft,onChange,onLoad}:{workspace:SimulationWorkspace<T>;draft:T;onChange:(w:SimulationWorkspace<T>)=>void;onLoad:(d:T)=>void}){
 const [name,setName]=useState(''),[message,setMessage]=useState('');
 // Use the existing v1 JSON representation, which omits empty optional socket fields.
 const copy=(value:T):T=>JSON.parse(JSON.stringify(value));
 const active=workspace.activeId?workspace.profiles[workspace.activeId]:undefined;
 function select(id:string){
  const profile=workspace.profiles[id];
  if(profile&&profile.rulesVersionId!==CURRENT_MODEL){setMessage('此規則版本尚未接入，未以現行公式替代。');return;}
  let next=active?saveSimulationProfile(workspace,active.id,active.name,active.rulesVersionId,copy(draft)):workspace;
  next=selectSimulationProfile(next,id||null);onChange(next);
  if(profile)onLoad(copy(profile.draft));
  setMessage('已切換模擬角色，卡冊不變。');
 }
 return <details className="loadout-section simulation-profiles" open>
  <summary>模擬角色與歷史快照</summary>
  <p>模擬角色獨立於原四存檔／四武器方案；不代表實際角色占用，不複製或扣除共用卡冊。</p>
  <p className="tier-note">職業、裝備、素質與天賦沿用下方現有面板。木樁僅使用已支援模型／實測輸入；其他技能與條件被動尚未接入者仍待查。</p>
  <div className="loadout-fields"><label>模擬角色<select aria-label="模擬角色" value={workspace.activeId??''} onChange={e=>select(e.target.value)}><option value="">目前工作區（未另存）</option>{Object.values(workspace.profiles).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>角色名稱<input aria-label="角色名稱" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label></div>
  <div className="loadout-summary-actions">
   <button type="button" onClick={()=>{const id=crypto.randomUUID();onChange(saveSimulationProfile(workspace,id,name||'模擬角色 '+(Object.keys(workspace.profiles).length+1),CURRENT_MODEL,copy(draft)));setName('');setMessage('已新增模擬角色；保留目前配裝與偏好。');}}>新增模擬角色</button>
   <button type="button" disabled={!active} onClick={()=>{if(active){onChange(saveSimulationProfile(workspace,active.id,name||active.name,active.rulesVersionId,copy(draft)));setMessage('已儲存角色設定。');}}}>儲存角色設定</button>
   <button type="button" disabled={!active} onClick={()=>{if(active){onChange(snapshotSimulationProfile(workspace,active.id,crypto.randomUUID(),new Date().toISOString(),copy(draft)));setMessage('已保存配裝快照，未記入實際庫存。');}}}>保存角色快照</button>
  </div>
  {active&&<details><summary>歷史快照（{active.snapshots.length}）</summary><ul>{active.snapshots.map(s=><li key={s.id}><button type="button" disabled={s.rulesVersionId!==CURRENT_MODEL} onClick={()=>{onLoad(copy(s.draft));setMessage('已載入歷史配裝，卡冊與其他角色不變。');}}>載入 {new Date(s.at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})}</button></li>)}</ul></details>}
  {message&&<p role="status">{message}</p>}
 </details>;
}
