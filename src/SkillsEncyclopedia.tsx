import {defaultProfessionDisplayEnabled,loadDefaultProfessionDisplay} from './default-profession-display';
import {localizedSkillName} from './skills';
import {useEffect,useMemo,useRef,useState} from 'react';
import {BookOpen,ChevronDown,ChevronRight,Clock3,Search,Sparkles,X} from 'lucide-react';
import type {CareerRoute,Skill,SkillCatalog,SkillJob} from './skills';
import {careerRoutes,routeForJob,routeForSkill,RANK_LABELS,searchSkillName,SKILL_TAGS} from './skills';
import './skills.css';
import {HansOfficialArtwork} from './HansOfficialArtwork';
import {resolveHansSkillArtwork,type ArtworkReferencePolicy} from './hans-artwork-reference';
import {SkillCompatibility} from './CombatGuide';
import bossBalance from './data/hans-boss-skill-multipliers.json';
import hans1210 from './data/hans-20261210.json';
import v0260 from './data/hans-v0260.json';

type SkillChange={skillJob?:string;skillRank?:number;query?:string;skillId?:string|null};
type Props={
 jobId:string;rank:number;query:string;selectedId:string|null;
 onChange:(patch:SkillChange,replace?:boolean)=>void;
};
const RECENT_ROUTE_KEY='hans-wiki-skills-recent-route-v1';

const artworkPolicy:ArtworkReferencePolicy=import.meta.env.VITE_JERRY_PRIVATE_ARTWORK==='1'&&import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'
 ?{audience:'private-preview',externalArtworkEnabled:true}:{audience:'public',externalArtworkEnabled:false};
function SkillArtwork({skill,catalog}:{skill:Skill;catalog:SkillCatalog}){
 const fallback=<Sparkles size={25}><title>{skill.name}</title></Sparkles>;
 const reference=resolveHansSkillArtwork(catalog,skill.id,artworkPolicy);
 return <span className="sk-art" aria-hidden="true">
  <HansOfficialArtwork reference={reference} policy={artworkPolicy} fallback={fallback}/>
 </span>;
}

function CareerPicker({jobs,route,onPick}:{jobs:SkillJob[];route:CareerRoute|null;onPick:(route:CareerRoute)=>void}){
 const routes=useMemo(()=>careerRoutes(jobs),[jobs]);
 const firstJobs=jobs.filter(job=>job.rank===1);
 const [editing,setEditing]=useState(false);
 const firstRouteRef=useRef<HTMLButtonElement>(null);
 const focusAfterChoose=useRef(false);
 useEffect(()=>{
  if(focusAfterChoose.current&&route){firstRouteRef.current?.focus();focusAfterChoose.current=false;}
 },[route?.id,editing]);
 const visibleBases=!route||editing;
 const selectBase=(baseId:string)=>{
  const next=routes.find(item=>item.base.id===baseId);
  if(next){focusAfterChoose.current=true;onPick(next);setEditing(false);}
 };
 const selectedRoutes=route?routes.filter(item=>item.base.id===route.base.id):[];
 return <section className="sk-career-picker" aria-label="選擇職業路線">
  <div className="sk-career-title">
   <strong>選擇起始職業</strong>
   {route&&<button type="button" className="sk-change-base" aria-expanded={editing} onClick={()=>setEditing(value=>!value)}>
    {editing?'收合職業':'更換職業'} <ChevronDown size={15} aria-hidden="true"/>
   </button>}
  </div>
  {visibleBases?<div className="sk-base-grid" role="group" aria-label="起始職業">
    {firstJobs.map(job=><button key={job.id} type="button" className={'sk-base-choice'+(route?.base.id===job.id?' active':'')} aria-pressed={route?.base.id===job.id} onClick={()=>selectBase(job.id)}>{job.name}</button>)}
   </div>:<div className="sk-base-current"><strong>{route?.base.name}</strong><span>一轉起始職業</span></div>}
  {route&&<div className="sk-branch-picker" role="group" aria-label="轉職路線">
   <strong>選擇轉職路線</strong>
   <div className="sk-route-grid">
    {selectedRoutes.map((candidate,index)=><button type="button" key={candidate.id} ref={index===0?firstRouteRef:undefined}
     className={'sk-route-choice'+(candidate.id===route.id?' active':'')}
     aria-pressed={candidate.id===route.id} onClick={()=>onPick(candidate)}>
     <span className="sk-route-labels"><b>{candidate.second?.name||candidate.base.name}</b><small>{candidate.third?.name||(candidate.base.id==='super_novice'?'擴充職業（可學六大一轉＋專屬 2 招）':'尚無三轉職業資料')}</small></span>
     {candidate.id===route.id?<span className="sk-route-current">已選擇</span>:<ChevronRight size={18} aria-hidden="true"/>}
    </button>)}
   </div>
  </div>}
  {route&&<p className="sk-path-summary" aria-live="polite">
   目前路線：{route.jobs.map(job=>job.name).join(' → ')}
  </p>}
 </section>;
}

