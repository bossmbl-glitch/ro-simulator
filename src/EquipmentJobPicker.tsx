import {useEffect,useId,useMemo,useState} from 'react';
import type {LapRules} from './types';
import {jobFamily} from './weapon-filters';

const favoriteKey='private-wiki:equipment-job';

export function EquipmentJobPicker({label,jobs,value,onChange}:{
 label:string;jobs:LapRules['jobs'];value:string;onChange:(job:string)=>void;
}){
 const id=useId();
 const [expanded,setExpanded]=useState(false);
 const [family,setFamily]=useState('');
 const [favorite,setFavorite]=useState(()=>{
  try{return localStorage.getItem(favoriteKey)??''}catch{return ''}
 });
 const groups=useMemo(()=>jobs.filter(job=>jobFamily(job.id)===job.id).map(root=>({
  root,jobs:jobs.filter(job=>jobFamily(job.id)===root.id).sort((a,b)=>a.rank-b.rank)
 })),[jobs]);
 const current=jobs.find(job=>job.id===value);
 const saved=jobs.find(job=>job.id===favorite);
 const activeGroup=groups.find(group=>group.root.id===family);
 useEffect(()=>{
  const sync=(event:StorageEvent)=>{if(event.key===favoriteKey)setFavorite(event.newValue??'');};
  window.addEventListener('storage',sync);
  return ()=>window.removeEventListener('storage',sync);
 },[]);
 const choose=(job:string)=>{onChange(job);setExpanded(false);};
 const markFavorite=()=>{
  const next=favorite===value?'':value;
  setFavorite(next);
  try{if(next)localStorage.setItem(favoriteKey,next);else localStorage.removeItem(favoriteKey);}catch{}
 };
 return <div className="equipment-job">
  <div className="equipment-job-actions">
   <button type="button" className="search-more" aria-expanded={expanded} aria-controls={id}
    onClick={()=>{if(!expanded)setFamily(current?jobFamily(current.id):'');setExpanded(!expanded)}}>
    {label} · {current?.name??'全部職業'}
   </button>
   {saved&&saved.id!==value&&<button type="button" className="chip" onClick={()=>choose(saved.id)}>常用：{saved.name}</button>}
  </div>
  {expanded&&<div id={id} className="equipment-job-panel">
   <div className="chips" role="group" aria-label={label+'職系'}>
    <button type="button" className={'chip'+(!current?' selected':'')} onClick={()=>choose('all')}>全部職業</button>
    {groups.map(({root})=><button type="button" className={'chip'+(family===root.id?' selected':'')}
     aria-pressed={family===root.id} key={root.id} onClick={()=>setFamily(root.id)}>{root.name}系</button>)}
   </div>
   {activeGroup&&<div className="chips" role="group" aria-label={activeGroup.root.name+'系職業'}>
    {activeGroup.jobs.map(job=><button type="button" className={'chip'+(value===job.id?' selected':'')}
     aria-pressed={value===job.id} key={job.id} onClick={()=>choose(job.id)}>{job.name}</button>)}
   </div>}
   {current&&<button type="button" className="search-more" onClick={markFavorite}>
    {favorite===value?'取消常用職業':'設為常用職業'}
   </button>}
  </div>}
 </div>;
}
