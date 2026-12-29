import {damageTimeline} from './dummy-v2-timeline.ts';
import {compareDiagnosticScope} from './dummy-v2-comparison.ts';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {DiagnosticRequest,DiagnosticResponse,Diagnostics} from './dummy-v2-diagnostics.ts';
import {formatTimelineDamage,sourceNames} from './dummy-v2-labels.ts';

const pageSize=10;
const sourceName=(source:keyof typeof sourceNames)=>source==='direct'?'迴旋斬 · 直擊':'迴旋斬 · '+sourceNames[source];
const failure='無法核對診斷結果，原預覽不受影響。';
export function DummyV2Diagnostics(request:DiagnosticRequest){
 const current=useRef<Worker|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[data,setData]=useState<Diagnostics>();
 useEffect(()=>()=>{current.current?.terminate();current.current=null;},[]);
 function stop(){
  current.current?.terminate();current.current=null;setBusy(false);
 }
 function start(){
  if(current.current||data)return;
  setError('');setBusy(true);
  try{
   const worker=new Worker(new URL('./dummy-v2-diagnostics.worker.ts',import.meta.url),{type:'module'});
   current.current=worker;
   worker.onmessage=({data:result}:MessageEvent<DiagnosticResponse>)=>{
    if(worker!==current.current)return;
    stop();
    if('data' in result)setData(result.data);
    else setError(result.error==='limit'?'單一模型超過 20,000 筆事件，已停止診斷。請縮短時間或減少目標。':failure);
   };
   worker.onerror=worker.onmessageerror=()=>{
    if(worker===current.current){stop();setError(failure);}
   };
   worker.postMessage({pair:request.pair,controls:request.controls});
  }catch{stop();setError(failure);}
 }
 return <section aria-label="v2 傷害事件診斷" className="dummy-detail">
  <h3>傷害事件診斷</h3>
  <p>按需追蹤已確認的模型場景，每個模型最多 20,000 筆。超量時不顯示部分結果。</p>
  {!data&&<button type="button" onClick={busy?stop:start}>{busy?'取消診斷':'追蹤本次事件'}</button>}
  {error&&<p role="alert">{error}</p>}
  {data&&<EventView data={data} duration={request.pair.jerry.scene.duration}/>}
 </section>;
}

const counted=(value?:{damage:number;hits:number})=>value?value.damage+'／'+value.hits:'無正傷害事件';
const signed=(n:number)=>n>0?'+'+n:String(n);
function Comparison({data,scope}:{data:Diagnostics;scope:'all'|'main'}){
 const comparison=compareDiagnosticScope(data,scope);
 const rows=[{label:comparison.incomplete?'已知小計':'合計',...comparison.total},
  ...comparison.rows.map(row=>({...row,label:sourceName(row.source)}))];
 return <details className="dummy-detail">
  <summary>比較兩個模型的傷害與命中</summary>
  <p>{scope==='all'?'全場':'主目標'} · 同一場景，依序列出傷害／命中次數。差值為參考減 Jerry。明細篩選不改變比較。</p>
  <p>沒有正傷害事件時不推定觸發原因。模型差值無法代表單卡移除效益。</p>
  {comparison.incomplete&&<p>未建模特效使完整總傷未知，僅比較已知部分。</p>}
  <table aria-label="同場景雙模型比較" style={{width:'100%',tableLayout:'fixed',overflowWrap:'anywhere',fontVariantNumeric:'tabular-nums'}}>
   <thead><tr><th scope="col">來源</th><th scope="col">Jerry</th><th scope="col">參考</th><th scope="col">差值</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.label}>
    <th scope="row">{row.label}</th><td>{counted(row.jerry)}</td><td>{counted(row.reference)}</td>
    <td>{row.delta?signed(row.delta.damage)+'／'+signed(row.delta.hits):'—'}</td>
   </tr>)}</tbody>
  </table>
 </details>;
}

