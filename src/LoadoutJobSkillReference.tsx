import {useEffect,useMemo,useState} from 'react';
import {jobSkillReference,referenceSkillFields,unmatchedSkillIds,roleTalentSkillLinks} from './job-skill-reference';
import {useTalentCatalog} from './useTalentCatalog';
import {hansSkillComponent} from './hans-skill-components';
import {formatValue} from './card-loadout';
import {skillBonusRows,type GearSkillBonus} from './job-skill-bonuses';
import type {loadoutTalentEffects} from './loadout-talents';
import {localizedSkillName,RANK_LABELS,SKILL_TAGS,type SkillCatalog} from './skills';

function SkillReferenceFields({id,skill,version,catalogSha,level}:{id:string;skill:SkillCatalog['skills'][number];version:unknown;catalogSha:unknown;level:number|undefined}){
 const fields=referenceSkillFields(id,skill,version);
 const latest=hansSkillComponent(id,catalogSha,level);
 return <details><summary>圖鑑基礎資料（唯讀）</summary>
  <dl className="loadout-status-breakdown" data-skill-reference-fields>
   <div><dt>圖鑑來源版</dt><dd>{fields.version??'待核'}</dd></div>
   <div><dt>圖鑑基傷</dt><dd>{fields.baseDamage??'待核'}</dd></div>
   <div><dt>圖鑑冷卻</dt><dd>{fields.cooldown===null?'待核':fields.cooldown+' 秒'}</dd></div>
   <div><dt>升級描述</dt><dd>{fields.upgradeDescription??'待核'}</dd></div>
  </dl><small>圖鑑基礎值不代表目前已學等級、實戰傷害或實際冷卻。</small>
  <section aria-label="HANS公開技能參數快照">
   <h4>12/29 HANS 公開來源（獨立參考）</h4>
   {!latest?<p>技能圖鑑版本與已審核資料不符，待重新核對。</p>:<>
    <p className="loadout-effects">靜態來源 SHA {latest.source.sha256.slice(0,12)}…，版號未核定；不是 Jerry 平衡版本。係數只是一段登錄公式，不是實際技能總傷、冷卻、合法等級或 DPS。</p>
    <dl className="loadout-status-breakdown">
     <div><dt>登錄基礎冷卻</dt><dd>{latest.cooldown===null?'待核':latest.cooldown+' 秒'}</dd></div>
     <div><dt>單一已核公式基礎參數</dt><dd>{latest.component?.base??'待核'}</dd></div>
     <div><dt>每級基礎參數增幅</dt><dd>{latest.component?formatValue(latest.component.levelGrowth*100)+'%':'待核'}</dd></div>
     <div><dt>手填等級代入基礎參數</dt><dd data-hans-component-value>{latest.value===null?'待核／需正整數記錄':formatValue(latest.value)}</dd></div>
    </dl><small>使用基礎參數 ×（1＋每級增幅 ×（手填等級−1））；其他傷害、命中、職業、天賦、裝備、卡片及條件均未套入。</small>
   </>}
  </section>
 </details>;
}

