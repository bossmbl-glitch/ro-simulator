import type {DamageLedger} from './damage-event-ledger';
import {reportSourceEvidence,type ReportSourceRun,type ReportSourceScope} from './dummy-report-source-evidence';
const num=(n:number)=>n!==0&&Math.abs(n)<.005?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:3});
const statusLabels={'triggered':'有正傷害模型事件','not-triggered':'未觸發','unsupported':'未建模','support-only':'輔助','unknown':'觸發原因待核'};
export function DummyReportSourceEvidence({runs,sources,scope,sourceLabels,readLedgers}:{
 runs:readonly ReportSourceRun[];sources:readonly string[];scope:ReportSourceScope;sourceLabels:Readonly<Record<string,string>>;
 readLedgers:Readonly<Record<string,DamageLedger|undefined>>;
}){
 return <div className="dummy-source-evidence" style={{textAlign:'left',overflowWrap:'anywhere'}}>
  <p>本次模型來源證據 · {scope==='all'?'全場':'主要目標'}。只讀取原戰報事件；同類特效可能含多張卡片，不能把來源總傷害歸給任何一張卡。未驗證實戰。</p>
  {runs.map(run=>{
   const view=reportSourceEvidence(run,sources,scope,readLedgers[run.key]);
   return <section key={run.key} aria-label={run.label+'來源證據'}>
    <h4>{run.label}</h4>
    {view.status!=='ready'?<p role="status">{view.status==='missing'?'此戰報沒有可核對的來源事件／公式參數；傷害小計保留，具體觸發與公式未知。':'來源事件與目前戰報不一致，拒絕展示公式；原小計不變。'}</p>:
     view.sources.map(line=><section key={line.source} aria-label={(sourceLabels[line.source]??line.source)+'事件'}>
      <h5>{sourceLabels[line.source]??line.source} · {line.events.length} 筆模型傷害事件</h5>
      {line.outcome&&<p>來源全場狀態：{statusLabels[line.outcome.status]} · {line.outcome.reason}</p>}
      {!line.events.length?<p>此範圍無可查正傷害貢獻；不從數量推定觸發原因、零實戰傷害或缺少卡片。</p>:
       <ol>{line.events.slice(0,12).map(event=><li key={event.id}>
        <strong>{num(event.time)} 秒 · {event.targetId} · {event.amount===null?'傷害未知':num(event.amount)+' 傷害'}</strong>
        {event.formula?.trace&&event.formula.status==='known'?<>
         <div>公式代入：{event.formula.trace.substituted} = {num(event.formula.value!)} {event.formula.unit}</div>
         <details><summary>操作數與來源</summary>
          <dl>{Object.entries(event.formula.trace.inputs).map(([key,value])=><div key={key}><dt>{key}（{event.formula!.trace!.inputUnits[key]??'未標註單位'}）</dt><dd>{typeof value==='number'?num(value):JSON.stringify(value)}</dd></div>)}</dl>
          <p>公式版本 {event.formula.versionId} · {event.formula.formulaKey} · {event.formula.trace.rounding}</p>
          <p>{event.formula.trace.assumptions.join('；')}</p>
         </details>
        </>:<div>公式／必要操作數未捕獲，保持未知。{event.formula?.reason??''}</div>}
        <small>{event.reason} · 事件 {event.id} · 父事件 {event.parentId??'未知／無唯一父事件'} · {event.evidence.reference} · {event.evidence.sourceVersion}</small>
       </li>)}</ol>}
      {line.events.length>12&&<p>完整來源共 {line.events.length} 筆，僅列前 12 筆；可用既有傷害事件診斷查看其他事件。</p>}
     </section>)}
   </section>
  })}
 </div>;
}
