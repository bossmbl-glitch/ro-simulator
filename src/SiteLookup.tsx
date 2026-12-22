import {useEffect,useMemo,useRef,useState} from 'react';
import {BookOpen,ChevronRight,Compass,Map as MapIcon,Megaphone,Search,Shield,Swords,Target,X} from 'lucide-react';
import {findLookupResults,LOOKUP_DIRECTORY,LOOKUP_LABELS,LOOKUP_SHORTCUTS} from './site-lookup';
import type {LookupFilter,LookupResult} from './site-lookup';
import {CardTradePrice} from './CardTradePrice';
import {stageChapterLabels} from './stage-chapter';
import './site-lookup.css';

const icons={item:Shield,card:BookOpen,stage:MapIcon,monster:Target,raid:Swords,route:Compass};
const shortcutIcons=[Megaphone,Swords,BookOpen];
const modifiedClick=(event:{metaKey:boolean;ctrlKey:boolean;altKey:boolean;shiftKey:boolean})=>
 event.metaKey||event.ctrlKey||event.altKey||event.shiftKey;
const batchSize=24;

export function SiteLookup({index,error,blocked,onSelect}:{
 index:readonly LookupResult[]|null;error:string;blocked:boolean;onSelect:(result:LookupResult,trigger:HTMLButtonElement|null)=>void;
}){
 const trigger=useRef<HTMLButtonElement>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const input=useRef<HTMLInputElement>(null);
 const directory=useRef<HTMLDetailsElement>(null);
 const resultsArea=useRef<HTMLDivElement>(null);
 const [query,setQuery]=useState('');
 const [kind,setKind]=useState<LookupFilter>('all');
 const [limit,setLimit]=useState(batchSize);
 const results=useMemo(()=>findLookupResults(index??[],query,kind),[index,query,kind]);

 useEffect(()=>{
  const onShortcut=(event:KeyboardEvent)=>{
   if(event.key.toLowerCase()==='k'&&(event.ctrlKey||event.metaKey)&&!event.altKey&&!blocked){
    event.preventDefault();
    if(dialog.current?.open)input.current?.focus();
    else trigger.current?.click();
   }
  };
  window.addEventListener('keydown',onShortcut);
  return ()=>window.removeEventListener('keydown',onShortcut);
 },[blocked]);

 useEffect(()=>{
  const closeOnPop=()=>dialog.current?.close();
  window.addEventListener('popstate',closeOnPop);
  return ()=>window.removeEventListener('popstate',closeOnPop);
 },[]);

 const resetResults=()=>{
  setLimit(batchSize);
  if(resultsArea.current)resultsArea.current.scrollTop=0;
 };
 const open=()=>{
  if(!dialog.current||dialog.current.open)return;
  setQuery('');
  setKind('all');
  if(directory.current)directory.current.open=false;
  resetResults();
  dialog.current.showModal();
  input.current?.focus();
 };
 const close=()=>{
  dialog.current?.close();
  trigger.current?.focus({preventScroll:true});
 };
 const select=(result:LookupResult)=>{
  close();
  onSelect(result,trigger.current);
 };

 return <>
  <button ref={trigger} type="button" className="lookup-trigger" disabled={blocked} aria-haspopup="dialog"
   aria-controls="wiki-lookup" aria-keyshortcuts="Control+k Meta+k" onClick={open}><Search size={19} aria-hidden="true"/>全站搜尋</button>
  <dialog id="wiki-lookup" ref={dialog} className="lookup-dialog" aria-labelledby="lookup-title"
   onPointerDown={event=>{if(event.target===event.currentTarget)close()}}
   onCancel={event=>{event.preventDefault();close()}}
   onKeyDownCapture={event=>{
    // A native search field otherwise consumes Escape to clear the query first.
    if(event.key==='Escape'&&!event.nativeEvent.isComposing&&event.keyCode!==229){
     event.preventDefault();
     event.stopPropagation();
     close();
    }
   }}
   onKeyDown={event=>{
    if(event.key!=='Tab')return;
    const controls=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button, input, select, a[href], summary'))
     .filter(control=>!control.closest('details:not([open])')||control.matches('summary'));
    const first=controls[0],last=controls[controls.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
   }}>
   <div className="lookup-panel">
    <div className="lookup-heading">
     <h2 id="lookup-title">全站搜尋</h2>
     <button type="button" className="icon-button" aria-label="關閉搜尋" onClick={close}><X size={19} aria-hidden="true"/></button>
    </div>
    <div className="lookup-fields">
     <div className="search-field">
      <Search size={19} aria-hidden="true"/>
      <input ref={input} type="search" aria-label="搜尋功能、名稱、別名或 ID" placeholder="功能、名稱或 ID" autoComplete="off"
       value={query} onChange={event=>{setQuery(event.target.value);resetResults()}}
       onKeyDown={event=>{
        if(event.key==='Enter'&&!event.nativeEvent.isComposing&&event.keyCode!==229&&results[0]){
         event.preventDefault();
         resultsArea.current?.querySelector<HTMLAnchorElement>('.lookup-result')?.click();
        }
       }}/>
     </div>
     <label className="lookup-kind"><select aria-label="搜尋類型" value={kind}
      onChange={event=>{setKind(event.target.value as LookupFilter);resetResults()}}>
      <option value="all">全部類型</option>
      <option value="route">功能</option>
      {Object.entries(LOOKUP_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}
     </select></label>
    </div>
    <div ref={resultsArea} className="lookup-results">
     <p className="lookup-status" role="status">{query.trim()?
      (results.length?results.length.toLocaleString('zh-TW')+' 筆結果':
       kind==='route'||index?'沒有符合的結果':error||'讀取圖鑑中…'):''}</p>
     {query.trim()?<>
      {results.length>0&&<ul>{results.slice(0,limit).map(result=>{
       const Icon=icons[result.kind];
       return <li key={result.kind==='route'?result.href+':'+result.name:result.kind+':'+result.id}><a href={result.href} className="lookup-result" onClick={event=>{
        if(modifiedClick(event))return;
        if(result.kind==='route'){close();return}
        event.preventDefault();
        select(result);
       }}>
        <Icon size={18} aria-hidden="true"/><span className="lookup-result-copy"><strong>{result.name}</strong>
         {result.kind==='card'&&<CardTradePrice tradeKey={result.tradeKey} version={result.tradeVersion} estimate={!!result.tradeVersion}/>}
        </span>
        <span className="lookup-result-meta">{result.kind==='route'?'功能':<>{LOOKUP_LABELS[result.kind]}<small>{result.kind==='stage'?stageChapterLabels[result.chapter]:'#'+result.id}{result.kind==='item'&&result.unconfirmed&&<> · 取得方式未確認</>}</small></>}</span>
        <ChevronRight size={16} aria-hidden="true"/>
       </a></li>;
      })}</ul>}
      {results.length>limit&&<button type="button" className="search-more lookup-more" onClick={()=>{
       const firstNew=limit;
       setLimit(value=>value+batchSize);
       requestAnimationFrame(()=>resultsArea.current?.querySelectorAll('a')[firstNew]?.focus());
      }}>顯示更多結果</button>}
     </>:<>
      <nav className="lookup-shortcuts" aria-label="查詢捷徑">
       {LOOKUP_SHORTCUTS.map(({href,name},i)=>{
        const Icon=shortcutIcons[i];
        return <a key={href} href={href} onClick={event=>{if(!modifiedClick(event))close()}}><Icon size={17} aria-hidden="true"/>{name}</a>;
       })}
      </nav>
      <details ref={directory} className="lookup-directory">
       <summary>更多功能</summary>
       <nav aria-label="功能目錄">
        {LOOKUP_DIRECTORY.map(({label,routes})=><div key={label} className="lookup-directory-group">
         <h3>{label}</h3>
         <ul>{routes.map(({href,name})=><li key={href+':'+name}><a href={href} onClick={event=>{if(!modifiedClick(event))close()}}>{name}</a></li>)}</ul>
        </div>)}
       </nav>
      </details>
     </>}
    </div>
   </div>
  </dialog>
 </>;
}