function Timeline({run,scope,duration,model}:{run:Diagnostics['jerry'];scope:'all'|'main';duration:number;model:string}){
 const [open,setOpen]=useState(false);
 const result=useMemo(()=>open?damageTimeline(run,scope,duration):null,[open,run,scope,duration]);
 return <details className="dummy-detail" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>傷害時間軸</summary>
  {open&&<>
   <p>{model} · {scope==='all'?'全場':'主目標'} · 全部來源的模型正傷害，每 5 秒一段，含起點，僅末段含終點。非遊戲實測。</p>
   {!result?<p>事件資料不足或合計不符，無法顯示時間軸。</p>:<>
    {result.incomplete&&<p>部分特效未建模，各段僅列已知傷害，完整傷害未知。</p>}
    {!result.hits?<p>此範圍無正傷害事件，原因未知。</p>:
     <table className="dummy-report" aria-label="分段模型傷害">
      <thead><tr><th scope="col" style={{width:'32%'}}>區間（秒）</th><th scope="col">傷害</th><th scope="col">命中次數</th></tr></thead>
      <tbody>{result.bins.map(bin=><tr key={bin.start}>
       <th scope="row">{bin.start}–{bin.end}</th><td data-damage={bin.damage}>{bin.hits?formatTimelineDamage(bin.damage):'無正傷害事件'}</td><td>{bin.hits}</td>
      </tr>)}</tbody>
      <tfoot><tr><th scope="row">{result.incomplete?'已知小計':'合計'}</th><td data-damage={result.damage}>{formatTimelineDamage(result.damage)}</td><td>{result.hits}</td></tr></tfoot>
     </table>}
   </>}
  </>}
 </details>;
}

function EventView({data,duration}:{data:Diagnostics;duration:number}){
 const [model,setModel]=useState<'jerry'|'reference'>('jerry'),[scope,setScope]=useState<'all'|'main'>('all');
 const [filter,setFilter]=useState(''),[page,setPage]=useState(0);
 const summary=data[model][scope];
 const events=useMemo(()=>data[model].events.filter(e=>(scope==='all'||e.target===0)&&(!filter||e.source===filter)),[data,model,scope,filter]);
 const pages=Math.max(1,Math.ceil(events.length/pageSize));
 function reset(){setPage(0);setFilter('');}
 return <>
  <div className="loadout-fields dummy-fields">
   <label>診斷模型<select value={model} onChange={e=>{setModel(e.target.value==='reference'?'reference':'jerry');reset();}}>
    <option value="jerry">Jerry</option><option value="reference">參考</option>
   </select></label>
   <label>診斷範圍<select value={scope} onChange={e=>{setScope(e.target.value==='main'?'main':'all');reset();}}>
    <option value="all">全場</option><option value="main">主目標</option>
   </select></label>
  </div>
  <p>{summary.incomplete?'部分特效未建模，完整總傷未知。已知小計':'模型總傷'} {summary.damage} · 正傷害命中 {summary.hits} 次</p>
  <ul aria-label="技能與特效分組">{summary.groups.map(g=><li key={g.source}>{sourceName(g.source)}：{g.damage} 傷害 · {g.hits} 次</li>)}</ul>
  <Timeline run={data[model]} scope={scope} duration={duration} model={model==='jerry'?'Jerry':'參考'}/>
  <Comparison data={data} scope={scope}/>
  <p>以下按引擎入帳順序列出模型事件，非遊戲實測。僅顯示已捕獲的單次模型公式代入及因果父事件 ID；未捕獲者仍未知。父事件 ID 不代表完整公式的所有操作數，也不代表遊戲實證。篩選只影響明細，父事件可能不在本頁。</p>
  <label>明細來源<select style={{maxWidth:'100%'}} value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>
   <option value="">全部來源</option>
   {summary.groups.map(g=><option key={g.source} value={g.source}>{sourceName(g.source)}</option>)}
  </select></label>
  <p>共 {events.length} 筆 · 第 {page+1}／{pages} 頁</p>
  <ol aria-label="模型事件明細" start={page*pageSize+1}>
   {events.slice(page*pageSize,(page+1)*pageSize).map(e=><li key={e.id} style={{overflowWrap:'anywhere'}}>
    {e.time} 秒 · {e.target===0?'主目標':'目標 '+(e.target+1)} · {sourceName(e.source)} · {e.damage} 傷害
    <div className="loadout-effects">
     事件 ID：{e.id}<br/>
     模型公式代入：{e.substituted??'未捕獲，未知'}<br/>
     因果父事件 ID：{e.parentId??(e.source==='direct'?'原始直擊，無父事件':['ifrit','areaBurn','pillarBurn'].includes(e.source)?'延遲燃燒池未捕獲各次點燃關聯，無法指定唯一父事件':'未捕獲，未知')}
    </div>
   </li>)}
  </ol>
  <div className="loadout-summary-actions">
   <button type="button" disabled={!page} onClick={()=>setPage(page-1)}>上一頁事件</button>
   <button type="button" disabled={page+1>=pages} onClick={()=>setPage(page+1)}>下一頁事件</button>
  </div>
 </>;
}
