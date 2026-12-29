import {useState} from 'react';
import {runDummyV2Trial,type TrialBase,type TrialConfiguration,type TrialSelection,type TrialConditions,type TrialResult} from './dummy-v2-trial';
import {dummyV2Sources} from './dummy-v2-report';
import {sourceNames} from './dummy-v2-labels';
import type {DummyModelMode} from './dummy-v2-adapter';

const fields:Record<keyof TrialConditions,string>={
 playerHp:'角色固定血量 %',primaryHp:'主目標固定血量 %',hurtGap:'受擊間隔（秒）',incomingDamage:'每次受到的傷害',jerrySignature:'Jerry 倍率',
 currentMaxHp:'目前配裝最大 HP',trialMaxHp:'試用配裝最大 HP',currentRawFlee:'目前配裝原始裝備與卡片迴避 %',trialRawFlee:'試用配裝原始裝備與卡片迴避 %',
};
const keys=Object.keys(fields) as (keyof TrialConditions)[];
const empty=():TrialConditions=>Object.fromEntries(keys.map(key=>[key,''])) as TrialConditions;
const format=(n:number)=>n!==0&&Math.abs(n)<.01?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:2});
const signed=(n:number)=>(n>0?'+':'')+format(n);
type Props={base:TrialBase;current:TrialConfiguration;candidate:TrialConfiguration;selection:TrialSelection;cardStep:number;modelMode:DummyModelMode};

export default function DummyV2Trial({base,current,candidate,selection,cardStep,modelMode}:Props){
 const [values,setValues]=useState<TrialConditions>(empty);
 const [confirmed,setConfirmed]=useState(false);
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
 return <section aria-label="v2 試卡唯讀比較" style={{overflowWrap:'anywhere'}}>
  <p>比較 39 特效 v2 模型；僅依目前與試用配裝的獨立面板基礎估算迴旋斬，並非實測或實戰保證。不移用原配裝實測單次暴擊，不會實際裝卡、扣卡冊或保存歷史。</p>
  <p>試用 {selection.name}（{selection.key}） · {selection.replacement?'替換孔位 '+selection.replacement.slotId+'（'+selection.replacement.cardKey+'）':'額外試用（不視為合規實際配裝）'}</p>
  <p>{base.mode==='raid'?'團本':'一般遠征'} · {base.primaryBoss?'首領':'一般怪'} · 迴旋斬 Lv.{base.level} · {base.duration} 秒 · 每波 {base.targetsHit}／{base.targetCount} 目標 · 固定間隔 {base.gap} 秒 · 距離 {base.radius} 公尺</p>
  <p>共用場景（血量比例、受擊、Jerry 倍率）固定；兩套實際最大 HP 和裝備／卡片原始迴避可能不同，請分別確認；不可將面板總迴避當作原始裝備／卡片迴避。</p>
  <p>目前配置暴擊率 {format(current.panel.crit)}% · 試用暴擊率 {format(candidate.panel.crit)}%。
   {current.panel.hp!==undefined?' 目前面板估計 HP '+format(current.panel.hp)+'。':''}
   {candidate.panel.hp!==undefined?' 試用面板估計 HP '+format(candidate.panel.hp)+'。':''}</p>
  <div className="loadout-fields dummy-fields">
   {keys.map(k=><label key={k}>{fields[k]}<input type="number" inputMode="decimal" step="any" required value={values[k]} onChange={e=>edit(k,e.target.value)}/></label>)}
  </div>
  {missing.length>0&&<p>待填：{missing.map(k=>fields[k]).join('、')}</p>}
  <label className="dummy-check"><input type="checkbox" checked={confirmed} disabled={!!missing.length}
   onChange={e=>{setConfirmed(e.target.checked);setResult(undefined);setError('');}}/>我已確認兩套配裝條件，僅使用模型基礎試算</label>
  <button className="loadout-primary" type="button" disabled={!confirmed||!!missing.length} onClick={calculate}>計算 v2 試卡差值</button>
  {error&&<p role="alert">{error}</p>}
  {result&&<section aria-label="v2 試卡比較結果">
   <p>模型結果（非遊戲實測） · 正值代表試用配置較高。</p>
   {(['current','candidate'] as const).map(side=><div key={side}>
    <strong>{side==='current'?'目前配裝':'試用配裝'}</strong>
    {result[side].unknown.length>0&&<p>未建模（實際傷害未知）：{result[side].unknown.join('、')}</p>}
    {result[side].support.length>0&&<p>未模擬選技輔助：{result[side].support.join('、')}</p>}
   </div>)}
   <table aria-label="v2 試卡 DPS 差值" className="dummy-report">
    <thead><tr><th>模型／範圍</th><th>目前／試用</th><th>試用差值</th></tr></thead>
    <tbody>{models.flatMap(model=>(['allDps','primaryDps'] as const).map(scope=>{
     const a=result.current[model]![scope],b=result.candidate[model]![scope];
     return <tr key={model+scope}><th scope="row">{model==='jerry'?'Jerry':'參考'} · {scope==='allDps'?'全場':'主目標'}</th>
      <td>{format(a)}／{format(b)}</td><td data-trial-dps-delta={b-a}>{signed(b-a)}</td></tr>;
    }))}</tbody>
   </table>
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