// HANS V0.17.3 RO_NOAREA: area bonuses are added to the damage bonus for these skills.
const AREA_TO_DAMAGE=new Set(['arrow_vulcan','back_stab','earth_spike','jupitel_thunder','steal_coin']);

function SkillDetail({skill,reviewedAt,jobs}:{skill:Skill;reviewedAt:string;jobs:SkillJob[]}){
 const modifiers=bossBalance.jobs as Record<string,Record<string,number>>;
 const bossJobs=jobs.filter(job=>modifiers[job.id]?.[skill.id]!=null);
 const advMatches=hans1210.advancedThirdJob.entries.flatMap(entry=>
  entry.skills.filter(item=>item.id===skill.id).map(item=>({entry,item}))
 );
 const labels=[...new Set(skill.tags.map(x=>SKILL_TAGS[x]).filter((x):x is string=>Boolean(x)))];
 return <div className="sk-detail">
  <div className="sk-detail-head">
   <strong>{skill.name}</strong>
   {skill.originalName!==skill.name&&<span>{skill.originalName}</span>}
  </div>
  <div className="sk-facts">
   {(skill.cooldown!==null||defaultProfessionDisplayEnabled)&&<span><Clock3 size={14}/>基礎冷卻 {skill.cooldown===null?'待確認':skill.cooldown+' 秒'}</span>}
   {(skill.baseDamage!=null||defaultProfessionDisplayEnabled)&&<span>基礎傷害 {skill.baseDamage??'待確認'}</span>}
   {labels.map(label=><span key={label}>{label}</span>)}
  </div>
  {skill.description?<div className="sk-description"><b>技能介紹</b><p>{skill.description}</p></div>:
   <div className="sk-description sk-limited"><b>技能介紹尚待補齊</b><p>目前審核的 HANS 資料沒有可直接核實的繁體中文效果說明；僅列出已登錄的名稱、圖示與可確認的技能資訊。</p></div>}
  {skill.upgradeDescription&&<div className="sk-description"><b>升級效果</b><p>{skill.upgradeDescription}</p></div>}
  {!!bossJobs.length&&<div className="sk-description">
   <b>首領／菁英傷害倍率 · V{bossBalance.version}</b>
   {bossJobs.map(job=><p key={job.id}>{job.name}：×{modifiers[job.id][skill.id]}</p>)}
   <p className="sk-source-note">限此職業對首領或菁英怪的指定技能來源傷害，一般怪不變；不代表治療量、所有召喚物攻擊或最終 DPS。</p>
  </div>}
  {!!advMatches.length&&<div className="sk-description">
   <b>進階三轉招牌技能增幅{!defaultProfessionDisplayEnabled&&' · '+hans1210.date}（轉生 {hans1210.advancedThirdJob.rebirthRequired} 次以上）</b>
   {advMatches.map(({entry,item})=><p key={entry.jobId}>{entry.jobName}（{entry.transcendentName}）：一般遠征 ×{item.expedition} · 團本 ×{item.raid}</p>)}
   <p className="sk-source-note">非 PvP 模式生效；需三轉角色且轉生 {hans1210.advancedThirdJob.rebirthRequired} 次以上。{defaultProfessionDisplayEnabled?'目前':'V'+v0260.version+' 起'}可改選其他招，這是沒選過時的倍率。</p>
  </div>}
  {skill.id==='new_moon_kick'&&<div className="sk-description">
   <b>合體怪相性{!defaultProfessionDisplayEnabled&&' · HANS V0.17.3'}</b>
   <p>這招的新版本對主要合體怪目標增加濺射處理，能作用於其代表的普通怪群；不是所有技能都有同樣規則。怪物合體須由伺服器啟用，且僅限符合條件的單人遠征。</p>
   <a href="?page=combat#merge">查看怪物合體機制</a>
  </div>}
  {AREA_TO_DAMAGE.has(skill.id)&&<div className="sk-description">
   <b>範圍加成改算傷害{!defaultProfessionDisplayEnabled&&' · HANS V0.17.3'}</b>
   <p>針對這招取得的範圍加成（例如這招的技能強化），會以相同百分比併入傷害加成，和這招的其他傷害加成相加。角色通用的「範圍」能力不適用這項換算。</p>
   <p className="sk-source-note">依遊戲程式的傷害公式整理，未經實戰測試。</p>
  </div>}
  <details className="combat-details sk-compatibility"><summary>傷害詞條與套用條件</summary><SkillCompatibility skillId={skill.id} skillName={skill.name}/></details>
  {(skill.cooldown!==null||skill.baseDamage!=null)&&<p className="sk-source-note">基礎值會受技能等級、角色屬性與天賦等效果影響。</p>}
  <p className="sk-source-note">{!defaultProfessionDisplayEnabled&&<>{skill.translationState==='wiki-zh'?'依 HANS 效果整理':'HANS 遊戲資料'} · {reviewedAt}</>}</p>
  <p className="sk-source-note sk-term-links">標籤意思（光環、遠程打擊、地面、穿透）：<a href="?page=combat#terms">詞條說明</a> · <a href="?page=combat#overflow">溢出轉傷害</a></p>
 </div>;
}

