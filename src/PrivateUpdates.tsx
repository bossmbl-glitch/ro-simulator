import {useState} from 'react';
import {isBackup} from './CardLoadout';
import {isFavoritesOnly} from './gear-favorites';
import {equipmentVersions,CURRENT_MODEL} from './equipment-comparison';
import {resolveRule,canonicalJson} from './version-core';
import type {RuleSnapshot} from './version-core';
import {affectedConsumers,stageRuleSnapshot,versionImpact,privateUpdateStorageKey} from './version-management';
import type {UpdateRecord} from './version-management';
import type {LapRules} from './types';

type LocalState={snapshots:RuleSnapshot<unknown>[];history:UpdateRecord[]};
function restoreLocal():LocalState{
 const raw=localStorage.getItem(privateUpdateStorageKey);if(!raw)return {snapshots:[],history:[]};
 const data=JSON.parse(raw) as LocalState;canonicalJson(data);
 if(!Array.isArray(data.snapshots)||!Array.isArray(data.history)||data.history.some(r=>
  typeof r.id!=='string'||!['site','game-rules'].includes(r.kind)||!Number.isFinite(Date.parse(r.at))||typeof r.title!=='string'||
  typeof r.from!=='string'||typeof r.to!=='string'||!Array.isArray(r.valueKeys)||!Array.isArray(r.evidenceKeys)||
  ![...r.valueKeys,...r.evidenceKeys].every(k=>typeof k==='string')))throw Error('本機管理紀錄格式無效');
 let registry=equipmentVersions as import('./version-core').VersionRegistry<unknown>;
 for(const snapshot of data.snapshots)registry=stageRuleSnapshot(registry,snapshot);
 return data;
}
export function PrivateUpdates({rules}:{rules:LapRules}){
 const [stored]=useState(()=>{try{return {data:restoreLocal(),error:''};}catch{return {data:{snapshots:[],history:[]} as LocalState,error:'管理資料不完整，已停用寫入；請先備份原始資料。'};}});
 const [local,setLocal]=useState(stored.data),[text,setText]=useState(''),[message,setMessage]=useState('');
 const [health,setHealth]=useState(()=>inspect());
 let registry=equipmentVersions as import('./version-core').VersionRegistry<unknown>;
 for(const s of local.snapshots)registry=stageRuleSnapshot(registry,s);
 const ids=Object.keys(registry.snapshots);
 const [from,setFrom]=useState<string>(CURRENT_MODEL),[to,setTo]=useState<string>(ids.find(id=>id!==CURRENT_MODEL)??CURRENT_MODEL);
 const [candidate,setCandidate]=useState<RuleSnapshot<unknown>|null>(null);
 const candidateRegistry=candidate?stageRuleSnapshot(registry,candidate):registry;
 const keys=[...new Set(Object.values(candidateRegistry.snapshots).flatMap(s=>Object.keys(s.entries)))];
 const comparison=versionImpact(candidateRegistry,from,to,keys);
 const profiles=health.profileIds.map(id=>({id,keys:null}));
 const consumers=affectedConsumers([{id:'裝備比較／難度顯示',keys:Object.keys(equipmentVersions.snapshots[CURRENT_MODEL].entries)},...profiles],comparison.values);
 function inspect(){
  try{
   const raw=localStorage.getItem('ro-simulator:card-loadout:v1');if(!raw)return {valid:true,empty:true,profileIds:[] as string[],history:0,legacy:false};
   const data=JSON.parse(raw);if(isFavoritesOnly(data))return {valid:true,empty:true,profileIds:[] as string[],history:0,legacy:false};
   const valid=isBackup(data,rules);
   return {valid,empty:false,profileIds:valid?Object.keys(data.characters?.profiles??{}):[],history:valid?data.inventoryJournal?.state.history.length??0:0,legacy:valid&&!data.inventoryJournal};
  }catch{return {valid:false,empty:false,profileIds:[] as string[],history:0,legacy:false};}
 }
 function persist(next:LocalState){
  try{localStorage.setItem(privateUpdateStorageKey,JSON.stringify(next));setLocal(next);setMessage('已保存在此瀏覽器；現行版本、庫存及歷史角色未變。');return true;}
  catch{setMessage('本機儲存失敗，未套用變更。請匯出原資料後重試。');return false;}
 }
 function exportRaw(){
  const raw={loadout:localStorage.getItem('ro-simulator:card-loadout:v1'),beforeMigration:localStorage.getItem('ro-simulator:card-loadout:v1:before-v1-core'),updates:localStorage.getItem(privateUpdateStorageKey)};
  const url=URL.createObjectURL(new Blob([JSON.stringify(raw)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='jerry-local-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <div className="private-updates">
  <p>管理資料只存在此瀏覽器，不會上傳。這個入口不是存取權限限制。正式版本切換仍須核准發布；候選快照不會改動實際庫存或歷史角色。</p>
  {stored.error&&<p role="alert">{stored.error}</p>}
  <section className="loadout-section"><h2>本機資料健康</h2><p role="status">{health.empty?'尚無角色存檔':health.valid?'既有存檔格式通過檢查':'存檔或交易歷史無效，請先備份並還原有效資料'}；{health.profileIds.length} 個模擬角色；{health.history} 筆庫存歷史。</p>
   <p>實際角色占用與雲端衝突尚待核對。{health.legacy?'舊版存檔尚未建立交易歷史；進入角色模擬時保留遷移備份。':''}</p>
   <button onClick={()=>setHealth(inspect())}>重新檢查</button> <button onClick={exportRaw}>匯出本機原始資料</button>
  </section>
  <section className="loadout-section"><h2>規則版本差異與影響</h2>
   <p>現行規則：{registry.currentJerryVersionId}。現有裝備模型適用性未完成遊戲核實；其他面板／木樁／升階尚未完整接入版本相依，數值影響不能宣稱為零。</p>
   <label>A 版本<select aria-label="管理A版本" value={from} onChange={e=>setFrom(e.target.value)}>{ids.map(id=><option key={id}>{id}</option>)}</select></label>
   <label>B 版本<select aria-label="管理B版本" value={to} onChange={e=>setTo(e.target.value)}>{Object.keys(candidateRegistry.snapshots).map(id=><option key={id}>{id}</option>)}</select></label>
   <p>數值相依變更：{comparison.values.length}；來源／顯示變更：{comparison.evidence.length}。</p>
   <div className="equipment-comparison-scroll"><table><thead><tr><th>規則</th><th>A</th><th>B</th></tr></thead><tbody>{keys.map(key=><tr key={key}><th>{key}</th>{[from,to].map((version,i)=>{const r=resolveRule(candidateRegistry,version,key);return <td key={i}><span>{({known:'模型值',unknown:'待核',missing:'缺失','not-existent':'不存在'})[r.status]}</span><pre>{r.status==='known'?JSON.stringify(r.value):r.reason}</pre>{'evidence' in r&&<small>{r.evidence.reference} · {r.evidence.sourceVersion} · {r.evidence.confidence}</small>}</td>;})}</tr>)}</tbody></table></div>
   <ul>{consumers.map(c=><li key={c.id}>{c.id}：{({affected:'數值相依失效，需重新計算',unchanged:'已追蹤的相依未變',untracked:'相依尚未完整追蹤，GS／DPS差異待核'})[c.status]}</li>)}</ul>
   {!profiles.length&&<p>尚無可分析的模擬角色。同配置 GS／DPS 量化差異尚待完整版本化。</p>}
  </section>
  <section className="loadout-section"><h2>本機候選快照</h2>
   <p>輸入版本核心 RuleSnapshot JSON（id、channel、evidence、entries、選填 baseVersionId）。僅接受 preview／history；未知需附 reason，來源需有 reference、sourceVersion、confidence、scope。不含角色／庫存資料。</p>
   <textarea aria-label="候選規則JSON" rows={8} value={text} onChange={e=>{setText(e.target.value);setCandidate(null);setTo(CURRENT_MODEL);}}/>
   <button disabled={!!stored.error} onClick={()=>{try{const proposed=JSON.parse(text) as RuleSnapshot<unknown>;stageRuleSnapshot(registry,proposed);setCandidate(proposed);setTo(proposed.id);setMessage('候選格式通過，請核對上方差異。尚未保存。');}catch(e){setMessage(String(e));}}}>預覽候選</button>
   {candidate&&<><button disabled={!!stored.error} onClick={()=>{const row:UpdateRecord={id:crypto.randomUUID(),kind:'game-rules',at:new Date().toISOString(),title:'候選快照 '+candidate.id,from,to,valueKeys:comparison.values,evidenceKeys:comparison.evidence};if(persist({snapshots:[...local.snapshots,candidate],history:[...local.history,row]}))setCandidate(null);}}>確認保存候選快照</button><button onClick={()=>{setCandidate(null);setTo(CURRENT_MODEL);}}>取消候選</button></>}
  </section>
  <section className="loadout-section"><h2>本機遊戲規則歷史</h2>{local.history.length?<ul>{local.history.filter(r=>r.kind==='game-rules').map(r=><li key={r.id}>{r.at} · {r.title} · {r.from} → {r.to}</li>)}</ul>:<p>尚無本機規則紀錄。</p>}<p>已保存快照不可覆寫；可選既有歷史版本比較，不切換實際庫存，也不回滾收入。網站功能更新另見頁尾「更新紀錄」。</p></section>
  {message&&<p role="status">{message}</p>}
 </div>;
}
