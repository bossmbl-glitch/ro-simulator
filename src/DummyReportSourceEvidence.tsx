import type {DamageLedger} from './damage-event-ledger';
import {CompactNumber} from './CompactNumber';
import {reportSourceEvidence,type ReportSourceRun,type ReportSourceScope} from './dummy-report-source-evidence';
import {DummyReadableDamageEvent} from './DummyReadableDamageEvent';
import {cardDamageSourceProvenance} from './dummy-v2-labels';
const statusLabels={'triggered':'有傷害紀錄','not-triggered':'未觸發','unsupported':'未建模','support-only':'輔助','unknown':'觸發原因待確認'};
export function DummyReportSourceEvidence({runs,sources,scope,sourceLabels,readLedgers}:{
 runs:readonly ReportSourceRun[];sources:readonly string[];scope:ReportSourceScope;sourceLabels:Readonly<Record<string,string>>;
 readLedgers:Readonly<Record<string,DamageLedger|undefined>>;
}){
 return <div className="dummy-source-evidence" style={{textAlign:'left',overflowWrap:'anywhere'}}>
  <p>本次模型來源證據 · {scope==='all'?'全場':'主要目標'}。只讀取原戰報事件；同類特效可能含多張卡片，不能把來源總傷害歸給任何一張卡。未驗證實戰。</p>
  {(['ambush','scythe'] as const).filter(source=>sources.includes(source)).map(source=>{
   const card=cardDamageSourceProvenance[source];
   return <p key={source}>{card.cardName}・{card.effectName}：來源類型為卡片特效（基礎卡片 ID {card.cardId}，非單張卡的傷害歸屬）。{source==='ambush'?'不是盜賊同名天賦；該天賦的獨立觸發與傷害仍待驗證。':''}</p>;
  })}
  {sources.some(source=>source==='ambush'||source==='scythe')&&<p>既有 v2 模型中，伏擊增幅的是原命中；惡魔之鐮如符合條件，使用增幅後的原命中，各自計算濺射。濺射不再觸發第二次濺射；同半徑木樁不能視為遊戲內三點距離驗證。</p>}
  {runs.map(run=>{
   const ledger=readLedgers[run.key]??run.ledger;
   const view=reportSourceEvidence(run,sources,scope,ledger);
   const knownTotal=Object.values(run.report).reduce((total,line)=>total+(scope==='all'?line.damage:line.primary),0);
   return <section key={run.key} aria-label={run.label+'來源證據'}>
    <h4>{run.label}</h4>
    {view.status!=='ready'?<p role="status">{view.status==='missing'?'此戰報沒有可核對的來源事件／公式參數；傷害小計保留，具體觸發與公式未知。':'來源事件與目前戰報不一致，拒絕展示公式；原小計不變。'}</p>:
     view.sources.map(line=>{const damage=line.events.reduce((sum,event)=>sum+(event.amount??0),0);const peak=line.events.reduce((max,event)=>Math.max(max,event.amount??0),0);const first=line.events.length?Math.min(...line.events.map(e=>e.time)):null;const skillIds=new Set(line.events.map(e=>e.skillId));const sourceFirst=ledger&&skillIds.size?ledger.events.filter(e=>e.role==='damage'&&skillIds.has(e.skillId)&&e.amount!==null&&e.amount>0).reduce((min,e)=>Math.min(min,e.time),Infinity):Infinity;const since=Number.isFinite(sourceFirst)?sourceFirst:first;return <section key={line.source} aria-label={(sourceLabels[line.source]??line.source)+'事件'}>
      <h5>{sourceLabels[line.source]??line.source} · {line.events.length} 筆模型傷害事件</h5>
      {ledger&&line.events.length>0&&<dl className="dummy-source-summary">
       <div><dt>累計傷害</dt><dd><CompactNumber value={damage}/></dd></div>
       <div><dt>DPS</dt><dd><CompactNumber value={damage/Math.max(1,ledger.duration-(since??0))}/></dd></div>
       <div><dt>最高一擊</dt><dd><CompactNumber value={peak}/></dd></div>
       <div><dt>已計傷害占比</dt><dd>{knownTotal>0?(damage/knownTotal*100).toFixed(2)+'%':'—'}</dd></div>
       <div><dt>開始造成傷害</dt><dd>{since===null?'—':since.toFixed(2)+' 秒'}</dd></div>{first!==null&&since!==first&&<div><dt>特效首次命中</dt><dd>{first.toFixed(2)} 秒</dd></div>}
      </dl>}
      {line.outcome&&<p>全場狀態：{statusLabels[line.outcome.status]}</p>}
      {!line.events.length?<p>此範圍無可查正傷害貢獻；不從數量推定觸發原因、零實戰傷害或缺少卡片。</p>:
       <ol>{line.events.slice(0,12).map(event=><li key={event.id}>
        <DummyReadableDamageEvent event={event} mainTarget={(readLedgers[run.key]??run.ledger)?.mainTargetId}/>
       </li>)}</ol>}
      {line.events.length>12&&<p>本場共 {line.events.length} 筆傷害紀錄，先顯示前 12 筆。</p>}
     </section>})}
   </section>
  })}
 </div>;
}
