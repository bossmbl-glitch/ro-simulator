import {useState} from 'react';
import {compareControlledGameTrials,makeControlledTrialReceipt,type TrialMeasurement} from './controlled-game-trial';
import {sharedSceneLabel,type SharedDummyScene} from './dummy-preferences';
const blank=()=>({allA:'',allB:'',primaryA:'',primaryB:'',hitsA:'',hitsB:''});
type Draft=ReturnType<typeof blank>;
const parse=(s:string,optional=false,integer=false)=>{
 const t=s.trim();if(!t&&optional)return null;
 if(!/^\d+(?:\.\d+)?$/.test(t))throw Error('請輸入非負數字；未知明細留白。');
 const n=Number(t);if(!Number.isFinite(n)||n>1e30||integer&&!Number.isSafeInteger(n))throw Error('數值超出範圍，命中須為整數。');
 return n;
};
const num=(x:number)=>Math.abs(x)>=10000?(x/10000).toLocaleString('zh-TW',{maximumFractionDigits:2})+' 萬':x.toLocaleString('zh-TW',{maximumFractionDigits:2});
const scale=(x:number|null)=>x===null?'待確認':x.toLocaleString('zh-TW',{maximumFractionDigits:3})+' 倍';
export function ControlledGameTrial({sharedScene}:{sharedScene?:SharedDummyScene|null}){
 const [version,setVersion]=useState(''),[role,setRole]=useState(''),[target,setTarget]=useState('巴風特'),[variable,setVariable]=useState('伏擊'),[duration,setDuration]=useState(''),[targets,setTargets]=useState('2');
 const [pairs,setPairs]=useState<Draft[]>([blank()]),[same,setSame]=useState(false),[result,setResult]=useState<ReturnType<typeof compareControlledGameTrials>>(null),[error,setError]=useState('');
 const [notes,setNotes]=useState(''),[receipt,setReceipt]=useState(''),[copyStatus,setCopyStatus]=useState('');
 const clearReceipt=()=>{setReceipt('');setCopyStatus('')};
 const reset=()=>{setResult(null);setError('');clearReceipt()};
 const field=(label:string,value:string,set:(v:string)=>void,text=false)=><label>{label}<input aria-label={label} value={value} inputMode={text?'text':'decimal'} onChange={e=>{set(e.currentTarget.value);reset()}}/></label>;
 const edit=(i:number,key:keyof Draft,v:string)=>{setPairs(p=>p.map((x,j)=>j===i?{...x,[key]:v}:x));reset()};
 const measure=(row:Draft,side:'A'|'B'):TrialMeasurement=>({all:parse(row['all'+side as keyof Draft])!,primary:parse(row['primary'+side as keyof Draft],true),hits:parse(row['hits'+side as keyof Draft],true,true)});
 const trialContext=()=>({gameVersion:version,role,target,variable,duration:sharedScene?.duration??parse(duration)!,targetCount:sharedScene?.targetCount??parse(targets,false,true)!,conditionsMatched:same});
 const trialPairs=()=>pairs.map(p=>({baseline:measure(p,'A'),candidate:measure(p,'B')}));
 function exportReceipt(){
  clearReceipt();
  try{
   const evidence=makeControlledTrialReceipt(trialContext(),trialPairs(),notes,sharedScene??null);
   if(!evidence)throw Error('請先核對實測輸入及附註。');
   setReceipt(JSON.stringify(evidence,null,2));
  }catch(e){setCopyStatus(e instanceof Error?e.message:'無法產生實測紀錄。')}
 }
 async function copyReceipt(){
  try{await navigator.clipboard.writeText(receipt);setCopyStatus('已複製實測紀錄。')}
  catch{setCopyStatus('無法直接複製，請選取下方文字手動複製。')}
 }
 function compare(){
  try{
   if(sharedScene===null)throw Error('請先設定相同的木樁戰鬥環境。');
   const r=compareControlledGameTrials(trialContext(),trialPairs());
   if(!r)throw Error('請核對版本、角色、目標、唯一變因及每組的總傷害；主目標不得大於全場。');
   setResult(r);setError('');clearReceipt();
  }catch(e){setResult(null);setError(e instanceof Error?e.message:'請核對輸入。')}
 }
 return <details className="manual-calibration controlled-game-trial"><summary>遊戲實測 A/B（單一變因）</summary>
  <p>例如同角色、巴風特與相同目標數，關閉／開啟伏擊各測一次。至少重複三組，輪流測試，才較能區分隨機波動。單靠總傷害不能確認伏擊連鎖。</p>
  <div className="manual-grid">{field('遊戲實測版本',version,setVersion,true)}{field('角色／配裝代號',role,setRole,true)}{field('主目標名稱',target,setTarget,true)}{field('唯一變動條件',variable,setVariable,true)}
   {sharedScene===undefined?<>{field('每次測試秒數',duration,setDuration)}{field('同場目標數',targets,setTargets)}</>:<p>{sharedScene?sharedSceneLabel(sharedScene):'戰鬥環境待確認'}</p>}</div>
  {pairs.map((p,i)=><fieldset key={i}><legend>第 {i+1} 組實測</legend><div className="manual-grid">
   {([['allA','A 基準（關閉）全場傷害'],['allB','B 比較（開啟）全場傷害'],['primaryA','A 主目標傷害（選填）'],['primaryB','B 主目標傷害（選填）'],['hitsA','A 命中數（選填）'],['hitsB','B 命中數（選填）']] as const).map(([key,label])=><div key={key}>{field('第 '+(i+1)+' 組 '+label,p[key],v=>edit(i,key,v))}</div>)}</div>
   {pairs.length>1&&<button onClick={()=>{setPairs(rows=>rows.filter((_,j)=>j!==i));reset()}} type="button">移除此組</button>}</fieldset>)}
  <button type="button" disabled={pairs.length>=30} onClick={()=>{setPairs(p=>[...p,blank()]);reset()}}>新增一組實測</button>
  <label className="manual-check"><input type="checkbox" checked={same} onChange={e=>{setSame(e.currentTarget.checked);reset()}}/>每組除唯一變因外，配裝、卡片、天賦、時間、目標、攻擊方式與增益皆相同</label>
  <button type="button" onClick={compare}>比較兩組遊戲實測</button>{error&&<p role="alert">{error}</p>}
  {result&&<section aria-label="控制變因實測結果"><strong>{result.status==='repeated-observation'?'已比較 '+result.pairCount+' 組實測':'樣本較少，建議再重複測試'}</strong>
   <dl><dt>全場 DPS（A / B，中位數）</dt><dd>{num(result.baselineDps!.median)} / {num(result.candidateDps!.median)}</dd>
    <dt>全場傷害倍率（配對中位數）</dt><dd>{scale(result.ratio?.median??null)}{result.ratio&&'（'+scale(result.ratio.min)+'～'+scale(result.ratio.max)+'）'}</dd>
    <dt>主目標傷害倍率</dt><dd>{scale(result.primaryRatio?.median??null)}</dd><dt>配對 DPS 增減中位數</dt><dd>{num(result.deltaDps!.median)}</dd></dl>
   {!!result.zeroBaselineCount&&<p>有 {result.zeroBaselineCount} 組基準為 0，不能計算倍率；仍保留絕對差值。</p>}
   <div className="manual-scroll"><table><thead><tr><th>組別</th><th>A DPS</th><th>B DPS</th><th>倍率</th><th>命中增減</th></tr></thead><tbody>{result.rows.map(row=><tr key={row.index}><th>{row.index}</th><td>{num(row.baselineDps)}</td><td>{num(row.candidateDps)}</td><td>{scale(row.ratio)}</td><td>{row.hitDelta===null?'待確認':num(row.hitDelta)}</td></tr>)}</tbody></table></div>
   <label>實測附註（選填，例：戰報事件時間或目標編號）<textarea rows={3} aria-label="實測附註" value={notes} maxLength={2000} onChange={e=>{setNotes(e.currentTarget.value);clearReceipt()}}/></label>
   <p>產生紀錄包含你輸入的角色代號、原始 A/B 數字、共同戰鬥環境及附註。請先確認沒有私人資訊再自行分享。</p>
   <button type="button" onClick={exportReceipt}>產生實測紀錄</button>
   {receipt&&<><textarea aria-label="實測紀錄文字" readOnly rows={8} value={receipt}/><button type="button" onClick={copyReceipt}>複製實測紀錄</button></>}
   {copyStatus&&<p role="status">{copyStatus}</p>}
   <p>這是真實遊戲輸入的比較，不是程式計算傷害或連鎖證明。未儲存到任何角色或雲端。</p></section>}
 </details>;
}
