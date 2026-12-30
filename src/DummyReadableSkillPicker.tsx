import {useId,useState} from 'react';
import {localizedSkillName} from './skills';
import {learningLabel,selectableDummySkills,type SkillLinkRow} from './current-dummy-skill';
import './dummy-observed-skill.css';

type PickerFilter='all'|'selected'|'unconfirmed';
type SkillPickerProps={rows:readonly SkillLinkRow[];skill:string;onSkill:(id:string)=>void;label?:string;allowSelectedBlocked?:boolean;placeholder?:string};
const modelLabel=(row:SkillLinkRow)=>row.model==='cutter'?'配裝推估 · 非實戰':row.model==='measured'?'自動公式待補':row.model==='passive'?'被動 · 不作直傷試算':'模型待核';
/** Native select is retained for platform accessibility. The explicit search
 * panel provides large, keyboard-operable rows without hiding model limits. */
export function DummyReadableSkillPicker({rows,skill,onSkill,label='實測技能',allowSelectedBlocked=false,placeholder='請選擇此職業圖鑑技能'}:SkillPickerProps){
 const panelId=useId();
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[filter,setFilter]=useState<PickerFilter>('all');
 const active=selectableDummySkills(rows);
 const visibleRows=[...active,...rows.filter(row=>!row.skill||row.passive)].filter(row=>{
  const q=query.trim().toLocaleLowerCase();
  const searchable=[row.skill&&localizedSkillName(row.skill),row.skill?.originalName,row.id,learningLabel(row),modelLabel(row)].filter(Boolean).join(' ').toLocaleLowerCase();
  return (!q||searchable.includes(q))&&(filter==='all'||filter==='selected'&&row.learning==='selected'&&!row.blocked||filter==='unconfirmed'&&row.learning!=='selected'&&!row.blocked);
 });
 function choose(id:string,fromGrid=false){
  setOpen(false);if(id!==skill)onSkill(id);
  if(fromGrid)requestAnimationFrame(()=>{
   const select=Array.from(document.querySelectorAll<HTMLSelectElement>('.dummy-readable-skill-control select')).find(e=>e.getAttribute('aria-label')===label)
    ??document.querySelector<HTMLSelectElement>('.dummy-readable-skill-control select');
   select?.focus({preventScroll:true});
  });
 }
 return <div className="dummy-readable-skill-picker">
  <div className="dummy-readable-skill-control">
   <label>{label}<select aria-label={label} value={skill} onChange={e=>choose(e.target.value)}>
    <option value="">{placeholder}</option>{active.map(row=><option key={row.id} value={row.id} disabled={row.blocked&&!(allowSelectedBlocked&&row.id===skill)}>{localizedSkillName(row.skill!)} · {learningLabel(row)} · {modelLabel(row)}</option>)}
   </select></label>
   <button type="button" className="dummy-skill-open" aria-expanded={open} aria-controls={panelId} onClick={()=>setOpen(v=>!v)}>{open?'收合技能清單':'放大搜尋技能'}</button>
  </div>
  {open&&<section id={panelId} className="dummy-readable-skill-panel" aria-label="技能搜尋與選擇" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();setOpen(false);e.currentTarget.parentElement?.querySelector<HTMLButtonElement>('.dummy-skill-open')?.focus()}}}>
   <label>搜尋技能<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="中文名稱、技能 ID 或狀態" aria-label={'搜尋'+label}/></label>
   <div className="dummy-readable-skill-filters" aria-label="技能學習狀態篩選">
    {([['all','全部技能'],['selected','已選天賦'],['unconfirmed','學習待核']] as const).map(([key,name])=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{name}</button>)}
   </div>
   <p className="dummy-readable-skill-count" role="status">{visibleRows.length} 筆技能 · 天賦節點與實際遊戲已學狀態需分開核對</p>
   <div className="dummy-readable-skill-grid">{visibleRows.map(row=>{
    const disabled=!row.skill||row.passive||row.blocked;
    return <button type="button" className="dummy-readable-skill-option" key={row.id} disabled={disabled} aria-pressed={row.id===skill} data-skill-id={row.id} onClick={()=>choose(row.id,true)}>
     <strong>{row.skill?localizedSkillName(row.skill):row.id}</strong>
     <span>{learningLabel(row)}</span>
     <small>{modelLabel(row)}{disabled&&!row.passive?' · 不可選取':''}</small>
    </button>;
   })}</div>
   {visibleRows.length===0&&<p role="status">沒有符合篩選的技能。</p>}
  </section>}
 </div>;
}
