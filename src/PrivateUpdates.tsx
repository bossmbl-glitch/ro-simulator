import {SITE_BUILD_VERSION,SITE_BUILD_STAGE} from './site-build-version';
import {GameReleaseData} from './GameReleaseData';
import {exportManagement,previewManagementBackup} from './management-backup';
import {useMemo,useState} from 'react';
import {useTalentCatalog} from './useTalentCatalog';
import {JobBalanceComparison} from './JobBalanceComparison';
import {CardParameterComparison} from './CardParameterComparison';
import {isBackup} from './CardLoadout';
import {isFavoritesOnly} from './gear-favorites';
import {equipmentVersions,CURRENT_MODEL} from './equipment-comparison';
import {resolveRule} from './version-core';
import {affectedConsumers,stageRuleSnapshot,versionImpact,privateUpdateStorageKey,readManagement,comparisonKeys,previewCandidate,appendCandidate,saveManagement} from './version-management';
import type {Card,Equipment,LapRules,Stage} from './types';
import {compareRoleGs,type RoleVersionDraft} from './role-version-gs';
import {roleDifficultyReferences,compareRoleBaseGear,roleSourceReferences} from './role-version-impact';
import type {VersionRegistry} from './version-core';
import {compareDifficultyCoefficients} from './difficulty-rule-comparison';

function load(){
 try{return {...readManagement(localStorage.getItem(privateUpdateStorageKey),equipmentVersions),error:''};}
 catch{return {...readManagement(null,equipmentVersions),error:'管理資料不完整，已停用寫入；請先備份原始資料。'};}
}
function RoleBaseComparison({entry,items,stages,registry,from,to}:{entry:ReturnType<typeof roleDifficultyReferences>[number];items:ReadonlyMap<number,Equipment>;stages:ReadonlyMap<string,Stage>;registry:VersionRegistry<unknown>;from:string;to:string}){
 const [open,setOpen]=useState(false);
 const result=open?compareRoleBaseGear(entry,items,stages,registry,from,to):null;
 const number=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:4});
 return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>裝備基礎數值 A/B（模型）</summary>
 {open&&<section aria-label="單件裝備基礎數值A/B">
  {!result?<p>任一版本規則、裝備或品質待核；未套用現行替代值。</p>:<>
   <p>同裝備、同品質 {entry.quality}；固定其餘基礎模型，只改整件難度倍率。暫存候選係數未驗證實戰，單手以持盾計算；不含精煉、升星、隨機詞綴、刻印、卡片、實測覆寫及職業完整 GS/DPS。{(result.a.gs.partial||result.b.gs.partial)&&' 部分固定能力未能計入。'}</p>
   <div className="equipment-comparison-scroll"><table aria-label="裝備基礎GS及屬性差異">
    <thead><tr><th scope="col">項目</th><th scope="col">A</th><th scope="col">B</th><th scope="col">差值</th></tr></thead><tbody>
    {([['ATK',result.a.values.atk,result.b.values.atk],['MATK',result.a.values.matk,result.b.values.matk],['DEF',result.a.values.def,result.b.values.def],
      ['基礎 GS（近戰）',result.a.gs.values.melee,result.b.gs.values.melee],['基礎 GS（遠距）',result.a.gs.values.ranged,result.b.gs.values.ranged],
      ['基礎 GS（魔法）',result.a.gs.values.magic,result.b.gs.values.magic]] as const).map(([label,a,b])=><tr key={label}><th scope="row">{label}</th><td>{number(a)}</td><td>{number(b)}</td><td data-base-gs-delta={b-a}>{b>a?'+':''}{number(b-a)}</td></tr>)}
    </tbody></table></div>
  </>}
 </section>}
 </details>;
}

