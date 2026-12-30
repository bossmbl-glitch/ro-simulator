import type {DamageLedger} from './damage-event-ledger';
import {reportSourceEvidence,type ReportSourceRun,type ReportSourceScope} from './dummy-report-source-evidence';
import {DummyReadableDamageEvent} from './DummyReadableDamageEvent';
const statusLabels={'triggered':'有傷害紀錄','not-triggered':'未觸發','unsupported':'未建模','support-only':'輔助','unknown':'觸發原因待確認'};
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
      {line.outcome&&<p>全場狀態：{statusLabels[line.outcome.status]}</p>}
      {!line.events.length?<p>此範圍無可查正傷害貢獻；不從數量推定觸發原因、零實戰傷害或缺少卡片。</p>:
       <ol>{line.events.slice(0,12).map(event=><li key={event.id}>
        <DummyReadableDamageEvent event={event} mainTarget={(readLedgers[run.key]??run.ledger)?.mainTargetId}/>
       </li>)}</ol>}
      {line.events.length>12&&<p>本場共 {line.events.length} 筆傷害紀錄，先顯示前 12 筆。</p>}
     </section>)}
   </section>
  })}
 </div>;
}
