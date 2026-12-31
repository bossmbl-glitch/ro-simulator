import {Fragment,useId,useState} from 'react';
import {CompactNumber} from './CompactNumber';
import type {DamageLedger} from './damage-event-ledger';
import type {ReportSourceRun as Run} from './dummy-report-source-evidence';
import {DummyReportSourceEvidence} from './DummyReportSourceEvidence';
type Props={skill:string;runs:readonly Run[];sourceLabels:Readonly<Record<string,string>>;configured:readonly string[];
 unsupported?:readonly string[];support?:readonly string[];scope?:'all'|'primary';onScope?:(scope:'all'|'primary')=>void;tableLabel?:string;readLedger?:(key:string)=>DamageLedger};
export function DummyBattleReport({skill,runs,sourceLabels,configured,unsupported=[],support=[],scope,onScope,tableLabel='模型傷害排名',readLedger}:Props){
 const privateCurrent=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1';
 const [localScope,setLocalScope]=useState<'all'|'primary'>('all'),[group,setGroup]=useState<'detail'|'skill'|'effect'>('detail');
 const evidenceId=useId();
 const [expanded,setExpanded]=useState<{key:string;reports:readonly Run['report'][];ledgers:Readonly<Record<string,DamageLedger|undefined>>}|null>(null);
 const validExpanded=expanded&&expanded.reports.length===runs.length&&runs.every((run,i)=>run.report===expanded.reports[i])?expanded:null;
 function toggle(key:string){
  if(validExpanded?.key===key){setExpanded(null);return;}
  const ledgers:Record<string,DamageLedger|undefined>={};
  for(const run of runs){try{ledgers[run.key]=run.ledger??readLedger?.(run.key);}catch{ledgers[run.key]=undefined;}}
  setExpanded({key,reports:runs.map(run=>run.report),ledgers});
 }
 const selectedScope=scope??localScope,field=selectedScope==='all'?'damage':'primary';
 if(!runs.length)return null;
 const ids=[...new Set(['direct',...configured])].filter(id=>runs.some(run=>run.report[id]));
 const ranked=ids.filter(id=>runs.some(run=>(run.report[id]?.[field]??0)>0));
 const omitted=ids.filter(id=>id!=='direct'&&!ranked.includes(id));
 const rows=group==='skill'?(ranked.length?[{id:'skill',label:skill,sources:ranked}]:[]):
  ranked.map(id=>({id,label:group==='detail'&&id!=='direct'?skill+' · '+(sourceLabels[id]??id):id==='direct'?(group==='effect'?'直擊（無特效）':skill):sourceLabels[id]??id,sources:[id]}));
 const value=(run:Run,sources:string[])=>sources.reduce((sum,k)=>sum+(run.report[k]?.[field]??0),0);
 rows.sort((a,b)=>value(runs[runs.length-1],b.sources)-value(runs[runs.length-1],a.sources));
 const total=(run:Run,key:'damage'|'primary')=>Object.values(run.report).reduce((n,line)=>n+line[key],0);
 const summaryBanner=<div className={'dummy-dps-banner '+(privateCurrent?'':'dummy-dps-compact')}>{runs.map(run=><div key={run.key}><strong>{privateCurrent?'本技能模型傷害小計':run.label}</strong>{privateCurrent&&<div><span>總傷害</span><b data-total-damage={total(run,'damage')}><CompactNumber value={total(run,'damage')} smallScientific={.005}/></b></div>}<div><span>全場 DPS</span><b><CompactNumber value={run.allDps} smallScientific={.005}/></b></div><div><span>主要目標 DPS</span><b><CompactNumber value={run.primaryDps} smallScientific={.005}/></b></div></div>)}</div>;
 return <section aria-label="完整模型戰報">
  {privateCurrent&&summaryBanner}
  <div className="loadout-fields dummy-fields">
   <label>排名分組<select value={group} onChange={e=>{setGroup(e.target.value as typeof group);setExpanded(null);}}><option value="detail">詳細（技能 × 特效）</option><option value="skill">技能</option><option value="effect">特效</option></select></label>
   <label>排名依據<select value={selectedScope} onChange={e=>{const next=e.target.value==='primary'?'primary':'all';if(onScope)onScope(next);else setLocalScope(next);}}><option value="all">全場</option><option value="primary">主要目標</option></select></label>
  </div>
  <table className="dummy-report dummy-wide-report" aria-label={tableLabel}>
   <thead><tr><th scope="col">排名</th><th scope="col">{group==='skill'?'技能':group==='effect'?'特效':'技能與特效'}</th>{runs.map(run=><th scope="col" key={run.key}>{run.label}</th>)}</tr></thead>
   <tbody>{rows.map((row,index)=>{
    const open=validExpanded?.key===row.id,id=evidenceId+'-'+row.id;
    return <Fragment key={row.id}><tr onClick={()=>toggle(row.id)} style={{cursor:'pointer'}}><td>{index+1}</td><th scope="row">
     <button type="button" aria-expanded={open} aria-controls={open?id:undefined} onClick={e=>{e.stopPropagation();toggle(row.id);}} style={{textAlign:'left',maxWidth:'100%',overflowWrap:'anywhere',whiteSpace:'normal'}}>{row.label}<small>{open?'收合來源證據':'查看公式／事件'}</small></button></th>
    {runs.map(run=><td key={run.key} data-damage={value(run,row.sources)}><CompactNumber value={value(run,row.sources)} smallScientific={.005}/>
     {privateCurrent&&(()=>{const sum=total(run,field),pct=sum?100*value(run,row.sources)/sum:0,dps=sum?value(run,row.sources)/sum*(selectedScope==='all'?run.allDps:run.primaryDps):0;return <small><CompactNumber value={dps} smallScientific={.005}/> DPS · {pct>0&&pct<.01?'<0.01':pct.toFixed(2)}%</small>})()}
     <small>{row.sources.reduce((n,k)=>n+(run.report[k]?.activations??0),0)} 次觸發 · {row.sources.reduce((n,k)=>n+(run.report[k]?.hits??0),0)} 次傷害{selectedScope==='primary'?'（次數為來源全場紀錄）':''}</small></td>)}
   </tr>{open&&<tr id={id} data-report-source={row.id}><td colSpan={runs.length+2} style={{textAlign:'left'}}><DummyReportSourceEvidence runs={runs} sources={row.sources} scope={selectedScope} sourceLabels={sourceLabels} readLedgers={validExpanded!.ledgers}/></td></tr>}</Fragment>;
   })}</tbody>
  </table>
  {!privateCurrent&&summaryBanner}
  {(unsupported.length>0||support.length>0)&&<p>以上為已建模傷害小計，不是完整遊戲實測 DPS；未知與輔助不加入排名。</p>}
  {!rows.length&&<p>本範圍沒有正傷害事件。</p>}
  {omitted.length>0&&<section className="dummy-separated-effects" aria-label="本場未觸發與無正傷害"><h4>本場未觸發／無正傷害（不排名）</h4>
   <ul>{omitted.map(id=><li key={id}>{sourceLabels[id]??id}：{runs.map(run=>run.label+' '+((run.report[id]?.activations??0)>0?'有模型觸發，未記錄正傷害':'無正傷害，觸發原因待核')).join('／')}</li>)}</ul></section>}
  {!!unsupported.length&&<section className="dummy-separated-effects" aria-label="未建模特效"><h4>未建模（傷害未知，不排名）</h4><ul>{unsupported.map((text,i)=><li key={i}>{text}</li>)}</ul></section>}
  {!!support.length&&<section className="dummy-separated-effects" aria-label="輔助效果"><h4>輔助效果（不直接計入 DPS）</h4><ul>{support.map((text,i)=><li key={i}>{text}</li>)}</ul></section>}
 </section>;
}