function RoleGsModel({draft,version,rules,items,stages,cards,registry,from,to}:{draft:RoleVersionDraft;version:string;rules:LapRules;items:ReadonlyMap<number,Equipment>;stages:ReadonlyMap<string,Stage>;cards:Card[];registry:VersionRegistry<unknown>;from:string;to:string}){
 const [open,setOpen]=useState(false);
 const [result,setResult]=useState<{key:string;rows:ReturnType<typeof compareRoleGs>|null}|null>(null);
 const {data:talentCatalog,error:talentError}=useTalentCatalog(open&&!!draft.talentBuilds?.[draft.job]);
 const key=open?JSON.stringify([from,to,registry.snapshots[from],registry.snapshots[to],draft,!!talentCatalog]):'';
 const rows=result?.key===key?result.rows:undefined;
 return <details onToggle={e=>{setOpen(e.currentTarget.open);if(!e.currentTarget.open)setResult(null);}}>
  <summary>同配置四武器方案 GS 差異</summary>
  {open&&<section aria-label="同配置角色GS版本試算">
   <p>這是固定當前模型其餘規則，只代入兩版整件／額外難度係數的 GS 敏感度。精煉、升星、已選詞綴、卡片及武器握法沿用共用計算；手填詞綴固定、不帶入實測 GS 覆寫。不代表完整遊戲版本角色總 GS 或 DPS，也不變更配裝。未配裝部位只列模型小計。面板另外採用已保存素質與可核對的天賦，不使用實測面板與裝備能力覆寫，未知的條件效果未計入。</p>
   <button type="button" onClick={()=>{try{setResult({key,rows:compareRoleGs(draft,version,cards,rules,items,stages,registry,from,to,talentCatalog)});}catch{setResult({key,rows:null});}}}>試算同配置四方案 GS</button>
   {open&&draft.talentBuilds?.[draft.job]&&!talentCatalog&&<p role="status">{talentError||'載入已保存天賦的現行圖鑑；完成後可試算面板。'}</p>}
   {rows===null?<p role="alert">版本或模型輸入無法核對。</p>:rows&&<div className="equipment-comparison-scroll"><table aria-label="同配置四方案GS差異"><thead><tr><th scope="col">方案</th><th scope="col">A 模型 GS</th><th scope="col">B 模型 GS</th><th scope="col">差值</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.plan}><th scope="row">方案 {row.plan+1}</th>{row.status==='modeled'?<>
     <td>{row.a.toLocaleString('zh-TW')}</td><td>{row.b.toLocaleString('zh-TW')}</td><td data-role-model-delta={row.delta}>{row.delta>0?'+':''}{row.delta.toLocaleString('zh-TW')}<small> · 裝備 {row.knownGear}/{row.slots}{row.partial?'（小計）':''}{row.manual?'；含固定手填／不使用實測覆寫':''}</small></td></>:<td colSpan={3}>{row.reason}</td>}</tr>)}</tbody>
   </table></div>}
   {rows&&rows.filter(row=>row.status==='modeled').map(row=>row.status==='modeled'&&<details key={row.plan}>
    <summary>方案 {row.plan+1} 面板與技能敏感度{row.partial?'（部分配裝）':''}</summary>
    {row.panel.status==='unknown'?<p>{row.panel.reason}</p>:<>
     <p>同一份角色素質、已計卡片及天賦固定；未納入 {row.panel.conditional} 筆條件天賦，實際面板仍待核對。</p>
     <div className="equipment-comparison-scroll"><table aria-label={'方案 '+(row.plan+1)+' 面板差異'}><thead><tr><th scope="col">項目</th><th scope="col">A</th><th scope="col">B</th><th scope="col">差值</th></tr></thead>
     <tbody>{Object.entries(row.panel.values).map(([label,v])=><tr key={label}><th scope="row">{label}</th>{[v.a,v.b,v.delta].map((n,i)=><td key={i}>{i===2&&n>0?'+':''}{n.toLocaleString('zh-TW',{maximumFractionDigits:4})}</td>)}</tr>)}</tbody></table></div>
     {row.panel.direct.status==='unknown'?<p>{row.panel.direct.reason}</p>:<><p>迴旋斬 {row.panel.direct.level} 級（角色記錄；不使用木樁手動覆寫），{row.panel.direct.mode==='raid'?'副本':'遠征'}／{row.panel.direct.boss?'首領':'普通目標'}；無簽名及實測傷害覆寫。僅比較舊版共用直接命中模型，不含特效、觸發頻率或 DPS。</p>
      <div className="equipment-comparison-scroll"><table aria-label={'方案 '+(row.plan+1)+' 迴旋斬單次命中差異'}><thead><tr><th scope="col">項目</th><th scope="col">A</th><th scope="col">B</th><th scope="col">差值</th></tr></thead><tbody>{([['一般命中',row.panel.direct.normal],['暴擊命中',row.panel.direct.critical]] as const).map(([label,v])=><tr key={label}><th scope="row">{label}</th>{[v.a,v.b,v.delta].map((n,i)=><td key={i}>{i===2&&n>0?'+':''}{n.toLocaleString('zh-TW',{maximumFractionDigits:2})}</td>)}</tr>)}</tbody></table></div></>}
    </>}
   </details>)}
  </section>}
 </details>;
}

