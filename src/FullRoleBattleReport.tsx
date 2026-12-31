import {useEffect,useRef,useState} from 'react';
import type {DamageEvent} from './damage-event-ledger';
import {CompactNumber} from './CompactNumber';
import {DummyReadableDamageEvent} from './DummyReadableDamageEvent';
import type {RoleBattleInput,RoleBattleSummary,RoleWorkerMessage,RoleWorkerResponse} from './role-battle-worker-contract';
import {roleBattleInputKey} from './role-battle-worker-contract';
import './full-role-battle-report.css';

type Page={events:readonly DamageEvent[];total:number};
type Props={all:RoleBattleSummary;main:RoleBattleSummary;readPage:(scope:'all'|'main',key:string,offset:number)=>Promise<Page>};
/** Whole-role report presentation; receives summary only. Expanding a row
 * never reruns the shared encounter; event pages are requested from its worker. */
export function FullRoleBattleReport({all,main,readPage}:Props){
 const [scope,setScope]=useState<'all'|'main'>('all'),[open,setOpen]=useState<string|null>(null);
 const [page,setPage]=useState<{key:string;scope:'all'|'main';events:readonly DamageEvent[];total:number}|null>(null);
 const [loading,setLoading]=useState(false),[error,setError]=useState(false);
 const detailRequest=useRef(0);
 const report=scope==='all'?all:main;
 const rows=report.rows.filter(row=>row.damage!==null&&row.damage>0);
 function clearDetails(){detailRequest.current++;setPage(null);setLoading(false);setError(false)}
 async function fetchEvents(key:string,offset:number){
  const request=++detailRequest.current;setLoading(true);setError(false);
  try{const next=await readPage(scope,key,offset);
   if(request!==detailRequest.current)return;
   setPage(previous=>({key,scope,total:next.total,events:offset&&previous?.key===key&&previous.scope===scope?[...previous.events,...next.events]:next.events}));
  }catch{if(request===detailRequest.current)setError(true)}
  finally{if(request===detailRequest.current)setLoading(false)}
 }
 useEffect(()=>{setOpen(null);clearDetails()},[all,main]);
 return <section className="full-role-report" aria-label="完整角色傷害戰報">
  <div className="full-role-summary">
   <div><span>{report.complete?'總傷害':'已核對傷害小計'}</span><strong><CompactNumber value={report.damage??report.knownDamage}/></strong></div>
   <div><span>{scope==='all'?'全場 DPS':'主目標 DPS'}{!report.complete?'（小計）':''}</span><strong><CompactNumber value={report.dps??report.knownDamage/report.duration}/></strong></div>
  </div>
  {!report.complete&&<p role="status" className="full-role-incomplete">仍有傷害來源尚未接入，這不是完整角色傷害。</p>}
  <div className="full-role-ranking-head"><h3>傷害來源排名</h3><div role="group" aria-label="傷害範圍"><button aria-pressed={scope==='all'} onClick={()=>{setScope('all');setOpen(null);clearDetails()}}>全場</button><button aria-pressed={scope==='main'} onClick={()=>{setScope('main');setOpen(null);clearDetails()}}>主目標</button></div></div>
  <div className="full-role-columns"><span>技能 × 特效</span><span>傷害總計</span><span>DPS</span><span>占比</span></div>
  <div className="full-role-rows">{rows.map((row,index)=>{
   const expanded=open===row.key,visible=page?.key===row.key&&page.scope===scope?page:null;
   return <div key={row.key} className="full-role-source">
    <button className="full-role-row" aria-expanded={expanded} onClick={()=>{setOpen(expanded?null:row.key);clearDetails()}}>
     <span className="full-role-source-name"><b>{index+1}</b><strong>{row.label??'來源待核'}</strong></span>
     <span className="full-role-damage"><CompactNumber value={row.damage!}/></span>
     <span className="full-role-dps"><CompactNumber value={row.dps!}/><small> DPS</small></span>
     <span className="full-role-percent">{row.percentage===null?'—':row.percentage>0&&row.percentage<.01?'<0.01%':row.percentage.toFixed(2)+'%'}<i aria-hidden="true">{expanded?'⌃':'›'}</i></span>
    </button>
    {expanded&&<div className="full-role-expanded">
     <b>{row.label}</b><p>{row.detail.triggerCondition??'觸發條件待核'}</p>
     <div className="full-role-detail-grid"><span>觸發次數 <b>{row.detail.activationCount??'待核'}</b></span><span>命中段數 <b>{row.detail.hitCount}</b></span><span>最高一擊 <b>{row.detail.maxHit===null?'未知':<CompactNumber value={row.detail.maxHit}/>}</b></span></div>
     <p>總傷害 <CompactNumber value={row.damage!}/> ÷ {report.duration} 秒 = <CompactNumber value={row.dps!}/> DPS</p>
     {!visible&&<button type="button" disabled={loading} onClick={()=>void fetchEvents(row.key,0)}>{loading?'載入中…':'查看逐次觸發及公式'}</button>}
     {visible&&<><ol>{visible.events.map(event=><li key={event.id}><DummyReadableDamageEvent event={event}/></li>)}</ol>{visible.events.length<visible.total&&<button type="button" disabled={loading} onClick={()=>void fetchEvents(row.key,visible.events.length)}>顯示更多（剩 {visible.total-visible.events.length} 筆）</button>}</>}
     {error&&<p role="alert">無法讀取本次事件，請重新展開。</p>}
    </div>}
   </div>;
  })}</div>
 </section>;
}
type Calculated=Extract<RoleWorkerResponse,{kind:'calculated'}>;
/** The worker is recreated only if canonical battle input changes. UI-only
 * interactions never instantiate another computation or transfer all events. */
