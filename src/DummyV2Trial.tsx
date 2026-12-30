import {formatCompactNumber} from './compact-number';
import {CompactNumber} from './CompactNumber';
import {useState} from 'react';
import {defaultDummyEncounter} from './dummy-default-encounter';
import {runDummyV2Trial,type TrialBase,type TrialConfiguration,type TrialSelection,type TrialConditions,type TrialResult} from './dummy-v2-trial';
import {dummyV2Sources} from './dummy-v2-report';
import {sourceNames} from './dummy-v2-labels';
import type {DummyModelMode} from './dummy-v2-adapter';
import './dummy-trial-results.css';

const fields:Record<keyof TrialConditions,string>={
 playerHp:'角色固定血量 %',primaryHp:'主目標固定血量 %',hurtGap:'受擊間隔（秒）',incomingDamage:'每次受到的傷害',jerrySignature:'Jerry 倍率',
 currentMaxHp:'目前配裝最大 HP',trialMaxHp:'試用配裝最大 HP',currentRawFlee:'目前配裝原始裝備與卡片迴避 %',trialRawFlee:'試用配裝原始裝備與卡片迴避 %',
};
const keys=Object.keys(fields) as (keyof TrialConditions)[];
const groups=[
 {id:'shared',label:'共同戰鬥條件',keys:['playerHp','primaryHp','hurtGap','incomingDamage','jerrySignature']},
 {id:'current',label:'目前配裝條件',keys:['currentMaxHp','currentRawFlee']},
 {id:'trial',label:'試用配裝條件',keys:['trialMaxHp','trialRawFlee']},
] as const satisfies readonly {id:string;label:string;keys:readonly (keyof TrialConditions)[]}[];

const format=(n:number)=>formatCompactNumber(n,{smallScientific:.01});
const signed=(n:number)=>(n>0?'+':'')+format(n);
type Props={base:TrialBase;current:TrialConfiguration;candidate:TrialConfiguration;selection:TrialSelection;cardStep:number;modelMode:DummyModelMode;currentRawFlee?:number;candidateRawFlee?:number};

