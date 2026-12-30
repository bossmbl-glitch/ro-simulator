import {formatCompactNumber} from './compact-number';
import {CompactNumber} from './CompactNumber';
import {ObservedDpsComparison} from './ObservedDpsComparison';
import {sourceNames} from './dummy-v2-labels';
import {historyView} from './historical-dps.ts';
import {observedSkillEngine,type RecordedObservedDps} from './observed-skill-history.ts';
import {dummyV2Engine,dummyV2Sources} from './dummy-v2-report.ts';
import {useState} from 'react';
import {saveSimulationProfile,captureSimulationDraft,selectSimulationProfile,switchSimulationDraft,snapshotSimulationProfile} from './simulation-workspace.ts';
import type {SimulationSnapshotResult,SimulationWorkspace} from './simulation-workspace.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';
import {frozenSkillLevelRows,type RecordedSkillLevels} from './recorded-skill-levels';

function HistoricalObservedResult({dps}:{dps:RecordedObservedDps}){
 const a=dps.comparison==='rules'?'舊模型':'基礎參數',b=dps.comparison==='rules'?'參考模型':'HANS 12/29 參數';
 const format=(n:number)=>formatCompactNumber(n,{smallScientific:.01});
 const s=dps.scene;
 return <section aria-label="歷史固定命中模型">
  <p style={{overflowWrap:'anywhere'}}>原模型：{dps.modelId} · {dps.engine} · 技能 {dps.skillName}（{dps.job}/{dps.skill}）</p>
  <p>角色當時手填技能等級：{dps.level===null?'未記錄':dps.level}（未代入公式）。固定命中模型推估，非遊戲實測 DPS。</p>
  <p>全場 DPS：{a} {format(dps.old.allDps)}／{b} {format(dps.reference.allDps)}</p>
  <p>主目標 DPS：{a} {format(dps.old.primaryDps)}／{b} {format(dps.reference.primaryDps)}</p>
  {dps.observedDps&&<ObservedDpsComparison observed={dps.observedDps} jerry={dps.old} reference={dps.reference} jerryLabel={a} referenceLabel={b}/>}
  {dps.omitted.filter(r=>r.unknown).length>0&&<p>未支援（傷害未知）：{dps.omitted.filter(r=>r.unknown).map(r=>r.name).join('、')}</p>}
  {dps.omitted.filter(r=>r.support).length>0&&<p>輔助（未模擬）：{dps.omitted.filter(r=>r.support).map(r=>r.name).join('、')}</p>}
  <details><summary>查看凍結固定命中場景與結果</summary>
   <p>{s.duration} 秒，{s.targetCount} 目標／每波 {s.targetsHit} 命中，間隔 {s.gap} 秒，小怪距離 {s.radius} 公尺，主目標 {s.primaryBoss?'首領':'一般怪'}。</p>
   <p>主目標普通／暴擊 {format(s.primaryNormal)}／{format(s.primaryCritical)}；其他目標普通／暴擊 {s.targetsHit>1?format(s.otherNormal)+'／'+format(s.otherCritical):'不適用'}。</p>
   <p>暴擊率 {s.crit}% · 爆傷 ×{s.critMultiplier} · 持續傷害加成 {s.dotBonus}% · HP 加成 {s.hpBonus}% · 受擊間隔 {s.hurtGap} 秒／傷害 {s.incomingDamage} · 角色血量 {s.playerHp}%／主目標血量 {s.primaryHp}% · 最大 HP {s.playerMaxHp} · 原始迴避 {s.rawGearCardFlee}% · 燃燒暴擊 {s.burnCrit?'開':'關'}。</p>
   <p style={{overflowWrap:'anywhere'}}>當時技能資料識別 {dps.sourceSha}；模型版本 {dps.old.versionId}／{dps.reference.versionId}。</p>
   <ul>{dummyV2Sources.filter(k=>dps.old.report[k].hits||dps.reference.report[k].hits).map(k=><li key={k}>{k==='direct'?dps.skillName:sourceNames[k]}：{format(dps.old.report[k].damage)}／{format(dps.reference.report[k].damage)}</li>)}</ul>
   <p>保存當時輸入、已用卡片模型參數及報告；不以現行圖鑑或公式重算。</p>
  </details>
 </section>;
}
function HistoricalResult({result}:{result?:SimulationSnapshotResult}){
 const gs=result?.gs;
 if(!gs)return <p className="tier-note">當時 GS：未記錄；DPS：未記錄（舊快照）。</p>;
 const observed=result?.dps.status==='recorded-model'&&result.dps.engine===observedSkillEngine?result.dps:undefined;
 const dps=result?.dps.status==='recorded-model'&&result.dps.engine!==observedSkillEngine?historyView(result.dps):undefined;
 const partial=gs.scoredEquipment<gs.availableEquipment||gs.unknownCardGs||gs.partialGear;
 return <div className="tier-note">
  <p>當時 GS：{gs.value===null?'未確認':gs.value.toLocaleString('zh-TW')+'（'+(partial?'已知小計／模型估算，非完整實測':'模型估算，非實測')+'）'}；裝備已計入 {gs.scoredEquipment}／{gs.availableEquipment} 個可用部位；已知卡片 {gs.knownCards} 張。</p>
  {(gs.unknownCardGs||gs.partialGear)&&<p>{gs.unknownCardGs?'部分卡片 GS 待確認。':''}{gs.partialGear?'部分裝備／詞綴待確認。':''}</p>}
  {observed?<HistoricalObservedResult dps={observed}/>:dps?<>
   <p style={{overflowWrap:'anywhere'}}>原模型：{dps.modelId} · {dps.engine}</p>
   <p>DPS：{dps.basis==='measured-input-estimate'?'實測單次暴擊輸入推估':'配裝模型推估'}（非遊戲實測DPS）。</p>
   <p>全場 DPS：Jerry 舊版 <CompactNumber value={dps.jerry.allDps} smallScientific={.01}/>／參考新版 <CompactNumber value={dps.reference.allDps} smallScientific={.01}/></p>
   <p>主目標 DPS：Jerry 舊版 <CompactNumber value={dps.jerry.primaryDps} smallScientific={.01}/>／參考新版 <CompactNumber value={dps.reference.primaryDps} smallScientific={.01}/></p>
   {dps.engine==='rolling-cutter-dummy-v1'&&dps.observedDps&&<ObservedDpsComparison observed={dps.observedDps} jerry={dps.jerry} reference={dps.reference}/>}
   <p>等級來源：{'levelSource' in dps&&dps.levelSource?(dps.levelSource==='recorded'?'角色手填記錄':'獨立手動試算'):'未記錄'}{dps.basis==='measured-input-estimate'&&'（手填暴擊未套用等級倍率）'}</p>
   <p>迴旋斬 Lv.{dps.level} · {dps.mode==='raid'?'團本':'一般遠征'} · {dps.jerry.inputs.duration} 秒 · {dps.jerry.inputs.targetCount} 目標／每波 {dps.jerry.inputs.targetsHit} 命中。</p>
   {!!dps.unmodeledCards.length&&<p>{dps.unmodeledCards.length} 種特效未納入模型。</p>}
   <details><summary>查看凍結的木樁場景與每目標輸入</summary>
    <p>間隔 {dps.jerry.inputs.gap.toFixed(2)} 秒，受擊間隔 {dps.jerry.inputs.hurtGap} 秒，小怪距離 {dps.jerry.inputs.radius} 公尺，主目標 {dps.boss?'首領':'一般怪'}。</p>
    <p>Jerry 招牌 ×{dps.jerrySignature}，參考招牌 ×{dps.referenceSignature}，燃燒暴擊 {dps.burnCrit?'啟用':'停用'}。</p>
    {dps.measuredCrit!==null&&<p>手填實測單次暴擊：{dps.measuredCrit.toLocaleString('zh-TW')}（只作輸入）。</p>}
    <p>暴擊率 {dps.jerry.inputs.crit.toFixed(2)}%，暴擊倍率 ×{dps.jerry.inputs.critMultiplier.toFixed(3)}；持續傷害 +{dps.jerry.inputs.dotBonus.toFixed(2)}%。</p>
    <ul>{dps.jerry.hits.map((hits,i)=><li key={i}>目標 {i+1}：Jerry 一般／暴擊 {hits.map(x=>x.toLocaleString('zh-TW',{maximumFractionDigits:2})).join('／')}；參考 {dps.reference.hits[i].map(x=>x.toLocaleString('zh-TW',{maximumFractionDigits:2})).join('／')}</li>)}</ul>
    {dps.engine===dummyV2Engine&&<>
     <p>角色血量 {dps.jerry.scene.playerHp}% · 主目標血量 {dps.jerry.scene.primaryHp}% · 每次受傷 {dps.jerry.scene.incomingDamage}</p>
     <details><summary>查看 41 個來源的凍結傷害（Jerry／參考）</summary>
      <p>數值為當時模型分配的傷害。零傷害無法單獨判定特效是否觸發。</p>
      <ul style={{overflowWrap:'anywhere'}}>{dummyV2Sources.map(key=><li key={key}>{sourceNames[key]}：{dps.jerry.report[key].damage}／{dps.reference.report[key].damage}</li>)}</ul>
     </details>
    </>}
    <p>已保存兩種模型完整解析參數、命中值及戰報於配裝存檔碼；不以現行公式回算。</p>
   </details>
  </>:<p>DPS：未記錄（未凍結木樁場景與計算結果）。</p>}
 </div>;
}
function HistoricalSkillLevels({levels}:{levels?:RecordedSkillLevels}){
 const rows=frozenSkillLevelRows(levels);
 return <div className="tier-note" data-history-skill-levels>
  {!rows.length?<p>當時手填技能等級：未記錄（不是 0）。</p>:<details><summary>當時手填技能等級（{rows.length} 筆）</summary>
   <p>只讀當時保存的職業與技能 ID；不判定已學或已啟用，木樁採用等級見當時戰報。不用現在的技能圖鑑回算。</p>
   <ul style={{overflowWrap:'anywhere'}}>{rows.map(({jobId,skillId,level})=><li key={jobId+':'+skillId} data-history-job={jobId} data-history-skill={skillId}>職業 {jobId} · 技能 {skillId} · Lv.{level}</li>)}</ul>
  </details>}
 </div>;
}
export function SimulationProfiles<T extends {recordedSkillLevels?:RecordedSkillLevels}>({workspace,draft,currentResult,snapshotBlocked,onCommitWorkspace}:{workspace:SimulationWorkspace<T>;draft:T;currentResult?:SimulationSnapshotResult;snapshotBlocked:boolean;onCommitWorkspace:(w:SimulationWorkspace<T>,restored?:T)=>boolean}){
 const [name,setName]=useState(''),[message,setMessage]=useState('');
 // Use the existing v1 JSON representation, which omits empty optional socket fields.
 const copy=(value:T):T=>JSON.parse(JSON.stringify(value));
 const active=workspace.activeId?workspace.profiles[workspace.activeId]:undefined;
 const readOnly=!!active&&active.rulesVersionId!==CURRENT_MODEL;
 // Old roles remain inspectable without selecting them or applying current formulas.
 const archived=Object.values(workspace.profiles).filter(p=>p.id!==active?.id&&p.rulesVersionId!==CURRENT_MODEL);
 function select(id:string){
  const profile=workspace.profiles[id];
  if(profile&&profile.rulesVersionId!==CURRENT_MODEL){setMessage('此規則版本尚未接入，未以現行公式替代。請查看下方未接入版本的歷史紀錄。');return;}
  if(readOnly){
   if(!window.confirm('此角色版本尚未接入。切換不會保存目前編輯內容至舊版角色，請先匯出存檔碼。仍要切換？'))return;
   const next=selectSimulationProfile(workspace,id||null);
   if(!onCommitWorkspace(next,copy(profile?.draft??next.unassignedDraft??draft))){setMessage('無法保存角色切換；原角色與草稿未變。');return;}
   setName('');setMessage('已切換，舊版角色與歷史快照未變。');
   return;
  }
  const next=switchSimulationDraft(workspace,id||null,copy(draft));
  setMessage(onCommitWorkspace(next.workspace,copy(next.draft))?'已切換模擬角色，卡冊不變。':'無法保存角色切換；原角色與草稿未變。');
 }
 return <details className="loadout-section simulation-profiles" open>
  <summary>模擬角色與歷史快照</summary>
  <p>模擬角色獨立於原四存檔／四武器方案；不代表實際角色占用，不複製或扣除共用卡冊。</p>
  <p className="tier-note">職業、裝備、素質與天賦沿用下方現有面板。木樁僅使用已支援模型／實測輸入；其他技能與條件被動尚未接入者仍待查。</p>
  <div className="loadout-fields"><label>模擬角色<select aria-label="模擬角色" value={workspace.activeId??''} onChange={e=>select(e.target.value)}><option value="">目前工作區（未另存）</option>{Object.values(workspace.profiles).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>角色名稱<input aria-label="角色名稱" maxLength={80} value={name} disabled={readOnly} onChange={e=>setName(e.target.value)}/></label></div>
  {!currentResult&&<p role="alert">模型結果無法核對，暫停保存與還原歷史快照。</p>}
  {readOnly&&<p className="tier-note">此角色規則版本尚未接入，只能查閱歷史紀錄，不以現行結果覆寫。目前配裝編輯、四格存檔及庫存操作已停用，請切換至現行角色或未另存工作區後再編輯。</p>}
  <div className="loadout-summary-actions">
   <button type="button" disabled={readOnly||!!name&&!name.trim()} onClick={()=>{const id=crypto.randomUUID();const next=saveSimulationProfile(captureSimulationDraft(workspace,copy(draft)),id,name.trim()||'模擬角色 '+(Object.keys(workspace.profiles).length+1),CURRENT_MODEL,copy(draft));if(!onCommitWorkspace(next)){setMessage('無法保存新角色；原角色與草稿未變。');return;}setName('');setMessage('已新增模擬角色；已保存前一角色最新草稿。');}}>新增模擬角色</button>
   <button type="button" disabled={!active||readOnly||!!name&&!name.trim()} onClick={()=>{if(active){setMessage(onCommitWorkspace(saveSimulationProfile(workspace,active.id,name.trim()||active.name,active.rulesVersionId,copy(draft)))?'已儲存角色設定。':'無法保存角色設定；原角色與草稿未變。');}}}>儲存角色設定</button>
   <button type="button" disabled={!active||snapshotBlocked||active.rulesVersionId!==CURRENT_MODEL} onClick={()=>{if(active){
    const next=snapshotSimulationProfile(workspace,active.id,crypto.randomUUID(),new Date().toISOString(),copy(draft),currentResult);
    setMessage(onCommitWorkspace(next)?'已保存配裝快照與當時模型 GS，未記入實際庫存。':'無法保存快照；原紀錄與配裝未變。');
   }}}>保存角色快照</button>
  </div>
  {active&&<details><summary>歷史快照（{active.snapshots.length}）</summary><p>新快照凍結當時模型 GS 及資料覆蓋率，非遊戲實測；DPS 缺場景紀錄不填 0，既有快照無資料不回算。</p><ul>{active.snapshots.map(s=><li key={s.id}><button type="button" disabled={snapshotBlocked||active.rulesVersionId!==CURRENT_MODEL||s.rulesVersionId!==CURRENT_MODEL} onClick={()=>{
   if(!window.confirm('還原此快照並取代目前角色草稿？還原前配置會另存快照，卡冊不變。'))return;
   const saved=snapshotSimulationProfile(workspace,active.id,crypto.randomUUID(),new Date().toISOString(),copy(draft),currentResult);
   const restored=copy(s.draft),next=saveSimulationProfile(saved,active.id,active.name,s.rulesVersionId,restored);
   setMessage(onCommitWorkspace(next,restored)?'已明確還原歷史配置；還原前草稿及模型 GS 另存快照。':'無法保存還原前快照或還原配置；原紀錄與配裝未變。');
  }}>還原 {new Date(s.at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})}</button><small>規則版本：{s.rulesVersionId}</small><HistoricalResult result={s.result}/><HistoricalSkillLevels levels={s.draft.recordedSkillLevels}/></li>)}</ul></details>}
  {!!archived.length&&<details><summary>未接入版本的歷史紀錄</summary>
   <p className="tier-note">僅顯示已保存快照；不切換工作區、不使用現行規則回算、不還原配裝。</p>
   {archived.map(p=><details key={p.id} data-readonly-role-history style={{overflowWrap:'anywhere'}}>
    <summary>{p.name} · {p.snapshots.length} 筆快照</summary>
    <p className="tier-note">角色保存版本：{p.rulesVersionId}</p>
    {!p.snapshots.length?<p>無歷史快照。</p>:<ul>{p.snapshots.map(s=><li key={s.id}>
     <time dateTime={s.at}>{new Date(s.at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})}</time>
     <small> · 規則版本：{s.rulesVersionId}</small><HistoricalResult result={s.result}/><HistoricalSkillLevels levels={s.draft.recordedSkillLevels}/>
    </li>)}</ul>}
   </details>)}
  </details>}
  {message&&<p role="status">{message}</p>}
 </details>;
}
