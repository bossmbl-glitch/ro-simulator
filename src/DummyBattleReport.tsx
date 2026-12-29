import {useState} from 'react';
type ReportLine={damage:number;primary:number;hits:number;activations:number};
type Run={key:string;label:string;report:Record<string,ReportLine>;allDps:number;primaryDps:number};
type Props={skill:string;runs:readonly Run[];sourceLabels:Readonly<Record<string,string>>;configured:readonly string[];
 unsupported?:readonly string[];support?:readonly string[];scope?:'all'|'primary';onScope?:(scope:'all'|'primary')=>void;tableLabel?:string};
const format=(n:number)=>n!==0&&Math.abs(n)<.005?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:2});
export function DummyBattleReport({skill,runs,sourceLabels,configured,unsupported=[],support=[],scope,onScope,tableLabel='模型傷害排名'}:Props){
 const [localScope,setLocalScope]=useState<'all'|'primary'>('all'),[group,setGroup]=useState<'detail'|'skill'|'effect'>('detail');
 const selectedScope=scope??localScope,field=selectedScope==='all'?'damage':'primary';
 if(!runs.length)return null;
 const ids=[...new Set(['direct',...configured])].filter(id=>runs.some(run=>run.report[id]));
 const ranked=ids.filter(id=>runs.some(run=>(run.report[id]?.[field]??0)>0));
 const omitted=ids.filter(id=>id!=='direct'&&!ranked.includes(id));
 const rows=group==='skill'?(ranked.length?[{id:'skill',label:skill,sources:ranked}]:[]):
  ranked.map(id=>({id,label:group==='detail'&&id!=='direct'?skill+' · '+(sourceLabels[id]??id):id==='direct'?(group==='effect'?'直擊（無特效）':skill):sourceLabels[id]??id,sources:[id]}));
 const value=(run:Run,sources:string[])=>sources.reduce((sum,k)=>sum+(run.report[k]?.[field]??0),0);
 rows.sort((a,b)=>value(runs[runs.length-1],b.sources)-value(runs[runs.length-1],a.sources));
 return <section aria-label="完整模型戰報">
  <div className="dummy-dps-banner">{runs.map(run=><div key={run.key}><strong>{run.label}</strong><div><span>全場 DPS</span><b>{format(run.allDps)}</b></div><div><span>主要目標 DPS</span><b>{format(run.primaryDps)}</b></div></div>)}</div>
  {(unsupported.length>0||support.length>0)&&<p>以上為已建模傷害小計，不是完整遊戲實測 DPS；未知與輔助不加入排名。</p>}
  <div className="loadout-fields dummy-fields">
   <label>排名分組<select value={group} onChange={e=>setGroup(e.target.value as typeof group)}><option value="detail">詳細（技能 × 特效）</option><option value="skill">技能</option><option value="effect">特效</option></select></label>
   <label>排名依據<select value={selectedScope} onChange={e=>{const next=e.target.value==='primary'?'primary':'all';if(onScope)onScope(next);else setLocalScope(next);}}><option value="all">全場</option><option value="primary">主要目標</option></select></label>
  </div>
  <table className="dummy-report dummy-wide-report" aria-label={tableLabel}>
   <thead><tr><th scope="col">排名</th><th scope="col">{group==='skill'?'技能':group==='effect'?'特效':'技能與特效'}</th>{runs.map(run=><th scope="col" key={run.key}>{run.label}</th>)}</tr></thead>
   <tbody>{rows.map((row,index)=><tr key={row.id}><td>{index+1}</td><th scope="row">{row.label}</th>
    {runs.map(run=><td key={run.key} data-damage={value(run,row.sources)}>{format(value(run,row.sources))}
     <small>{row.sources.reduce((n,k)=>n+(run.report[k]?.activations??0),0)} 次觸發 · {row.sources.reduce((n,k)=>n+(run.report[k]?.hits??0),0)} 次傷害{selectedScope==='primary'?'（次數為來源全場紀錄）':''}</small></td>)}
   </tr>)}</tbody>
  </table>
  {!rows.length&&<p>本範圍沒有正傷害事件。</p>}
  {omitted.length>0&&<section className="dummy-separated-effects" aria-label="本場未觸發與無正傷害"><h4>本場未觸發／無正傷害（不排名）</h4>
   <ul>{omitted.map(id=><li key={id}>{sourceLabels[id]??id}：{runs.map(run=>run.label+' '+((run.report[id]?.activations??0)>0?'有模型觸發，未記錄正傷害':'無正傷害，觸發原因待核')).join('／')}</li>)}</ul></section>}
  {!!unsupported.length&&<section className="dummy-separated-effects" aria-label="未建模特效"><h4>未建模（傷害未知，不排名）</h4><ul>{unsupported.map((text,i)=><li key={i}>{text}</li>)}</ul></section>}
  {!!support.length&&<section className="dummy-separated-effects" aria-label="輔助效果"><h4>輔助效果（不直接計入 DPS）</h4><ul>{support.map((text,i)=><li key={i}>{text}</li>)}</ul></section>}
 </section>;
}