export default function DummyV2Trial({base,current,candidate,selection,cardStep,modelMode,currentRawFlee,candidateRawFlee}:Props){
 const [values,setValues]=useState<TrialConditions>(()=>{const a=defaultDummyEncounter(current.panel.hp,currentRawFlee),b=defaultDummyEncounter(candidate.panel.hp,candidateRawFlee);return {playerHp:a.playerHp,primaryHp:a.primaryHp,hurtGap:a.hurtGap,incomingDamage:a.incomingDamage,jerrySignature:a.jerrySignature,currentMaxHp:a.playerMaxHp,trialMaxHp:b.playerMaxHp,currentRawFlee:a.rawGearCardFlee,trialRawFlee:b.rawGearCardFlee}});
 const [confirmed,setConfirmed]=useState(()=>keys.every(k=>!!values[k]));
 const [result,setResult]=useState<TrialResult>();
 const [error,setError]=useState('');
 const models:readonly ('jerry'|'reference')[]=modelMode==='compare'?['jerry','reference']:[modelMode];
 const missing=keys.filter(k=>!values[k].trim()||!Number.isFinite(Number(values[k])));
 function edit(key:keyof TrialConditions,value:string){
  setValues({...values,[key]:value});setConfirmed(false);setResult(undefined);setError('');
 }
 function calculate(){
  setResult(undefined);
  if(!confirmed||missing.length)return;
  if(+values.playerHp<0||+values.playerHp>100||+values.primaryHp<0||+values.primaryHp>100||
   +values.currentMaxHp<=0||+values.trialMaxHp<=0){setError('血量請填 0 到 100%，兩套最大 HP 都須大於 0。');return;}
  if(+values.hurtGap<0||+values.hurtGap>120||+values.incomingDamage<0||+values.incomingDamage>1e30||
   (+values.hurtGap===0?+values.incomingDamage!==0:+values.incomingDamage===0)){
   setError('受擊間隔須為 0 到 120 秒；無受擊時傷害填 0，有受擊須填正值傷害。');return;
  }
  if(+values.jerrySignature<1||+values.jerrySignature>100){setError('Jerry 倍率須為 1 到 100。');return;}
  try{setResult(runDummyV2Trial(base,current,candidate,selection,cardStep,values,modelMode));setError('');}
  catch(e){setError(e instanceof Error&&e.message==='Too many v2 hurt events'?'受擊次數超過 14,400 次預覽上限，請增加間隔。':'場景、試用卡或模型資料無法核對，未產生預覽。');}
 }
 return <section className="dummy-trial-results" aria-label="v2 試卡唯讀比較">
  <h3>傷害前後比較</h3>
  <p className="dummy-trial-notice">依目前角色配裝估算，預設滿血、不受擊，不改配裝或庫存。</p>
  <p className="dummy-trial-selection">試用 {selection.name} · {selection.replacement?'替換原卡片':'插入空孔'}</p>
  <p className="dummy-trial-scene">{base.mode==='raid'?'團本':'一般遠征'} · {base.primaryBoss?'首領':'一般怪'} · 迴旋斬 Lv.{base.level} · {base.duration} 秒 · 每波 {base.targetsHit}／{base.targetCount} 目標 · 固定間隔 {base.gap} 秒 · 距離 {base.radius} 公尺</p>
  <details className="dummy-trial-explanation"><summary>模型限制與面板參考</summary>
   <p>比較 39 特效 v2 模型；僅依目前與試用配裝的獨立面板基礎估算迴旋斬，並非實測或實戰保證。不移用原配裝實測單次暴擊，不會實際裝卡、扣卡冊或保存歷史。</p>
   <p>目前配置暴擊率 {format(current.panel.crit)}% · 試用暴擊率 {format(candidate.panel.crit)}%。
    {current.panel.hp!==undefined?' 目前面板估計 HP '+format(current.panel.hp)+'。':''}
    {candidate.panel.hp!==undefined?' 試用面板估計 HP '+format(candidate.panel.hp)+'。':''}</p>
  </details>
  <details className="dummy-trial-explanation"><summary>進階：情境與面板資料</summary><div className="dummy-trial-condition-groups">
   {groups.map(group=><fieldset className={'dummy-trial-condition dummy-trial-condition-'+group.id} key={group.id}>
    <legend>{group.label}</legend>
    {group.id==='shared'?<p>同一血量比例、受擊與 Jerry 倍率套用兩組配裝。</p>:<p>分別確認各自的最大 HP 與原始裝備／卡片迴避，不用面板總迴避替代。</p>}
    <div className="loadout-fields dummy-fields">{group.keys.filter(k=>k!=='jerrySignature').map(k=><label key={k}>{fields[k]}<input type="number" inputMode="decimal" step="any" required value={values[k]} onChange={e=>edit(k,e.target.value)}/></label>)}</div>
   </fieldset>)}
  </div>
  {missing.length>0&&<p>待填：{missing.map(k=>fields[k]).join('、')}</p>}
  <label className="dummy-check"><input type="checkbox" checked={confirmed} disabled={!!missing.length}
   onChange={e=>{setConfirmed(e.target.checked);setResult(undefined);setError('');}}/>確認兩套配裝的試算條件</label></details>
  {missing.length>0&&<p>角色資料不足，請展開進階補充：{missing.map(k=>fields[k]).join('、')}</p>}
  <button className="loadout-primary" type="button" disabled={!confirmed||!!missing.length} onClick={calculate}>開始試算</button>
  {error&&<p role="alert">{error}</p>}
  {!result&&!error&&<p className="dummy-trial-empty">尚未試算，按開始試算查看傷害差異。</p>}
  {result&&<section className="dummy-trial-result" aria-label="v2 試卡比較結果" aria-live="polite">
   <h4>每秒傷害（DPS）比較</h4>
   <p>模型結果（非遊戲實測） · 正值代表試用配置較高。{(result.current.unknown.length||result.candidate.unknown.length)>0&&' 有特效公式待補，傷害僅包含已計入的效果。'}</p>
   <table aria-label="v2 試卡 DPS 差值" className="dummy-report dummy-trial-result-table" role="table">
    <thead><tr role="row"><th scope="col" role="columnheader">模型／範圍</th><th scope="col" role="columnheader">目前配裝</th><th scope="col" role="columnheader">試用配裝</th><th scope="col" role="columnheader">試用差值</th></tr></thead>
    <tbody>{models.flatMap(model=>(['allDps','primaryDps','totalDamage','cardDamage'] as const).map(scope=>{
     const calc=(side:typeof result.current)=>scope==='totalDamage'?side[model]!.allDps*base.duration:scope==='cardDamage'?dummyV2Sources.filter(k=>k!=='direct').reduce((sum,k)=>sum+side[model]!.report[k].damage,0):side[model]![scope];
     const a=calc(result.current),b=calc(result.candidate),delta=b-a;
     const percent=a>0?(delta/a)*100:null;
     return <tr role="row" key={model+scope}><th role="rowheader" scope="row">{model==='jerry'?'Jerry':'參考'} · {scope==='allDps'?'全場 DPS':scope==='primaryDps'?'主目標 DPS':scope==='totalDamage'?'總傷害':'已計入的卡片特效傷害'}</th>
      <td role="cell" className="dummy-trial-result-side" data-trial-current-dps={a}><small className="dummy-trial-mobile-label" aria-hidden="true">目前配裝</small><strong><CompactNumber value={a} smallScientific={.01}/></strong></td>
      <td role="cell" className="dummy-trial-result-side" data-trial-candidate-dps={b}><small className="dummy-trial-mobile-label" aria-hidden="true">試用配裝</small><strong><CompactNumber value={b} smallScientific={.01}/></strong></td>
      <td role="cell" className="dummy-trial-result-delta" data-trial-dps-delta={delta} data-direction={delta>0?'up':delta<0?'down':'equal'}><small className="dummy-trial-mobile-label" aria-hidden="true">試用差值</small><strong>{signed(delta)}</strong>
       <small>{percent!==null&&Number.isFinite(percent)?<span data-trial-dps-percent={percent}>{signed(percent)}%</span>:a===0?'基準為 0，不計百分比':'百分比無法表示'}</small></td></tr>;
    }))}</tbody>
   </table>
   <details className="dummy-trial-model-status"><summary>未建模特效與輔助效果（目前 {result.current.unknown.length+result.current.support.length}／試用 {result.candidate.unknown.length+result.candidate.support.length}）</summary>
    <div className="dummy-trial-model-status-grid">{(['current','candidate'] as const).map(side=><div key={side}>
     <strong>{side==='current'?'目前配裝':'試用配裝'}</strong>
     {result[side].unknown.length>0&&<p>未建模（實際傷害未知）：{result[side].unknown.join('、')}</p>}
     {result[side].support.length>0&&<p>未模擬選技輔助：{result[side].support.join('、')}</p>}
     {!result[side].unknown.length&&!result[side].support.length&&<p>無上述未建模或輔助項目列入本次清單。</p>}
    </div>)}</div>
   </details>
   <details><summary>試卡傷害來源（目前／試用）</summary>
    <ul>{models.map(model=><li key={model}>{model==='jerry'?'Jerry':'參考'}
     <ul>{dummyV2Sources.filter(source=>source==='direct'||[result.current,result.candidate].some(side=>side.activeEffects.some(effect=>effect===(source==='pillarBurn'?'pillar':source))))
      .map(source=><li key={source}>{sourceNames[source]}：{[result.current,result.candidate].map(side=>{
       const line=side[model]!.report[source];
       return line.hits>0&&line.damage>0?format(line.damage)+'（正傷害 '+line.hits+' 次）':
        source!=='direct'&&!side.activeEffects.some(effect=>effect===(source==='pillarBurn'?'pillar':source))?'未配置':'無正傷害事件，觸發原因未知';
      }).join('／')}</li>)}</ul>
    </li>)}</ul>
   </details>
  </section>}
 </section>;
}
