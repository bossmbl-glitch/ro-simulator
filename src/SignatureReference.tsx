import {useState} from 'react';
import signatures from './data/hans-v0370-advanced-signatures.json';

export default function SignatureReference() {
 const [jobIndex,setJobIndex]=useState(0);
 const job=signatures.jobs[jobIndex];
 const thresholds=signatures.selectionRules.slotRebirthThresholds.join('、');
 return <>
  <p className="balance-source">
   進階三轉的 {signatures.counts.jobs} 個職業項目、{signatures.counts.selectableOptions} 個招牌選項。
   展開共用選項後共 {signatures.counts.jobSkillPairs} 筆技能係數。
   招牌欄位在轉生 {thresholds} 次開放。
  </p>
  <label className="balance-version">
   <span>招牌技能職業</span>
   <select value={jobIndex} onChange={event=>setJobIndex(event.currentTarget.selectedIndex)}>
    {signatures.jobs.map((entry,index)=><option key={entry.id} value={index}>{entry.name}</option>)}
   </select>
  </label>
  <table className="balance-table" aria-label={job.name+'進階三轉招牌技能係數'}>
   <thead><tr><th scope="col">招牌技能</th><th scope="col">一般遠征</th><th scope="col">團本</th></tr></thead>
   <tbody>{job.options.flatMap(option=>option.skills.map((skill,index)=><tr key={option.id+'-'+skill.id}>
    <th scope="row">{skill.name}{index===0&&option.skills.length>1&&<small>下列 {option.skills.length} 招共用一個招牌欄位</small>}</th>
    <td>×{skill.expedition.toFixed(2)}</td>
    <td>×{skill.raid.toFixed(2)}</td>
   </tr>))}</tbody>
  </table>
  <p className="balance-source">
   <a href={signatures.source.page}>漢斯服玩家試算站</a>的 {signatures.source.publishedDataVersion} 預設係數。
   Jerry 28.85 的適用情況待核對。
  </p>
 </>;
}
