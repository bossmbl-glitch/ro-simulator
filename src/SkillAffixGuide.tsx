import {ore} from './data/hans-v02831.json';
import {useMemo,useState} from 'react';
import type {Equipment} from './types';
import {equipmentUsableBy,WEAPON_TYPES} from './weapon-filters';
import {
 legendarySkillAffixPool,
 thirdJobReforgeOverview,
 SKILL_AFFIX_RULES,
 THIRD_JOB_LIST,
 type ReforgePreviewKind,
 type SkillAffixEntry,
} from './skill-affix';

const skillHref=(skill:SkillAffixEntry)=>`?page=skills&sk=${encodeURIComponent(skill.id)}`;
const TWO_HAND_LABELS=SKILL_AFFIX_RULES.twoHandWeaponTypes
 .map(code=>WEAPON_TYPES.find(entry=>entry[2]===code)?.[1]??code)
 .join('、');

function SkillPills({skills,highlight=false}:{skills:readonly SkillAffixEntry[];highlight?:boolean}){
 if(!skills.length)return null;
 return <div className="skill-affix-pills">
  {skills.map(skill=><a
   key={skill.id}
   className={'skill-affix-pill'+(highlight?' is-third':'')}
   href={skillHref(skill)}
   title={`查看「${skill.name}」技能說明（${skill.jobName}）`}
  >{skill.name}</a>)}
 </div>;
}

/** Compact legendary skill affix inspector embedded inside EquipmentDetail (keyed by item.id). */
export function EquipmentSkillAffixBox({item,tier}:{item:Equipment;tier:number}){
 const usableThirdJobs=useMemo(
  ()=>THIRD_JOB_LIST.filter(j=>equipmentUsableBy(item,j.id)),
  [item]
 );
 const usableOtherJobs=useMemo(
  ()=>SKILL_AFFIX_RULES.jobs.filter(j=>j.rank<3&&j.id!=='super_novice'&&equipmentUsableBy(item,j.id)),
  [item]
 );
 const snUsable=useMemo(()=>equipmentUsableBy(item,'super_novice'),[item]);
 const defaultJob=usableThirdJobs.length===1?usableThirdJobs[0].id:'';
 const [job,setJob]=useState(defaultJob);

 const pool=useMemo(()=>legendarySkillAffixPool(item,job,tier),[item,job,tier]);
 if(pool.isStarter){
  return <p className="tier-note">初始裝備沒有傳說隨機詞綴。</p>;
 }
 const companion=[...pool.second,...pool.first];
 const useChips=usableThirdJobs.length>0&&usableThirdJobs.length<=4&&pool.highTier;
 const badgeText=pool.isSuperNovice
  ?`T${tier} · 超級初心者（固定一轉技）`
  :pool.highTier
   ?`T${tier} · 可洗二轉／三轉技`
   :`T${tier} · 僅一轉技`;

 return <div className="skill-affix-box">
  <div className="skill-affix-head">
   <span className={'skill-affix-badge'+(pool.highTier&&!pool.isSuperNovice?' is-high':'')}>{badgeText}</span>
   <span className="skill-affix-meta">傷害 +10%～20% · 必換不同技</span>
  </div>
  {(usableThirdJobs.length>0||usableOtherJobs.length>0||snUsable)&&(
   useChips
    ?<div className="skill-affix-picker" role="group" aria-label="預覽洗鍊角色職業">
     <span className="skill-affix-label">洗鍊角色：</span>
     <button type="button" className={'chip'+(job===''?' selected':'')} aria-pressed={job===''} onClick={()=>setJob('')}>未指定</button>
     {usableThirdJobs.map(j=><button key={j.id} type="button" className={'chip'+(job===j.id?' selected':'')} aria-pressed={job===j.id} onClick={()=>setJob(j.id)}>{j.name}</button>)}
     {snUsable&&<button type="button" className={'chip'+(job==='super_novice'?' selected':'')} aria-pressed={job==='super_novice'} onClick={()=>setJob('super_novice')}>超級初心者</button>}
    </div>
    :<label className="skill-affix-select">
     <span>洗鍊角色職業</span>
     <select value={job} onChange={e=>setJob(e.target.value)}>
      <option value="">未指定（不含三轉技）</option>
      {usableThirdJobs.length>0&&<optgroup label="三轉職業（T3+ 加自身三轉技）">
       {usableThirdJobs.map(j=><option key={j.id} value={j.id}>{j.name}</option>)}
      </optgroup>}
      {usableOtherJobs.length>0&&<optgroup label="一轉／二轉職業">
       {usableOtherJobs.map(j=><option key={j.id} value={j.id}>{j.name}</option>)}
      </optgroup>}
      {snUsable&&<optgroup label="特殊職業">
       <option value="super_novice">超級初心者（固定六大一轉技）</option>
      </optgroup>}
     </select>
    </label>
  )}
  {pool.all.length>0?<div className="skill-affix-groups">
   {pool.third.length>0&&<div className="skill-affix-tier">
    <div className="skill-affix-tier-title"><strong>三轉限定詞綴（{pool.third.length} 招）</strong><small>限該三轉角色 T3+ 取得／洗鍊</small></div>
    <SkillPills skills={pool.third} highlight/>
   </div>}
   {companion.length>0&&(companion.length<=8
    ?<div className="skill-affix-tier">
     <div className="skill-affix-tier-title"><strong>{pool.highTier&&!pool.isSuperNovice?'同池二轉／一轉技':'可洗一轉技能'}（{companion.length} 招）</strong><small>共 {pool.all.length} 招進池</small></div>
     <SkillPills skills={companion}/>
    </div>
    :<details className="combat-details skill-affix-more">
     <summary>{pool.highTier&&!pool.isSuperNovice?'展開同池二轉／一轉技':'展開可洗一轉技能'}（{companion.length} 招；全池共 {pool.all.length} 招）</summary>
     <SkillPills skills={companion}/>
    </details>)}
  </div>:<p className="tier-note">此條件下沒有可用的技能詞綴。</p>}
  {pool.notes.length>0&&<ul className="skill-affix-notes">{pool.notes.map(n=><li key={n}>{n}</li>)}</ul>}
  <p className="tier-note"><a href="?page=combat#reforge">前往三轉洗鍊詞綴互動速查 →</a></p>
 </div>;
}

