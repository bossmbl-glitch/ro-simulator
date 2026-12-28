import {useEffect,useMemo,useState} from 'react';
import {jobSkillReference} from './job-skill-reference';
import {localizedSkillName,RANK_LABELS,SKILL_TAGS,type SkillCatalog} from './skills';

export function LoadoutJobSkillReference({job}:{job:string}){
 const [open,setOpen]=useState(false);
 const [catalog,setCatalog]=useState<SkillCatalog|null>(null);
 const [error,setError]=useState(false);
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
 const groups=useMemo(()=>{try{return catalog?jobSkillReference(catalog,job):null}catch{return null}},[catalog,job]);
 return <details className="loadout-stat-baseline" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>目前職業技能與被動參照</summary>
  <section aria-label="目前職業技能參照">
   <p className="loadout-effects">依目前配裝職業及圖鑑登錄的前置職業列出技能；不是已學技能清單。實際技能等級、被動與進階三轉啟用、DPS 仍需核對，未自動計入。</p>
   {open&&(error?<p role="alert">技能圖鑑載入失敗，收合後重試。</p>:!catalog?<p role="status">讀取 HANS 技能資料…</p>:!groups?<p role="status">目前職業或職業路線資料待確認，不套用其他職業技能。</p>:<>
    <p className="loadout-effects">HANS 圖鑑來源版 {catalog.source.version??'未記錄'}；整理日期 {catalog.reviewedAt}。非目前遊戲實測。</p>
    {job==='super_novice'&&<p className="loadout-effects">只列圖鑑直接登錄的專屬技能；可學習的其他技能及實際啟用尚未在此核對。</p>}
    {groups.map(({job:entry,entries})=><div key={entry.id} data-skill-job={entry.id}>
     <h3>{RANK_LABELS[entry.rank]??'階段待核'} · {entry.name}</h3>
     <ul>{entries.map(({id,skill})=><li key={id} data-skill-id={id}>
      {skill?<><a href={'?page=skills&sj='+encodeURIComponent(entry.id)+'&sk='+encodeURIComponent(id)}>{localizedSkillName(skill)}</a>
      {skill.tags.includes('passive')&&<small> · 圖鑑標記被動</small>}
      <small> · {Array.from(new Set(skill.tags.filter(t=>t!=='passive').map(t=>SKILL_TAGS[t]).filter(Boolean))).join('、')||'類型待核'}</small>
      </>:<span>{id} · 資料缺失待確認</span>}
     </li>)}</ul>
    </div>)}
   </>)}
  </section>
 </details>
}
