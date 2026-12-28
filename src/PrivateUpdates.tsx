import {exportManagement,previewManagementBackup} from './management-backup';
import {useState} from 'react';
import {isBackup} from './CardLoadout';
import {isFavoritesOnly} from './gear-favorites';
import {equipmentVersions,CURRENT_MODEL} from './equipment-comparison';
import {resolveRule} from './version-core';
import {affectedConsumers,stageRuleSnapshot,versionImpact,privateUpdateStorageKey,readManagement,comparisonKeys,previewCandidate,appendCandidate,saveManagement} from './version-management';
import type {LapRules} from './types';

function load(){
 try{return {...readManagement(localStorage.getItem(privateUpdateStorageKey),equipmentVersions),error:''};}
 catch{return {...readManagement(null,equipmentVersions),error:'管理資料不完整，已停用寫入；請先備份原始資料。'};}
}
export function PrivateUpdates({rules}:{rules:LapRules}){
 const [stored,setStored]=useState(load),[text,setText]=useState(''),[message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [health,setHealth]=useState(()=>inspect());
 const {registry,data:local}=stored;
 const ids=Object.keys(registry.snapshots);
 const [from,setFrom]=useState<string>(CURRENT_MODEL),[to,setTo]=useState<string>(ids.find(id=>id!==CURRENT_MODEL)??CURRENT_MODEL);
 const [candidate,setCandidate]=useState<ReturnType<typeof previewCandidate>|null>(null);
 const candidateRegistry=candidate?stageRuleSnapshot(registry,candidate.snapshot):registry;
 const keys=comparisonKeys(candidateRegistry);
 const comparison=candidate?.impact??versionImpact(candidateRegistry,from,to,keys);
 function invalidate(){
  if(candidate)setMessage('比較版本已變更，請重新預覽候選。');
  setCandidate(null);
 }
 function preview(){
  setCandidate(null);setTo(CURRENT_MODEL);
  try{
   const latest=load();
   setStored(latest);
   if(latest.error){setMessage(latest.error);return;}
   if(!Object.hasOwn(latest.registry.snapshots,from)){setFrom(CURRENT_MODEL);setMessage('A 版本已變更，請重新預覽。');return;}
   const proposed=previewCandidate(latest.registry,from,JSON.parse(text));
   setCandidate(proposed);setTo(proposed.snapshot.id);setMessage('候選格式通過，請核對上方差異。尚未保存。');
  }catch(e){setMessage(String(e));}
 }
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
 async function confirmCandidate(){
  if(busy||stored.error||!candidate||candidate.from!==from||candidate.snapshot.id!==to)return;
  setBusy(true);
  try{
   const next=appendCandidate(stored,candidate,crypto.randomUUID(),new Date().toISOString());
   const saved=await saveManagement(localStorage,navigator.locks,equipmentVersions,stored.raw,next);
   if(!saved){
    setCandidate(null);setFrom(CURRENT_MODEL);setTo(CURRENT_MODEL);setStored(load());
    setMessage('本機管理資料已變更，未覆寫。請重新預覽候選。');return;
   }
   setStored({...saved,error:''});setCandidate(null);setMessage('已保存在此瀏覽器；現行版本、庫存及歷史角色未變。');
  }catch(e){setMessage('本機儲存失敗，未套用變更。已保留候選輸入，請重試。'+String(e));}
  finally{setBusy(false);}
 }
 const [file,setFile]=useState<File>();
 const [restore,setRestore]=useState<Awaited<ReturnType<typeof previewManagementBackup>>>();
 const [backupMessage,setBackupMessage]=useState('');
 async function downloadManagement(){
  setBusy(true);setBackupMessage('');
  try{
   const json=await exportManagement(localStorage.getItem(privateUpdateStorageKey),equipmentVersions);
   const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
   const link=document.createElement('a');link.href=url;link.download='jerry-management-v1.json';
   link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   setBackupMessage('已建立管理備份，請確認下載檔案。');
  }catch(e){setBackupMessage('無法建立管理備份，請保留原始資料。'+String(e));}
  finally{setBusy(false);}
 }
 async function checkFile(){
  if(!file||candidate)return;
  setBusy(true);setRestore(undefined);setBackupMessage('');
  try{
   const contents=await file.text();
   const plan=await previewManagementBackup(contents,localStorage.getItem(privateUpdateStorageKey),equipmentVersions);
   setRestore(plan);
  }catch(e){setBackupMessage('無法還原，未寫入。'+String(e));}
  finally{setBusy(false);}
 }
 async function applyBackup(){
  if(!restore||candidate||stored.error||busy)return;
  setBusy(true);
  try{
   const saved=await saveManagement(localStorage,navigator.locks,equipmentVersions,restore.expected,restore.next);
   setRestore(undefined);setFrom(CURRENT_MODEL);setTo(CURRENT_MODEL);setMessage('');
   if(!saved){
    setStored(load());setBackupMessage('管理紀錄已變更，未覆寫。請重新預覽還原。');return;
   }
   setStored({...saved,error:''});
   setBackupMessage('已還原 '+restore.added.length+' 個候選及對應歷史。現行規則未變。');
  }catch(e){setBackupMessage('管理備份寫入失敗，保留預覽供重試。'+String(e));}
  finally{setBusy(false);}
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
   <label>A 版本<select aria-label="管理A版本" disabled={busy} value={from} onChange={e=>{invalidate();setFrom(e.target.value);if(candidate)setTo(CURRENT_MODEL);}}>{ids.map(id=><option key={id}>{id}</option>)}</select></label>
   <label>B 版本<select aria-label="管理B版本" disabled={busy} value={to} onChange={e=>{invalidate();setTo(e.target.value);}}>{Object.keys(candidateRegistry.snapshots).map(id=><option key={id}>{id}</option>)}</select></label>
   <p>數值相依變更：{comparison.values.length}；來源／顯示變更：{comparison.evidence.length}。</p>
   <div className="equipment-comparison-scroll"><table><thead><tr><th>規則</th><th>A</th><th>B</th></tr></thead><tbody>{keys.map(key=><tr key={key}><th>{key}</th>{[from,to].map((version,i)=>{const r=resolveRule(candidateRegistry,version,key);return <td key={i}><span>{({known:r.status==='known'&&(!r.definedIn||!Object.hasOwn(equipmentVersions.snapshots,r.definedIn))?'暫存值（未驗證）':'模型值',unknown:'待核',missing:'缺失','not-existent':'不存在'})[r.status]}</span><pre>{r.status==='known'?JSON.stringify(r.value):r.reason}</pre>{'evidence' in r&&<small>{r.evidence.reference} · {r.evidence.sourceVersion} · {r.evidence.confidence}</small>}</td>;})}</tr>)}</tbody></table></div>
   <ul>{consumers.map(c=><li key={c.id}>{c.id}：{({affected:'數值相依失效，需重新計算',unchanged:'已追蹤的相依未變',untracked:'相依尚未完整追蹤，GS／DPS差異待核'})[c.status]}</li>)}</ul>
   {!profiles.length&&<p>尚無可分析的模擬角色。同配置 GS／DPS 量化差異尚待完整版本化。</p>}
  </section>
  <section className="loadout-section"><h2>本機候選快照</h2>
   <p>輸入版本核心 RuleSnapshot JSON（id、channel、evidence、entries、選填 baseVersionId）。僅接受 preview／history；未知需附 reason，來源需有 reference、sourceVersion、confidence、scope。不含角色／庫存資料。</p>
   <p>僅檢查通用 JSON 結構。候選中的 known 值只供暫存，未通過領域驗證，不可作為遊戲資料或套用到計算。</p>
   <textarea disabled={busy} aria-label="候選規則JSON" rows={8} value={text} onChange={e=>{setText(e.target.value);setMessage('');setCandidate(null);setTo(CURRENT_MODEL);}}/>
   <button disabled={busy||!!stored.error||!!restore} onClick={preview}>預覽候選</button>
   {candidate&&<>
    <p style={{overflowWrap:'anywhere'}}>將記錄：{candidate.from} → {candidate.snapshot.id}（數值 {comparison.values.length} 項，來源／顯示 {comparison.evidence.length} 項）</p>
    <button disabled={busy||!!stored.error} onClick={confirmCandidate}>確認保存候選快照</button>
    <button disabled={busy} onClick={()=>{setCandidate(null);setTo(CURRENT_MODEL);setMessage('已取消，未保存。');}}>取消候選</button>
   </>}
  </section>
  <section className="loadout-section"><h2>本機遊戲規則歷史</h2>{local.history.length?<ul>{local.history.filter(r=>r.kind==='game-rules').map(r=><li key={r.id}>{r.at} · {r.title} · {r.from} → {r.to}</li>)}</ul>:<p>尚無本機規則紀錄。</p>}<p>已保存快照不可覆寫；可選既有歷史版本比較，不切換實際庫存，也不回滾收入。網站功能更新另見頁尾「更新紀錄」。</p></section>
  {message&&<p role="status">{message}</p>}
  <section aria-label="候選管理備份" className="loadout-section">
   <h2>候選管理備份與還原</h2>
   <p>只含已保存的管理候選快照及對應歷史，不包含未保存輸入、角色、配裝或卡冊。檔案未加密，完整性檢查無法證明來源，請只使用可信的管理備份。</p>
   <p>只可還原到空白環境，或接續完全相同的歷史。不同基準、分歧或舊備份不會覆寫本機。還原後仍是暫存資料。</p>
   <button disabled={busy||!!stored.error} onClick={downloadManagement}>下載管理備份</button>
   <label>管理備份檔案<input type="file" accept=".json,application/json" style={{maxWidth:'100%'}} disabled={busy}
    onChange={e=>{setFile(e.target.files?.[0]);setRestore(undefined);setBackupMessage('');}}/></label>
   {candidate&&<p>請先保存或取消候選預覽。</p>}
   <button disabled={busy||!file||!!stored.error||!!candidate} onClick={checkFile}>預覽管理還原</button>
   {restore&&<>
    <p>將新增 {restore.added.length} 個候選及對應歷史，合計 {restore.next.snapshots.length} 個。確認前不寫入。</p>
    <ul>{restore.added.map(id=><li key={id}>{id}</li>)}</ul>
    <button disabled={busy} onClick={applyBackup}>確認還原管理備份</button>
    <button disabled={busy} onClick={()=>{setRestore(undefined);setBackupMessage('已取消還原，本機資料未變。');}}>取消管理還原</button>
   </>}
   {backupMessage&&<p role="status">{backupMessage}</p>}
  </section>
 </div>;
}