function RoleSourceImpact({draft,version,cards,rules}:{draft:RoleVersionDraft;version:string;cards:Card[];rules:LapRules}){
 const [open,setOpen]=useState(false);
 const result=useMemo(()=>open?roleSourceReferences(draft,cards,rules,version):null,[open,draft,cards,rules,version]);
 const number=(n:number|null)=>n===null?'未登錄／待核':n.toLocaleString('zh-TW',{maximumSignificantDigits:8});
 function cardRows(refs:ReturnType<typeof roleSourceReferences>['shared']){
  return refs.length?<ul>{refs.map(ref=><li key={ref.slot}>
   <details style={{overflowWrap:'anywhere'}}><summary>{ref.slot} · {ref.name} · {ref.version??'版本待核'}：{ref.rows?
    ref.rows.some(row=>row.delta===null)?'部分參數待核':ref.rows.some(row=>row.delta!==0)?'有參數差異':'已核登錄數值相同':ref.reason}</summary>
    <p>保存卡片版本鍵：{ref.key}。{ref.cardId!==null&&<>確切卡片 ID #{ref.cardId} · 參數表 ID #{ref.parameterId} · 登錄階 {ref.level}。</>}</p>
    {ref.rows?<div className="equipment-comparison-scroll"><table aria-label={'卡片 '+ref.key+' 來源差異'}><thead><tr><th>參數鍵</th><th>專案基礎</th><th>12/29 HANS</th><th>差值</th></tr></thead>
     <tbody>{ref.rows.map(row=><tr key={row.field}><th scope="row">{row.field}</th><td>{number(row.before)}</td><td>{number(row.after)}</td><td>{row.delta===null?'不可比較':number(row.delta)}</td></tr>)}</tbody>
    </table></div>:<p>{ref.reason}；不補代數值。</p>}
   </details>
  </li>)}</ul>:<p>無保存卡片選擇。</p>;
 }
 return <details onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>保存角色職業與卡片來源差異</summary>
  {result&&<section aria-label="保存角色職業與卡片來源差異">
   <p>獨立於上方管理 A/B 版本：僅比較已核對的專案基礎表與 12/29 HANS 公開來源。以保存模擬角色及精確卡片版本鍵查表；不代表實際穿戴、已學技能、遊戲傷害或 Jerry 實裝，不修改配裝、庫存或版本。</p>
   <h4>保存職業：{result.jobName}（{result.jobId}）</h4>
   {result.jobRows?<><p>只列此職業登錄的倍率鍵，不判定實際學習、條件或觸發。</p>
    <div className="equipment-comparison-scroll"><table aria-label="保存職業倍率來源差異"><thead><tr><th>登錄鍵</th><th>舊來源</th><th>12/29 HANS</th><th>差值</th></tr></thead>
    <tbody>{result.jobRows.map(row=><tr key={row.key}><th scope="row">{row.label}</th><td>{number(row.left)} {row.oldSource&&<small>（{row.oldSource}）</small>}</td><td>{number(row.right)}</td><td>{row.delta===null?'不可比較':number(row.delta)}</td></tr>)}</tbody></table></div></>:<p>保存角色規則或職業待核，未套用現行來源表。</p>}
   <h4>共享卡片選擇（只列一次）</h4>{cardRows(result.shared)}
   {result.plans.map(plan=><div key={plan.plan}><h4>武器方案 {plan.plan+1}{plan.active?'（保存時使用）':''}</h4>
    {plan.configured?cardRows(plan.refs):<p>未設定武器方案。</p>}
   </div>)}
  </section>}
 </details>;
}


export function PrivateUpdates({rules,items,stages,cards}:{rules:LapRules;items:ReadonlyMap<number,Equipment>;stages:ReadonlyMap<string,Stage>;cards:Card[]}){
 const [stored,setStored]=useState(load),[text,setText]=useState(''),[message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [showGameRelease,setShowGameRelease]=useState(false);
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
 const trackedKeys=Object.keys(equipmentVersions.snapshots[CURRENT_MODEL].entries);
 const numberText=(value:number)=>value!==0&&Math.abs(value)<.0001?value.toExponential(3):value.toLocaleString('zh-TW',{maximumSignificantDigits:8});
 const pairText=(pair:{a:number;b:number;relativePct:number|null})=>'×'+numberText(pair.a)+' → ×'+numberText(pair.b)+'（'+(pair.relativePct===null?'相對變化不適用':(pair.relativePct>0?'+':'')+numberText(pair.relativePct)+'%')+'）';

 const profiles=health.profiles;
 const consumers=affectedConsumers([{id:'裝備比較／難度顯示',keys:trackedKeys}],comparison.values);
 function inspect(){
  try{
   const raw=localStorage.getItem('ro-simulator:card-loadout:v1');if(raw===null)return {valid:true,empty:true,profiles:[] as {id:string;name:string;version:string;draft:RoleVersionDraft;refs:ReturnType<typeof roleDifficultyReferences>}[],history:0,legacy:false};
   const data=JSON.parse(raw);if(isFavoritesOnly(data))return {valid:true,empty:true,profiles:[] as {id:string;name:string;version:string;draft:RoleVersionDraft;refs:ReturnType<typeof roleDifficultyReferences>}[],history:0,legacy:false};
   const valid=isBackup(data,rules);
   return {valid,empty:false,profiles:valid?Object.values(data.characters?.profiles??{}).map(profile=>({id:profile.id,name:profile.name,version:profile.rulesVersionId,draft:profile.draft,
    refs:roleDifficultyReferences(profile.draft,items,stages,new Set(Object.keys(equipmentVersions.snapshots[CURRENT_MODEL].entries)),profile.rulesVersionId)})):[],history:valid?data.inventoryJournal?.state.history.length??0:0,legacy:valid&&!data.inventoryJournal};
  }catch{return {valid:false,empty:false,profiles:[] as {id:string;name:string;version:string;draft:RoleVersionDraft;refs:ReturnType<typeof roleDifficultyReferences>}[],history:0,legacy:false};}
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
  <section className="loadout-section" aria-label="網站驗收版本"><h2>網站版本紀錄</h2><p><strong>{SITE_BUILD_VERSION}</strong> · {SITE_BUILD_STAGE}。網站版本與遊戲規則版本分開，並不代表已發布正式版。完整變更請看網站頂列更新紀錄。</p></section>
  <details className="loadout-section" onToggle={e=>setShowGameRelease(e.currentTarget.open)}><summary>遊戲版本資料與 Jerry／HANS 分界</summary>{showGameRelease&&<GameReleaseData/>}</details>
  <p>管理資料只存在此瀏覽器，不會上傳。這個入口不是存取權限限制。正式版本切換仍須核准發布；候選快照不會改動實際庫存或歷史角色。</p>
  {stored.error&&<p role="alert">{stored.error}</p>}
  <section className="loadout-section"><h2>本機資料健康</h2><p role="status">{health.empty?'尚無角色存檔':health.valid?'既有存檔格式通過檢查':'存檔或交易歷史無效，請先備份並還原有效資料'}；{health.profiles.length} 個模擬角色；{health.history} 筆庫存歷史。</p>
   <p>健康檢查會重播實體對帳與插卸歷史，現行卡片版本請在「我的庫存」核對。{health.legacy?'舊版存檔尚未建立交易歷史；進入角色模擬時保留遷移備份。':''}</p>
   <button onClick={()=>setHealth(inspect())}>重新檢查</button> <button onClick={exportRaw}>匯出本機原始資料</button>
  </section>
  <section className="loadout-section"><h2>規則版本差異與影響</h2>
   <p>現行規則：{registry.currentJerryVersionId}。現有裝備模型適用性未完成遊戲核實；其他面板／木樁／升階尚未完整接入版本相依，數值影響不能宣稱為零。</p>
   <label>A 版本<select aria-label="管理A版本" disabled={busy} value={from} onChange={e=>{invalidate();setFrom(e.target.value);if(candidate)setTo(CURRENT_MODEL);}}>{ids.map(id=><option key={id}>{id}</option>)}</select></label>
   <label>B 版本<select aria-label="管理B版本" disabled={busy} value={to} onChange={e=>{invalidate();setTo(e.target.value);}}>{Object.keys(candidateRegistry.snapshots).map(id=><option key={id}>{id}</option>)}</select></label>
   <p>數值相依變更：{comparison.values.length}；來源／顯示變更：{comparison.evidence.length}。</p>
   <div className="equipment-comparison-scroll"><table><thead><tr><th>規則</th><th>A</th><th>B</th></tr></thead><tbody>{keys.map(key=><tr key={key}><th>{key}</th>{[from,to].map((version,i)=>{const r=resolveRule(candidateRegistry,version,key);return <td key={i}><span>{({known:r.status==='known'&&(!r.definedIn||!Object.hasOwn(equipmentVersions.snapshots,r.definedIn))?'暫存值（未驗證）':'模型值',unknown:'待核',missing:'缺失','not-existent':'不存在'})[r.status]}</span><pre>{r.status==='known'?JSON.stringify(r.value):r.reason}</pre>{'evidence' in r&&<small>{r.evidence.reference} · {r.evidence.sourceVersion} · {r.evidence.confidence}</small>}</td>;})}</tr>)}</tbody></table></div>
   <details className="loadout-stat-baseline">
    <summary>難度係數 A/B 數學差異</summary>
    <section aria-label="難度係數數學差異">
     <p>僅比較兩個規則中的原始係數；須同一難度 ID、數值格式有效且有限。暫存候選仍未經遊戲實證；整件與額外詞綴分列，不代表角色最終 GS、屬性或 DPS，未套用到配裝。</p>
     <div className="equipment-comparison-scroll"><table><thead><tr><th>難度規則</th><th>整件倍率</th><th>額外詞綴倍率</th></tr></thead><tbody>
      {trackedKeys.map(key=>{const delta=compareDifficultyCoefficients(candidateRegistry,from,to,key);return <tr key={key}><th>{key}</th>{delta?<><td>{pairText(delta.whole)}</td><td>{pairText(delta.affix)}</td></>:<td colSpan={2}>數值或格式待核，不計算差異</td>}</tr>})}
     </tbody></table></div>
    </section>
   </details>
   <JobBalanceComparison jobs={rules.jobs} savedJob={profiles.find(profile=>profile.version===CURRENT_MODEL)?.draft.job}/>
   <CardParameterComparison cards={cards} cardStep={rules.cardStep}/>
   <ul>{consumers.map(c=><li key={c.id}>{c.id}：{({affected:'數值相依失效，需重新計算',unchanged:'已追蹤的相依未變',untracked:'相依尚未完整追蹤，GS／DPS差異待核'})[c.status]}</li>)}</ul>
   {!profiles.length?<p>尚無可分析的模擬角色。同配置 GS／DPS 量化差異尚待完整版本化。</p>:<section aria-label="已保存角色難度規則相依">
    <h3>已保存角色難度規則相依</h3>
    <p>只追蹤現有版本核心的副本難度係數，以已保存裝備 ID／確切版本查核。共享裝備只列一次，四武器方案分開。這些是存檔引用，不等於實際或有效穿戴；未保存草稿、舊歷史、最終角色 GS／DPS 差異仍待完整接入。可展開已核對裝備之原始數值 A/B 模型；不套到角色。重新檢查可讀取最近保存的角色。</p>
    {profiles.map(profile=>{
     const tracked=profile.refs.filter(ref=>ref.status==='tracked'),changed=tracked.filter(ref=>ref.key&&comparison.values.includes(ref.key));
     const evidenceOnly=tracked.filter(ref=>ref.key&&comparison.evidence.includes(ref.key)&&!comparison.values.includes(ref.key));
     return <details key={profile.id} style={{overflowWrap:'anywhere'}}><summary>{profile.name}：{profile.version!==CURRENT_MODEL?'角色保存規則未接入，所有引用待核':changed.length?'有已追蹤的難度相依變更':tracked.length?'已追蹤難度相依未變':'無已追蹤的難度相依'}；其餘影響待核</summary>
      <p>角色保存規則：{profile.version}；追蹤 {tracked.length} 筆引用，數值相依變更 {changed.length} 筆，僅來源／顯示變更 {evidenceOnly.length} 筆，未完整追蹤 {profile.refs.length-tracked.length} 筆。</p>
      <RoleSourceImpact draft={profile.draft} version={profile.version} cards={cards} rules={rules}/>
      {profile.version===CURRENT_MODEL&&<RoleGsModel draft={profile.draft} version={profile.version} rules={rules} items={items} stages={stages} cards={cards} registry={candidateRegistry} from={from} to={to}/>}
      <ul>{profile.refs.map(ref=><li key={String(ref.plan)+':'+ref.slot}>{ref.plan===null?'共享裝備':'武器方案 '+(ref.plan+1)} · {ref.name} #{ref.itemId} · {ref.version}：{ref.status==='unknown'?'確切裝備版本或難度規則待核':ref.status==='untracked'?'未接入難度版本相依':comparison.values.includes(ref.key!)?'難度規則數值相依已變更，需重新核對':comparison.evidence.includes(ref.key!)?'僅來源／顯示變更':'此難度規則未變'}{ref.status==='tracked'&&<RoleBaseComparison entry={ref} items={items} stages={stages} registry={candidateRegistry} from={from} to={to}/>}</li>)}</ul>
     </details>;
    })}
   </section>}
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
