import {useState} from 'react';
import type {ReleaseRecord} from './game-release-data';
const record=(v:unknown):v is ReleaseRecord=>!!v&&typeof v==='object'&&!Array.isArray(v);
const string=(v:unknown)=>typeof v==='string'?v:'';
/** Exact per-job frozen nodes, not a mutable talent build. All branches remain
 * discoverable; no truncated JSON or assumed max-rank values. */
export function FrozenTalentDetails({job}:{job:ReleaseRecord}){
 const [query,setQuery]=useState('');
 const branches=Array.isArray(job.branches)?job.branches.filter(record):[];
 const names=new Map(branches.flatMap(b=>Array.isArray(b.talents)?b.talents.filter(record).map(t=>[string(t.id),string(t.name)] as const):[]));
 const q=query.trim().toLocaleLowerCase();
 return <section aria-label="完整天賦節點">
  <h4>全部天賦（{names.size} 個）</h4>
  <label>搜尋天賦<input type="search" aria-label="搜尋天賦" value={query} onChange={e=>setQuery(e.target.value)} placeholder="名稱或效果"/></label>
  {branches.map(branch=>{
   const all=Array.isArray(branch.talents)?branch.talents.filter(record):[];
   const visible=all.filter(t=>!q||[t.name,t.id,t.summary,t.officialDesc,t.maxEffect].map(string).join(' ').toLocaleLowerCase().includes(q));
   if(!visible.length)return null;
   return <details key={String(branch.id)} open={q?true:undefined}>
    <summary>{string(branch.name)}（{visible.length}）</summary>
    <p>{string(branch.desc)}</p>
    {visible.map(t=><article key={string(t.id)} className="release-status">
     <strong>{string(t.name)}{typeof t.maxRank==='number'?' · '+t.maxRank+' 級':''}</strong>
     <p>{string(t.officialDesc)||string(t.summary)||'效果未登錄'}</p>
     {string(t.officialDesc)&&string(t.summary)&&t.officialDesc!==t.summary&&<p>{string(t.summary)}</p>}
     {string(t.maxEffect)?<p>{string(t.maxEffect)}</p>:typeof t.maxRank==='number'&&t.maxRank>1?<small>滿級效果文字未登錄，不自動推算。</small>:null}
     {Array.isArray(t.requires)&&t.requires.length>0&&<p>前置：{t.requires.map(x=>typeof x==='string'?names.get(x)||x:JSON.stringify(x)).join('、')}</p>}
     {Array.isArray(t.notes)&&t.notes.length>0&&<p>{t.notes.filter(x=>typeof x==='string').join('、')}</p>}
    </article>)}
   </details>;
  })}
 </section>;
}