export function LoadoutJobSkillReference({job,gearSkillDamage,talents,levels,onLevel,packedTalent}:{job:string;gearSkillDamage:GearSkillBonus[];talents:ReturnType<typeof loadoutTalentEffects>;levels:Readonly<Record<string,number>>;onLevel:(id:string,raw:string)=>void;packedTalent:string}){
 const [open,setOpen]=useState(false);
 const [catalog,setCatalog]=useState<SkillCatalog|null>(null);
 const [error,setError]=useState(false);
 const {data:talentData,error:talentError}=useTalentCatalog(open);
 useEffect(()=>{
  if(!open||catalog)return;
  const controller=new AbortController();
  setError(false);
  fetch(import.meta.env.BASE_URL+'data/skills.json?schema=1',{signal:controller.signal,cache:'no-cache'})
   .then(response=>{if(!response.ok)throw Error('skills HTTP');return response.json()})
   .then((data:SkillCatalog)=>{
    if(data.server!=='hans'||data.schemaVersion!==1||!Array.isArray(data.jobs)||!Array.isArray(data.skills)||!data.source||typeof data.reviewedAt!=='string')throw Error('invalid catalog');
    setCatalog(data);
   }).catch(err=>{if(err.name!=='AbortError')setError(true)});
  return ()=>controller.abort();
 },[open,catalog]);
 const bonuses=skillBonusRows(gearSkillDamage,talents.applied);
 const groups=useMemo(()=>{try{return catalog?jobSkillReference(catalog,job):null}catch{return null}},[catalog,job]);
 const unmatched=groups?unmatchedSkillIds(groups,bonuses.keys()):[];
 const learned=useMemo(()=>catalog&&talentData?roleTalentSkillLinks(catalog,talentData,job,packedTalent):null,[catalog,talentData,job,packedTalent]);
 return <details className="loadout-stat-baseline" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>目前職業技能與被動參照</summary>
  <section aria-label="目前職業技能參照">
   <p className="loadout-effects">依目前配裝職業及圖鑑登錄的前置職業列出技能；不是已學技能清單。實際技能等級、被動與進階三轉啟用、DPS 仍需核對，未自動計入。</p>
   {open&&(error?<p role="alert">技能圖鑑載入失敗，收合後重試。</p>:!catalog?<p role="status">讀取 HANS 技能資料…</p>:!groups?<p role="status">目前職業或職業路線資料待確認，不套用其他職業技能。</p>:<>
    <p className="loadout-effects">HANS 圖鑑來源版 {catalog.source.version??'未記錄'}；整理日期 {catalog.reviewedAt}。非目前遊戲實測。</p>
    {job==='super_novice'&&<p className="loadout-effects">只列圖鑑直接登錄的專屬技能；可學習的其他技能及實際啟用尚未在此核對。</p>}
    <p className="loadout-effects">目前已計入的裝備詞綴與天賦專屬增傷以同一計算來源顯示。未列出不等於零；條件效果、通用傷害和實際技能等級仍未換算為單招 DPS。</p>
    <p className="loadout-effects">可記錄你手填的目前角色／職業技能等級；空白代表未記錄，0 為明確手填值。未驗證遊戲學習門檻，不改面板。現行十字斬首者木樁會採用迴旋斬 1–30 級記錄，可手動覆寫。切換角色保存其各自紀錄。</p>
    {talents.error&&<p role="status">天賦資料未能核對，現有貢獻不包含該天賦配點。</p>}
    {talentError?<p role="status">天賦學習節點無法載入；不推定角色已學。</p>:!learned?<p role="status">核對天賦學習節點…</p>:<>
     <p className="loadout-effects">天賦學習節點依 HANS 天賦快照 {talentData?.sourceCommit}（{talentData?.sourceDate}）及上述技能圖鑑的職業註冊、原名和圖示對應；兩份快照來源分開，僅表示本機天賦模擬配點，不代表遊戲實際已學或技能等級。</p>
     {learned.problem&&<p role="status">{learned.problem}</p>}
     {learned.rows.some(row=>!row.skillId)&&<details><summary>無法核對的學習節點</summary><ul>{learned.rows.filter(row=>!row.skillId).map(row=><li key={row.nodeId}>{row.label} · {row.nodeId}（待核）</li>)}</ul></details>}
     {!!learned.unlinkedPaths.length&&<details><summary>無法核對技能關聯的進階路線</summary><ul>{learned.unlinkedPaths.map(row=><li key={row.nodeId}>{row.label} · {row.nodeId}（待核）</li>)}</ul></details>}
    </>}
    {groups.map(({job:entry,entries})=><div key={entry.id} data-skill-job={entry.id}>
     <h3>{RANK_LABELS[entry.rank]??'階段待核'} · {entry.name}</h3>
     <ul>{entries.map(({id,skill})=><li key={id} data-skill-id={id}>
      {skill?<><a href={'?page=skills&sj='+encodeURIComponent(entry.id)+'&sk='+encodeURIComponent(id)}>{localizedSkillName(skill)}</a>
      {skill.tags.includes('passive')&&<small> · 圖鑑標記被動</small>}
      <small> · {Array.from(new Set(skill.tags.filter(t=>t!=='passive').map(t=>SKILL_TAGS[t]).filter(Boolean))).join('、')||'類型待核'}</small>
      {learned?.rows.filter(row=>row.skillId===id).map(row=><small key={row.nodeId} data-talent-skill-state={row.state}> · 學習節點 {row.state==='selected'?'已選（天賦 '+row.rank+' 點）':row.state==='not-selected'?'未選':row.state==='unrecorded'?'未保存配點':'待核'}</small>)}
      {learned?.rows.filter(row=>row.skillId===id&&row.selectedPaths.length).map(row=><details key={'paths:'+row.nodeId}>
       <summary>已選進階技能路線節點（{row.selectedPaths.length} 筆）</summary>
       <p className="loadout-effects">依已審核三轉天賦同分支的明確路線關聯顯示目前配點；只讀來源描述，不由描述猜測傷害、冷卻、觸發或實戰數值。</p>
       <ul>{row.selectedPaths.map(path=><li key={path.nodeId} data-talent-skill-path={path.nodeId}>{path.label} · {path.rank} 點 · {path.summary}</li>)}</ul>
      </details>)}
      <label style={{display:'inline-flex',alignItems:'center',gap:4,flexWrap:'wrap',marginInlineStart:8}}>手填等級 <input aria-label={'手填等級 '+localizedSkillName(skill)} style={{width:74,maxWidth:'100%'}} type="number" inputMode="numeric" min={0} step={1} placeholder="未記錄" value={Object.hasOwn(levels,id)?levels[id]:''} onChange={event=>{if(!event.currentTarget.validity.badInput)onLevel(id,event.currentTarget.value)}}/></label>
       <SkillReferenceFields id={id} skill={skill} version={catalog.source.version} catalogSha={catalog.source.sha256} level={levels[id]}/>
      </>:<span>{id} · 資料缺失待確認</span>}
      {skill&&bonuses.get(id)&&<details>
       <summary>已計專屬增傷 {formatValue(bonuses.get(id)!.value)}%</summary>
       <dl className="loadout-status-breakdown">{bonuses.get(id)!.sources.map(({label,value},index)=><div key={label+':'+index}><dt>{label}</dt><dd>{value>0?'+':''}{formatValue(value)}%</dd></div>)}</dl>
      </details>}
     </li>)}</ul>
    </div>)}
    {!!unmatched.length&&<section aria-label="目前職業未匹配專屬加成">
     <h3>目前職業未匹配專屬加成</h3><p className="loadout-effects">已計詞綴或天賦來源，但目前職業圖鑑無法核對精確技能 ID；不代表適用、已學或單招 DPS。</p>
     <ul>{unmatched.map(id=><li key={id}>{id} · {formatValue(bonuses.get(id)!.value)}%<dl className="loadout-status-breakdown">{bonuses.get(id)!.sources.map(({label,value},i)=><div key={label+':'+i}><dt>{label}</dt><dd>{value>0?'+':''}{formatValue(value)}%</dd></div>)}</dl></li>)}</ul>
    </section>}
    {Object.entries(levels).filter(([id])=>!groups.some(group=>group.entries.some(entry=>entry.id===id&&entry.skill))).map(([id,value])=><p key={id} className="loadout-effects">舊紀錄 {id}：{value}（圖鑑無法核對，此值保留但未套用） <button type="button" onClick={()=>onLevel(id,'')}>清除這筆紀錄</button></p>)}
   </>)}
  </section>
 </details>
}
