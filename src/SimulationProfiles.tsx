import {useState} from 'react';
import {saveSimulationProfile,captureSimulationDraft,switchSimulationDraft,snapshotSimulationProfile} from './simulation-workspace.ts';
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
  const next=switchSimulationDraft(workspace,id||null,copy(draft));onChange(next.workspace);onLoad(copy(next.draft));
  setMessage('已切換模擬角色，卡冊不變。');
 }
 return <details className="loadout-section simulation-profiles" open>
  <summary>模擬角色與歷史快照</summary>
  <p>模擬角色獨立於原四存檔／四武器方案；不代表實際角色占用，不複製或扣除共用卡冊。</p>
  <p className="tier-note">職業、裝備、素質與天賦沿用下方現有面板。木樁僅使用已支援模型／實測輸入；其他技能與條件被動尚未接入者仍待查。</p>
  <div className="loadout-fields"><label>模擬角色<select aria-label="模擬角色" value={workspace.activeId??''} onChange={e=>select(e.target.value)}><option value="">目前工作區（未另存）</option>{Object.values(workspace.profiles).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>角色名稱<input aria-label="角色名稱" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label></div>
  <div className="loadout-summary-actions">
   <button type="button" disabled={!!name&&!name.trim()} onClick={()=>{const id=crypto.randomUUID();onChange(saveSimulationProfile(captureSimulationDraft(workspace,copy(draft)),id,name.trim()||'模擬角色 '+(Object.keys(workspace.profiles).length+1),CURRENT_MODEL,copy(draft)));setName('');setMessage('已新增模擬角色；已保存前一角色最新草稿。');}}>新增模擬角色</button>
   <button type="button" disabled={!active||!!name&&!name.trim()} onClick={()=>{if(active){onChange(saveSimulationProfile(workspace,active.id,name.trim()||active.name,active.rulesVersionId,copy(draft)));setMessage('已儲存角色設定。');}}}>儲存角色設定</button>
   <button type="button" disabled={!active} onClick={()=>{if(active){onChange(snapshotSimulationProfile(workspace,active.id,crypto.randomUUID(),new Date().toISOString(),copy(draft)));setMessage('已保存配裝快照，未記入實際庫存。');}}}>保存角色快照</button>
  </div>
  {active&&<details><summary>歷史快照（{active.snapshots.length}）</summary><p>快照的當時 GS／DPS 與可信度尚未記錄，不以目前結果冒充歷史結果。</p><ul>{active.snapshots.map(s=><li key={s.id}><button type="button" disabled={s.rulesVersionId!==CURRENT_MODEL} onClick={()=>{
   if(!window.confirm('還原此快照並取代目前角色草稿？還原前配置會另存快照，卡冊不變。'))return;
   const saved=snapshotSimulationProfile(workspace,active.id,crypto.randomUUID(),new Date().toISOString(),copy(draft));
   onChange(saveSimulationProfile(saved,active.id,active.name,s.rulesVersionId,copy(s.draft)));onLoad(copy(s.draft));setMessage('已明確還原歷史配置；還原前草稿另存快照。');
  }}>還原 {new Date(s.at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})}</button></li>)}</ul></details>}
  {message&&<p role="status">{message}</p>}
 </details>;
}