const PREVIEW_KINDS:[ReforgePreviewKind,string][]=[
 ['armor','防具・飾品（通用基準）'],
 ['twohand','雙手武器（排除需盾技）'],
 ['shield','盾牌（排除弓／槍技）'],
];

/** Standalone interactive guide for 3rd-job legendary skill reforge rules. */
export function ReforgeAffixGuide(){
 const [selectedJob,setSelectedJob]=useState<string>(THIRD_JOB_LIST[0]?.id??'rune_knight');
 const [kind,setKind]=useState<ReforgePreviewKind>('armor');
 const [overviewQuery,setOverviewQuery]=useState('');
 const overview=useMemo(()=>thirdJobReforgeOverview(selectedJob,kind),[selectedJob,kind]);
 const allOverviews=useMemo(()=>THIRD_JOB_LIST.map(j=>thirdJobReforgeOverview(j.id,'armor')),[]);
 const filteredOverviews=useMemo(()=>{
  const q=overviewQuery.trim().toLowerCase();
  if(!q)return allOverviews;
  return allOverviews.filter(row=>
   row.job.name.toLowerCase().includes(q)||
   row.third.some(s=>s.name.toLowerCase().includes(q))
  );
 },[allOverviews,overviewQuery]);
 const {reforgeCost}=SKILL_AFFIX_RULES;

 return <div className="combat-section">
  <h2 id="reforge-title">洗鍊礦石與三轉技能詞綴</h2>
  <section className="combat-card" aria-label="洗鍊礦石">
   <h3>{ore.name} #{ore.id}</h3>
   <p>鐵匠 →「升星／洗鍊」→「{ore.tab}」。適用地獄、英雄或章節裝備，先從倉庫取出。{ore.description}。確認後無法復原。</p>
   <p>每次消耗 1 顆{ore.boundFirst&&'（優先扣綁定）'}與卡普拉點數。公告手續費 {ore.announcedFee.toLocaleString('en-US')} 點，實際依伺服器設定，確認前請核對視窗金額。每條詞條有洗鍊次數上限，以遊戲內視窗顯示為準。</p>
   <ul>
    <li>可交易的礦石由地獄Ⅲ、Ⅳ副本王機率掉落，機率未公開。</li>
    <li>綁定帳號的礦石可向遠征副本管理員「兌換」，每週用 {ore.medals} 枚遠征勳章換 {ore.weekly} 顆。</li>
   </ul>
  </section>
  <h3>傳說技能詞綴與三轉洗鍊速查</h3>
  <p className="combat-lead">
   傳說裝備第 5 條詞綴為隨機技能傷害 <strong>+{reforgeCost.minPct}%～{reforgeCost.maxPct}%</strong>。
   <strong>T1～T2</strong> 僅出一轉技能；<strong>T3 以上</strong>出二轉技能，且由<strong>三轉角色</strong>取得或洗鍊時，會額外把該職業的三轉傷害技加入詞綴池（洗鍊以當下操作角色職業為準）。
  </p>

  <section className="combat-card" aria-label="三轉洗鍊詞綴互動查詢">
   <h3>依三轉職業查詢可洗詞綴</h3>
   <div className="reforge-job-grid" role="group" aria-label="選擇三轉職業">
    {THIRD_JOB_LIST.map(j=><button
     key={j.id}
     type="button"
     className={'chip'+(selectedJob===j.id?' selected':'')}
     aria-pressed={selectedJob===j.id}
     onClick={()=>setSelectedJob(j.id)}
    >{j.name}</button>)}
   </div>
   <div className="reforge-kind-row" role="group" aria-label="裝備類型">
    {PREVIEW_KINDS.map(([value,label])=><button
     key={value}
     type="button"
     className={'chip'+(kind===value?' selected':'')}
     aria-pressed={kind===value}
     onClick={()=>setKind(value)}
    >{label}</button>)}
   </div>

   <div className="reforge-result" role="region" aria-label={`${overview.job.name} T3+ 洗鍊池`}>
    <div className="skill-affix-head" aria-live="polite">
     <strong>{overview.job.name}（T3 以上）</strong>
     <span className="skill-affix-meta">共 {overview.total} 招進池（三轉 {overview.third.length} ＋ {overview.companionLabel} {overview.companion.length}）</span>
    </div>
    <div className="skill-affix-tier">
     <div className="skill-affix-tier-title"><strong>三轉限定可洗技能（{overview.third.length} 招）</strong><small>點技能名稱查看說明</small></div>
     <SkillPills skills={overview.third} highlight/>
    </div>
    <div className="skill-affix-tier">
     <div className="skill-affix-tier-title"><strong>同池常駐：{overview.companionLabel}（{overview.companion.length} 招）</strong><small>洗鍊時會一起進池，必換不同技能</small></div>
     <SkillPills skills={overview.companion}/>
    </div>
    {kind==='twohand'&&<p className="combat-note">雙手武器類（{TWO_HAND_LABELS}）自動排除需盾牌技能（盾擊、迴旋盾擊、盾牌衝鋒）。單一武器若有職業或武器類型限制，請直接至裝備頁點開該武器查看精確詞綴池。</p>}
    {kind==='shield'&&<p className="combat-note">盾牌自動排除弓箭手、獵人、神槍手技能。</p>}
   </div>
  </section>

  <details className="combat-details">
   <summary>全部 16 個三轉職業可洗三轉技一覽（T3 以上）</summary>
   <div className="reforge-overview-search">
    <input
     type="search"
     value={overviewQuery}
     onChange={e=>setOverviewQuery(e.target.value)}
     placeholder="反查職業或三轉技（如：龍息、咒術）"
     aria-label="搜尋三轉職業或技能名稱"
    />
   </div>
   {filteredOverviews.length>0&&<ul className="reforge-overview-list" aria-label={`可洗三轉技職業清單（共 ${filteredOverviews.length} 筆）`}>
    {filteredOverviews.map(row=><li key={row.job.id} className="reforge-overview-card">
     <strong className="reforge-overview-job">{row.job.name}</strong>
     <span className="reforge-overview-count" title={`共 ${row.total} 招（三轉 ${row.third.length}＋${row.companionLabel} ${row.companion.length}）`}>三轉 {row.third.length}／共 {row.total} 招</span>
     <div className="reforge-overview-skills"><SkillPills skills={row.third} highlight/></div>
    </li>)}
   </ul>}
   <p className="combat-note reforge-overview-status" role="status" aria-live="polite">
    {overviewQuery.trim()?(filteredOverviews.length>0?`顯示 ${filteredOverviews.length}／${allOverviews.length} 個三轉職業`:`找不到符合「${overviewQuery.trim()}」的三轉職業或技能。`):''}
   </p>
  </details>

  <details className="combat-details">
   <summary>完整洗鍊與排除規則</summary>
   <ul className="combat-key-points">
    <li><strong>花費與重抽</strong>：鐵匠「升星／洗鍊」限傳說裝備，每次消耗 1 個鈽鐳礦石（武器優先）或鈣礦石（防具・飾品優先）＋ {reforgeCost.fee.toLocaleString('zh-TW')} 卡普拉點數；僅重抽選定的那一條詞綴且必換成不同技能，數值在 +{reforgeCost.minPct}%～{reforgeCost.maxPct}% 重新抽取。</li>
    <li><strong>Tier 與職業判定</strong>：T1～T2 出一轉技能（二轉專用裝備如拳刃、書、拳套、樂器、鞭子於 T1～T2 出對應一轉技）；T3 以上出二轉技能，三轉角色洗鍊或掉落時額外加入自身三轉傷害技（不含純增益與控場技能，且須為該裝備可用職業）。</li>
    <li><strong>特殊職業</strong>：忍者與神槍手無二轉，T3 以上維持一轉技，轉三轉（影狼／朧、叛亂者）後再加自身三轉技；<strong>超級初心者</strong>固定從六大一轉職業的可出傷害技抽選。</li>
    <li><strong>固定排除</strong>：冰凍術不會出現；雙手武器類（{TWO_HAND_LABELS}）不出需盾牌技能（盾擊、迴旋盾擊、盾牌衝鋒）；盾牌不出弓箭手、獵人、神槍手技能；限定武器技能（神聖打擊限鈍器、拳套、書本）僅出現在對應武器上。</li>
   </ul>
   <p className="combat-note">來源：HANS 2026-12-10 客戶端靜態規則（HZAF）與遊戲內圖書館；實際洗鍊結果以遊戲內為準。</p>
  </details>
 </div>;
}