// 進階三轉的招牌技能多半是一、二轉技能，在三轉分頁看不到，所以依職業路線另外列出。
function AdvancedThirdSummary({job,skills,onOpen}:{job:SkillJob;skills:{id:string;rank:string}[];onOpen:(id:string)=>void}){
 const adv=hans1210.advancedThirdJob;
 const entry=adv.entries.find(item=>item.jobId===job.id);
 if(!entry&&!adv.excludedThirdJobs.includes(job.id))return null;
 return <section className="sk-advanced" aria-label={job.name+'的進階三轉加強'}>
  <strong>進階三轉（三轉且轉生 {adv.rebirthRequired} 次）加強了什麼</strong>
  {entry?entry.skills.map(item=>{
   const rank=skills.find(skill=>skill.id===item.id)?.rank;
   return <button type="button" key={item.id} onClick={()=>onOpen(item.id)}>
    <b>{item.name}</b>{rank?<small>{rank}技能</small>:null}
    <span>一般遠征 ×{item.expedition} · 團本 ×{item.raid}</span>
   </button>;
  }):<p>{job.name}沒有招牌技能增幅，只能解鎖轉生職外觀。</p>}
  <p className="sk-source-note">{defaultProfessionDisplayEnabled?'目前':'V'+v0260.version+' 起'}可自選招牌技能：轉生 {v0260.signature.slotRebirths.join('／')} 次各開一格，從一轉～三轉的傷害技能挑選；上面是沒選過時的原本招牌技能，自選後倍率待驗證。<a href="?page=events#signature-pick">自選招牌技能說明</a></p>
  <p className="sk-source-note">{entry?'PvP 不適用。':''}<a href="?page=events#advanced-third">進階三轉說明</a></p>
 </section>;
}

