import {useState} from 'react';
import {sharedSceneLabel,type SharedDummyScene} from './dummy-preferences';
import {compareJerryBattleReceipts,type CalibrationReceipt,type CalibrationRow} from './jerry-battle-calibration';
import './manual-battle-calibration.css';
type Row={id:number;name:string;actual:string;model:string;actualPrimary:string;modelPrimary:string;actualHits:string;modelHits:string;actualTriggers:string;modelTriggers:string};
const blank=(id:number):Row=>({id,name:'',actual:'',model:'',actualPrimary:'',modelPrimary:'',actualHits:'',modelHits:'',actualTriggers:'',modelTriggers:''});
const n=(s:string,integer=false)=>{if(!s.trim())return null;const v=Number(s);if(!/^\d+(\.\d+)?$/.test(s.trim())||!Number.isFinite(v)||v<0||integer&&!Number.isSafeInteger(v))throw Error('請輸入非負數字，次數須為整數');return v};
export function ManualBattleCalibration({sharedScene}:{sharedScene?:SharedDummyScene|null}={}){
 const version='JERRY-20261230-user-confirmed';
 const [role,setRole]=useState(''),[scene,setScene]=useState(''),[duration,setDuration]=useState(''),[targets,setTargets]=useState('1');
 const [a,setA]=useState(''),[b,setB]=useState(''),[ap,setAP]=useState(''),[bp,setBP]=useState('');
 const [rows,setRows]=useState<Row[]>([]),[count,setCount]=useState(1),[fixed,setFixed]=useState(false),[complete,setComplete]=useState(false);
 const [result,setResult]=useState<ReturnType<typeof compareJerryBattleReceipts>|null>(null),[error,setError]=useState('');
 const field=(label:string,value:string,onChange:(v:string)=>void,text=false)=><label>{label}<input aria-label={label} inputMode={text?'text':'decimal'} value={value} onChange={e=>{onChange(e.target.value);setResult(null);setError('')}}/></label>;
 const update=(id:number,key:keyof Row,value:string)=>{setRows(old=>old.map(r=>r.id===id?{...r,[key]:value}:r));setResult(null)};
 function compare(){
  try{
   const seconds=sharedScene?sharedScene.duration:n(duration),targetCount=sharedScene?sharedScene.targetCount:n(targets,true);
   if(sharedScene===null)throw Error('請先核對戰鬥環境');
   const actualScene=sharedScene?sharedSceneLabel(sharedScene)+(scene.trim()?' · '+scene.trim():''):scene.trim();
   if(!version.trim()||!role.trim()||!actualScene||!seconds||!targetCount)throw Error('請填寫角色、測試條件、時間與目標數');
   if(rows.some(r=>!r.name.trim())||new Set(rows.map(r=>r.name.trim())).size!==rows.length)throw Error('每項傷害來源需有不同且一致的名稱');
   const identity={gameVersion:version.trim(),profileFingerprint:role.trim(),scenarioFingerprint:actualScene,durationSeconds:seconds,targetCount};
   const side=(s:'actual'|'model'):CalibrationRow[]=>rows.map(r=>({sourceId:r.name.trim(),label:r.name.trim(),damage:n(r[s]),primaryDamage:n(s==='actual'?r.actualPrimary:r.modelPrimary),hits:n(s==='actual'?r.actualHits:r.modelHits,true),activations:n(s==='actual'?r.actualTriggers:r.modelTriggers,true)}));
   const receipt=(actual:boolean):CalibrationReceipt=>({identity,origin:actual?'game-observation':'wiki-model',totalDamage:n(actual?a:b),primaryDamage:n(actual?ap:bp),completeSourceBreakdown:complete&&rows.length>0,rows:side(actual?'actual':'model')});
   const r=compareJerryBattleReceipts(receipt(true),receipt(false),{traceKind:fixed?'fixed':'random'});
   if(r.status==='rejected')throw Error('數值不符，請核對總傷害與各項明細');
   setResult(r);setError('');
  }catch(e){setError(e instanceof Error?e.message:'請確認資料');setResult(null)}
 }
 return <details className="manual-calibration"><summary>實測戰報比對</summary><p>只輸入同角色、同時間、同目標與同配裝的遊戲及維基傷害。沒有看到的欄位留白，確定為零才填 0。</p>
 <div className="manual-grid">{field('角色名稱或代號',role,setRole,true)}{field(sharedScene===undefined?'測試條件':'補充測試條件',scene,setScene,true)}{sharedScene===undefined?<>{field('時間（秒）',duration,setDuration)}{field('目標數',targets,setTargets)}</>:<p>{sharedScene?sharedSceneLabel(sharedScene):'戰鬥環境待確認'}</p>}{field('遊戲總傷害',a,setA)}{field('維基總傷害',b,setB)}{field('遊戲主目標傷害',ap,setAP)}{field('維基主目標傷害',bp,setBP)}</div>
 <h3>技能與特效傷害</h3><button type="button" onClick={()=>{setRows(r=>[...r,blank(count)]);setCount(c=>c+1);setResult(null)}}>新增傷害來源</button>
 {rows.map(row=><fieldset key={row.id}><legend>{row.name||'新增來源'}</legend><div className="manual-grid">{field('技能／特效名稱',row.name,v=>update(row.id,'name',v),true)}{(['actual','model','actualPrimary','modelPrimary','actualHits','modelHits','actualTriggers','modelTriggers'] as const).map((key,index)=><div key={key}>{field(['遊戲傷害','維基傷害','遊戲主目標','維基主目標','遊戲命中','維基命中','遊戲觸發','維基觸發'][index],row[key],v=>update(row.id,key,v))}</div>)}</div><button type="button" onClick={()=>{setRows(r=>r.filter(x=>x.id!==row.id));setResult(null)}}>移除</button></fieldset>)}
 <label className="manual-check"><input type="checkbox" checked={fixed} onChange={e=>{setFixed(e.target.checked);setResult(null)}}/>本次沒有隨機傷害或觸發</label>
 <label className="manual-check"><input type="checkbox" checked={complete} onChange={e=>{setComplete(e.target.checked);setResult(null)}}/>已核對兩份戰報，傷害來源及次數完整</label>
 <button type="button" onClick={compare}>比較傷害</button>{error&&<p role="alert">{error}</p>}
 {result?.status==='compared'&&result.totals&&<section aria-label="實測比較結果"><strong className={result.passes?'manual-pass':''}>{result.passes?'本次固定戰報符合 1% 誤差門檻':fixed?'有差異或缺資料':'包含隨機事件，需重複測試'}</strong>
 <p>總傷害誤差：{result.totals.all.errorFraction===null?'待確認':(result.totals.all.errorFraction*100).toFixed(2)+'%'}</p><div className="manual-scroll"><table><thead><tr><th>來源</th><th>遊戲</th><th>維基</th><th>差值</th><th>命中／觸發</th></tr></thead><tbody>{result.rows.map(r=><tr key={r.sourceId}><th>{r.label}</th><td>{r.damage.actual?.toLocaleString()??'—'}</td><td>{r.damage.predicted?.toLocaleString()??'—'}</td><td>{r.damage.delta?.toLocaleString()??'—'}</td><td>{r.hits.state==='within-tolerance'&&r.activations.state==='within-tolerance'?'一致':r.hits.state==='unknown'||r.activations.state==='unknown'?'待確認':'不同'}</td></tr>)}</tbody></table></div></section>}
 <p>只比較本次輸入，沒有儲存或修改角色。</p></details>
}