export function SharedRoleBattlePanel({input}:{input:RoleBattleInput|null}){
 const key=input?roleBattleInputKey(input):null;
 const workerRef=useRef<Worker|null>(null);
 const id=useRef(0),requests=useRef(new Map<string,{resolve:(p:Page)=>void;reject:(error:Error)=>void}>());
 const [result,setResult]=useState<{key:string;data:Calculated}|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{
  setResult(null);setFailed(false);
  if(!input||!key)return;
  const worker=new Worker(new URL('./role-battle.worker.ts',import.meta.url),{type:'module'});workerRef.current=worker;
  const requestId=String(++id.current);let active=true;
  worker.onmessage=({data}:MessageEvent<RoleWorkerResponse>)=>{
   if(!active)return;
   if(data.kind==='calculated'&&data.requestId===requestId)setResult({key,data});
   else if(data.kind==='details'){
    const pending=requests.current.get(data.requestId);requests.current.delete(data.requestId);pending?.resolve({events:data.events,total:data.total});
   }else if(data.kind==='error'){
    if(data.requestId===requestId)setFailed(true);
    const pending=requests.current.get(data.requestId);requests.current.delete(data.requestId);pending?.reject(new Error(data.reason));
   }
  };
  worker.onerror=()=>{if(active)setFailed(true)};
  const message:RoleWorkerMessage={kind:'calculate',requestId,input};worker.postMessage(message);
  return ()=>{active=false;worker.terminate();workerRef.current=null;for(const pending of requests.current.values())pending.reject(new Error('角色配裝已變更'));requests.current.clear()};
 },[key]);
 const current=result?.key===key?result.data:null;
 if(!input)return <p role="status">目前完整角色戰報尚無可核對的輸入。</p>;
 if(failed)return <p role="alert">無法建立本次戰報。</p>;
 if(!current)return <p role="status">正在計算目前角色傷害…</p>;
 const readPage=(scope:'all'|'main',sourceKey:string,offset:number)=>new Promise<Page>((resolve,reject)=>{
  const worker=workerRef.current;if(!worker){reject(new Error('無本次戰報'));return}
  const requestId=String(++id.current);requests.current.set(requestId,{resolve,reject});
  const message:RoleWorkerMessage={kind:'details',requestId,calculationId:current.calculationId,scope,sourceKey,offset,limit:20};worker.postMessage(message);
 });
 return <FullRoleBattleReport all={current.all} main={current.main} readPage={readPage}/>;
}