interface SkillGroup {id:string;name:string;rank:number|null;skills:Skill[]}
export function SkillsEncyclopedia({jobId,rank,query,selectedId,onChange}:Props){
 const [data,setData]=useState<SkillCatalog|null>(null);
 const [error,setError]=useState('');
 const restored=useRef(false);
 const entryOnLoad=useRef(selectedId);
 useEffect(()=>{
  if(!data||!entryOnLoad.current)return;
  const id=entryOnLoad.current;entryOnLoad.current=null;
  const frame=requestAnimationFrame(()=>document.getElementById('skill-entry-'+id)?.scrollIntoView({block:'start'}));
  return ()=>cancelAnimationFrame(frame);
 },[data]);
 useEffect(()=>{
  const ac=new AbortController();
  const request:Promise<SkillCatalog>=defaultProfessionDisplayEnabled?loadDefaultProfessionDisplay().then(result=>result.skills):fetch(import.meta.env.BASE_URL+'data/skills.json?schema=1',{signal:ac.signal,cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('skills HTTP '+r.status);return r.json()});
  request.then((result:SkillCatalog)=>{
    if(ac.signal.aborted)return;
    if(result.server!=='hans'||result.schemaVersion!==1||result.jobs.length!==40)
     throw Error('技能圖鑑資料版本不相容');
    setData({...result,skills:result.skills.map(skill=>({...skill,name:localizedSkillName(skill)}))});
   })
   .catch(e=>{if(!ac.signal.aborted&&e.name!=='AbortError')setError('技能資料載入失敗，請重新整理頁面。')});
  return ()=>ac.abort();
 },[]);
 useEffect(()=>{
  if(!data||restored.current)return;
  restored.current=true;
  const params=new URLSearchParams(window.location.search);
  if(jobId!=='all'||query.trim()||selectedId||params.has('sj')||params.has('sk'))return;
  try {
   const stored=window.localStorage.getItem(RECENT_ROUTE_KEY);
   if(stored&&careerRoutes(data.jobs).some(route=>route.id===stored))
    onChange({skillJob:stored},true);
  }catch{/* Storage is optional in private browsing. */}
 },[data,jobId,query,selectedId,onChange]);
 const searching=Boolean(query.trim());
 const selectedRoute=useMemo(()=>{
  if(!data)return null;
  if(jobId!=='all')return routeForJob(data.jobs,jobId);
  if(!searching&&selectedId)return routeForSkill(data.jobs,selectedId);
  return null;
 },[data,jobId,selectedId,searching]);
 const groups=useMemo<SkillGroup[]>(()=>{
  if(!data)return [];
  const byId=new Map(data.skills.map(skill=>[skill.id,skill]));
  if(searching){
   const ids=new Set(data.jobs.filter(job=>rank===0||job.rank===rank).flatMap(job=>job.skills));
   const matches=data.skills.filter(skill=>ids.has(skill.id)&&searchSkillName(skill,query));
   return matches.length?[{id:'search',name:'技能搜尋結果',rank:null,skills:matches}]:[];
  }
  if(!selectedRoute)return [];
  return selectedRoute.jobs.filter(job=>rank===0||job.rank===rank).map(job=>({
   id:job.id,name:job.name,rank:job.rank,
   skills:job.skills.map(id=>byId.get(id)).filter((skill):skill is Skill=>Boolean(skill))
  })).filter(group=>group.skills.length);
 },[data,selectedRoute,rank,query,searching]);
 const matchingJobs=useMemo(()=>{
  if(!data||!searching)return [];
  const q=query.trim().toLocaleLowerCase();
  return data.jobs.filter(job=>job.name.toLocaleLowerCase().includes(q)||job.id.toLowerCase().includes(q)).slice(0,10);
 },[data,searching,query]);
 const total=groups.reduce((sum,group)=>sum+group.skills.length,0);
 const chooseRoute=(route:CareerRoute)=>{
  try{window.localStorage.setItem(RECENT_ROUTE_KEY,route.id);}catch{/* Not available in private browsing. */}
  onChange({skillJob:route.id,query:'',skillRank:0,skillId:null},false);
 };
 const clearSearch=()=>onChange({query:'',skillId:null},true);
 return <div className="skills-encyclopedia">
  {error&&<div className="sk-empty" role="alert">{error}</div>}
  {!data&&!error&&<div className="sk-empty">讀取技能資料中…</div>}
  {data&&<>
   <div className="sk-filter-panel">
    <label className="sk-search"><Search size={18}/><input type="search" aria-label="搜尋職業技能" placeholder="技能、職業或效果" value={query} onChange={e=>onChange({query:e.target.value,skillId:null},true)}/>
     {query&&<button type="button" aria-label="清除技能搜尋" onClick={clearSearch}><X size={18}/></button>}
    </label>
    {searching?<p className="sk-search-scope">搜尋所有職業</p>:
     <CareerPicker jobs={data.jobs} route={selectedRoute} onPick={chooseRoute}/>}
    {(selectedRoute||searching)&&<div className="sk-rank-choices" role="group" aria-label="技能轉職階段">
     {([0,1,2,3] as const).map(r=><button key={r} type="button" className={rank===r?'active':''} aria-pressed={rank===r}
      onClick={()=>onChange({skillRank:r,skillId:null},false)}>{r===0?'全部階段':RANK_LABELS[r]}</button>)}
    </div>}
   </div>
   {searching&&matchingJobs.length>0&&<div className="sk-matching-jobs">
    <strong>符合的職業</strong>
    <div>{matchingJobs.map(job=><button type="button" key={job.id} onClick={()=>{const route=routeForJob(data.jobs,job.id);if(route)chooseRoute(route);}}>{job.name}</button>)}</div>
   </div>}
   {selectedRoute&&!searching&&<p className="sk-result-count" aria-live="polite">符合 {total} 筆技能 · {groups.length} 個轉職階段</p>}
   {selectedRoute?.base.id==='super_novice'&&!searching&&<p className="sk-source-note">超級初心者除以下 2 招專屬技能外，對局中可學習六大一轉職業（劍士、魔法師、弓箭手、服事、盜賊、商人）共 48 招基本技能；一轉主動技能升級固定為傷害 +25%、一轉被動技能鎖定不升級。每多帶一種不同一轉職業的技能，全傷害 +5%（最多 6 種 +30%）、破格一擊傷害 +8%（最多 +48%）。</p>}
   {searching&&<p className="sk-result-count" aria-live="polite">搜尋到 {total} 種技能{rank!==0?' · '+RANK_LABELS[rank]:''}</p>}
   {selectedRoute?.third&&!searching&&<AdvancedThirdSummary job={selectedRoute.third} onOpen={id=>onChange({skillId:id,skillRank:0},false)}
    skills={selectedRoute.jobs.flatMap(job=>job.skills.map(id=>({id,rank:job.rank?RANK_LABELS[job.rank]:''})))}/>}
   {groups.length?<div className="sk-groups">
    {groups.map(group=><section className="sk-group" key={group.id} aria-label={group.name+'技能'}>
     <header className="sk-group-title"><div><strong>{group.name}</strong>{group.rank!==null&&<small>{RANK_LABELS[group.rank]}</small>}</div><span>{group.skills.length} 技能</span></header>
     <div className="sk-list">
      {group.skills.map(skill=><div className="sk-list-entry" id={'skill-entry-'+skill.id} key={skill.id}>
       <button type="button" className={'sk-result'+(selectedId===skill.id?' active':'')} aria-expanded={selectedId===skill.id}
        onClick={()=>onChange({skillId:selectedId===skill.id?null:skill.id},true)}>
        <SkillArtwork skill={skill} catalog={data}/>
        <span className="sk-result-copy"><strong>{skill.name}</strong><small>{skill.description||skill.originalName}{skill.cooldown!==null?' · 冷卻 '+skill.cooldown+'s':''}</small></span>
        <ChevronDown size={18} className={selectedId===skill.id?'sk-rotated':''}/>
       </button>
       {selectedId===skill.id&&<SkillDetail skill={skill} jobs={data.jobs} reviewedAt={data.source.version ? data.reviewedAt+" · V"+data.source.version : data.reviewedAt}/>}
      </div>)}
     </div>
    </section>)}
   </div>:searching?<div className="sk-empty"><p>找不到符合的技能或職業。</p><button type="button" onClick={clearSearch}>清除搜尋</button></div>:
    !selectedRoute?<div className="sk-select-prompt">請先選擇上方起始職業，或直接搜尋技能名稱。</div>:
    <div className="sk-empty">目前轉職階段沒有可顯示的技能，請選擇其他階段。</div>}
   <p className="sk-bottom-note"><BookOpen size={15}/>只收錄經審核的 HANS 遊戲登錄技能。尚未核實的技能敘述、等級變化及公式不會套用其他 RO 伺服器資料。</p>
   <p className="sk-source-note sk-term-links">名詞對照：<a href="?page=combat#terms">詞條說明</a> · <a href="?page=combat#overflow">溢出轉傷害</a></p>
  </>}
 </div>;
}
