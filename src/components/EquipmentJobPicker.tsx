import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {ChevronDown,Star,X} from 'lucide-react';
import type {Equipment} from '../types';
import {
 EQUIPMENT_JOB_FAMILIES,
 FAV_JOB_EVENT,
 baseEquipmentSlot,
 canonicalEquipmentJob,
 clearSavedEquipmentJob,
 countEquipmentSlots,
 countWeaponSubtypes,
 equipmentJobLabel,
 loadSavedEquipmentJob,
 pauseAutoEquipmentJob,
 resolveEquipmentJob,
 saveEquipmentJob,
} from '../equipment-jobs';
import type {SavedEquipmentJob} from '../equipment-jobs';
import {isWeaponSubtype} from '../weapon-filters';
import '../equipment-picker.css';

function useSavedJob():SavedEquipmentJob|null{
 const [saved,setSaved]=useState<SavedEquipmentJob|null>(()=>loadSavedEquipmentJob());
 useEffect(()=>{
  const sync=()=>setSaved(loadSavedEquipmentJob());
  window.addEventListener(FAV_JOB_EVENT,sync);
  window.addEventListener('storage',sync);
  return ()=>{
   window.removeEventListener(FAV_JOB_EVENT,sync);
   window.removeEventListener('storage',sync);
  };
 },[]);
 return saved;
}

export function EquipmentJobPicker({label,value,onChange,compact=false}:{
 label:string;
 value:string;
 onChange:(job:string)=>void;
 compact?:boolean;
}){
 const panelId=useId();
 const triggerRef=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false);
 const resolved=useMemo(()=>resolveEquipmentJob(value),[value]);
 const [pendingFamilyId,setPendingFamilyId]=useState<string|null>(resolved?.family.id??null);
 const saved=useSavedJob();

 useEffect(()=>{
  setPendingFamilyId(resolved?.family.id??null);
 },[resolved?.family.id]);

 const activeFamily=useMemo(
  ()=>EQUIPMENT_JOB_FAMILIES.find(f=>f.id===pendingFamilyId)??null,
  [pendingFamilyId]
 );
 const currentLabel=equipmentJobLabel(value);
 const canonicalCurrent=canonicalEquipmentJob(value);
 const showFavShortcut=Boolean(saved&&saved.job!==canonicalCurrent);

 const chooseJob=(jobId:string,returnFocus=false)=>{
  saveEquipmentJob(jobId);
  onChange(jobId);
  setOpen(false);
  if(returnFocus)requestAnimationFrame(()=>triggerRef.current?.focus());
 };

 const clearJob=(returnFocus=true)=>{
  pauseAutoEquipmentJob();
  setPendingFamilyId(null);
  onChange('all');
  setOpen(false);
  if(returnFocus)requestAnimationFrame(()=>triggerRef.current?.focus());
 };

 const handleFamilyClick=(familyId:string)=>{
  const family=EQUIPMENT_JOB_FAMILIES.find(f=>f.id===familyId);
  if(!family)return;
  if(family.branches.length===1){
   chooseJob(family.branches[0].id,true);
   return;
  }
  setPendingFamilyId(family.id);
 };

 const handleKeyDown=(event:React.KeyboardEvent)=>{
  if(event.key==='Escape'&&open){
   event.stopPropagation();
   setOpen(false);
   triggerRef.current?.focus();
  }
 };

 return <div className={'job-picker'+(compact?' job-picker-compact':'')} onKeyDown={handleKeyDown}>
  <div className="job-picker-bar">
   <button
    ref={triggerRef}
    type="button"
    className={'job-picker-trigger'+(value!=='all'?' active':'')}
    aria-expanded={open}
    aria-controls={open?panelId:undefined}
    aria-label={label+'：'+currentLabel}
    onClick={()=>setOpen(prev=>!prev)}
   >
    <span className="job-picker-caption">{label}</span>
    <strong className="job-picker-value">{currentLabel}</strong>
    <ChevronDown size={16} aria-hidden="true" className={open?'rotated':undefined}/>
   </button>
   {value!=='all'&&<button
    type="button"
    className="job-picker-clear"
    aria-label={'清除'+label+'篩選'}
    title="切回全部職業"
    onClick={()=>clearJob(true)}
   ><X size={16} aria-hidden="true"/></button>}
   {showFavShortcut&&saved&&<button
    type="button"
    className="chip job-picker-fav"
    onClick={()=>chooseJob(saved.job,true)}
    aria-label={'套用常用職業：'+equipmentJobLabel(saved.job)}
   >
    <Star size={14} aria-hidden="true"/>
    <span>常用：{equipmentJobLabel(saved.job)}</span>
   </button>}
  </div>
  {open&&<div className="job-picker-panel" id={panelId} role="region" aria-label={'選擇'+label}>
   <div className="job-picker-panel-head">
    <span className="job-picker-hint">依裝備共用合併為 9 系（二／三轉裝備相同）</span>
    <div className="job-picker-panel-actions">
     {value!=='all'&&<button type="button" className="job-picker-link" onClick={()=>clearJob(true)}>全部職業</button>}
     {saved&&<button type="button" className="job-picker-link" onClick={()=>clearSavedEquipmentJob()}>清除常用</button>}
    </div>
   </div>
   <div className="job-family-grid" role="group" aria-label={label+'系'}>
    {EQUIPMENT_JOB_FAMILIES.map(family=>{
     const isSelected=resolved?.family.id===family.id;
     const isPending=pendingFamilyId===family.id;
     const multi=family.branches.length>1;
     return <button
      key={family.id}
      type="button"
      className={'job-family-btn'+(isSelected?' selected':isPending?' pending':'')}
      aria-pressed={multi?undefined:isSelected}
      aria-expanded={multi?isPending:undefined}
      onClick={()=>handleFamilyClick(family.id)}
     >
      <span>{family.label}</span>
      {multi&&<small aria-hidden="true">▸</small>}
     </button>;
    })}
   </div>
   {activeFamily&&activeFamily.branches.length>1&&<div className="job-branch-box" role="group" aria-label={activeFamily.short+'路線'}>
    <span className="job-branch-title">{activeFamily.short}請選路線</span>
    <div className="job-branch-grid">
     {activeFamily.branches.map(branch=>{
      const active=canonicalCurrent===branch.id;
      return <button
       key={branch.id}
       type="button"
       className={'job-branch-btn'+(active?' selected':'')}
       aria-pressed={active}
       onClick={()=>chooseJob(branch.id,true)}
      >
       <strong>{branch.label}</strong>
       {branch.note&&<small>{branch.note}</small>}
      </button>;
     })}
    </div>
   </div>}
  </div>}
 </div>;
}

export function EquipmentSlotPills({items,value,onChange,label='裝備部位快篩',allLabel='全部'}:{
 items:readonly Equipment[];
 value:string;
 onChange:(slot:string)=>void;
 label?:string;
 allLabel?:string;
}){
 const slotCounts=useMemo(()=>countEquipmentSlots(items),[items]);
 const weaponSubtypes=useMemo(()=>countWeaponSubtypes(items),[items]);
 const activeBase=baseEquipmentSlot(value);
 const showWeaponSubtypes=(activeBase==='weapon')&&weaponSubtypes.length>1;
 if(items.length===0&&value==='all')return null;
 return <div className="slot-pills-wrap">
  <div className="slot-pills" role="group" aria-label={label}>
   <button
    type="button"
    className={'chip slot-pill'+(value==='all'?' selected':'')}
    aria-pressed={value==='all'}
    onClick={()=>onChange('all')}
   >{allLabel}<span className="slot-pill-count">{items.length}</span></button>
   {slotCounts.map(entry=>{
    const active=activeBase===entry.key;
    return <button
     key={entry.key}
     type="button"
     className={'chip slot-pill'+(active?' selected':'')}
     aria-pressed={active}
     onClick={()=>onChange(entry.key)}
    >{entry.label}<span className="slot-pill-count">{entry.count}</span></button>;
   })}
  </div>
  {showWeaponSubtypes&&<div className="slot-pills slot-subpills" role="group" aria-label="武器細分類">
   <button
    type="button"
    className={'chip slot-pill slot-pill-sub'+(value==='weapon'?' selected':'')}
    aria-pressed={value==='weapon'}
    onClick={()=>onChange('weapon')}
   >全部武器<span className="slot-pill-count">{slotCounts.find(s=>s.key==='weapon')?.count??0}</span></button>
   {weaponSubtypes.map(sub=>{
    const active=isWeaponSubtype(value)&&value===sub.key;
    return <button
     key={sub.key}
     type="button"
     className={'chip slot-pill slot-pill-sub'+(active?' selected':'')}
     aria-pressed={active}
     onClick={()=>onChange(sub.key)}
    >{sub.label}<span className="slot-pill-count">{sub.count}</span></button>;
   })}
  </div>}
 </div>;
}
