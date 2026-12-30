import {formatCompactNumber} from './compact-number';
import {CompactNumber} from './CompactNumber';
import {useState} from 'react';
import {efficiencyPerMillion,type ascensionEfficiency} from './ascension-efficiency';
import {withoutOneSocket} from './dummy-single-card';
import {evaluateV2Candidate,prepareV2Ascension,v2CandidateNeeds,v2ComparisonAllowed,v2ComparisonPartial,type V2Candidate,type V2CandidateConditions,type V2CompareConfig,type V2Pair} from './dummy-v2-candidates';

const fmt=(n:number)=>formatCompactNumber(n,{smallScientific:.01});
const signed=(n:number)=>(n>0?'+':'')+fmt(n);
type Row={candidate:V2Candidate|null;label:string;conditions:V2CandidateConditions;result?:V2Pair;error?:string};
export function DummyV2Compare({pair,config}:{pair:V2Pair;config:V2CompareConfig}){
 const [rows,setRows]=useState<Row[]>([]);
 const [slot,setSlot]=useState('');
 const [kind,setKind]=useState<'plans'|'removal'|'ascension'>('plans');
 const [error,setError]=useState('');
 const [cost,setCost]=useState<ReturnType<typeof ascensionEfficiency>|null>(null);
 const allowed=v2ComparisonAllowed(pair);
 const available=config.slots.filter(s=>s.current&&!s.unopened);
 function preparePlans(){
  setError('');setRows([]);setCost(null);setKind('plans');
  try{
   const candidates=config.compareWeapons();
   if(candidates.length!==4||candidates.filter(c=>c?.active).length!==1)throw Error('Invalid plans');
   setRows(candidates.map((candidate,i)=>({candidate,label:'方案 '+(i+1)+(candidate?.active?'（目前）':''),conditions:{}})));
  }catch{setError('方案裝備、卡片或版本無法核對，未準備比較。');}
 }
 function prepareRemoval(){
  setError('');setRows([]);setCost(null);setKind('removal');
  try{
   const cards=withoutOneSocket(config.slots,slot);
   if(!cards)throw Error('Invalid socket');
   setRows([{candidate:{cards,panel:config.panelFor(cards),skillBonus:config.skillBonus},label:'移除 '+available.find(s=>s.id===slot)!.current!.name+'（'+slot+'）',conditions:{}}]);
  }catch{setError('孔位或配置無法核對，未準備比較。');}
 }
 function prepareAscension(){
  setError('');setRows([]);setCost(null);setKind('ascension');
  try{
   const plan=prepareV2Ascension(config);
   setCost(plan.cost);
   if(plan.candidate)setRows([{candidate:plan.candidate,label:'升階後配置',conditions:{}}]);
  }catch{setError('升階目標、版本或材料無法核對，未產生比較。');}
 }
 const ratio=(delta:number|null)=>{const v=efficiencyPerMillion(delta,cost?.total??null);return v===null?'待核／不適用':signed(v);};
 function update(i:number,k:keyof V2CandidateConditions,value:string){
  setRows(old=>old.map((row,j)=>i===j?{...row,conditions:{...row.conditions,[k]:value},result:undefined,error:undefined}:row));
 }
 function calculate(){
  setRows(old=>old.map(row=>{
   if(!row.candidate)return row;
   try{return {...row,result:evaluateV2Candidate(pair,row.candidate,config.cardStep,row.conditions),error:undefined};}
   catch{return {...row,result:undefined,error:'所需配置數值未確認或模型輸入無法核對，傷害未知。'};}
  }));
 }
 return <details className="dummy-detail"><summary>v2 四武器方案／單卡移除比較／升階效益</summary>
  <section aria-label="v2 同場景方案及單卡比較">
   <p>同一已確認場景、固定命中間隔 {pair.jerry.scene.gap} 秒，不隨急速變動。重新計算每套模擬配裝的直傷、卡片階級與面板，非遊戲實測，不會保存、扣卡或換裝。</p>
   {!allowed?<p>只接受現行十字斬首者的配裝估算。請清空實測暴擊並重新確認 v2 場景；不可把原配置實測直接套到變更配置。</p>:<>
    <button type="button" onClick={preparePlans}>準備四個 v2 武器方案</button>
    <label>v2 移除孔位 <select value={slot} onChange={e=>{setSlot(e.target.value);if(kind==='removal')setRows([]);}}>
     <option value="">選擇已插卡片</option>{available.map(s=><option value={s.id} key={s.id}>{s.current!.name}（{s.id}）</option>)}
    </select></label>
    <button type="button" disabled={!slot} onClick={prepareRemoval}>準備 v2 單卡移除</button>
    {config.ascensionPlan&&<button type="button" onClick={prepareAscension}>準備 v2 升階目標效益</button>}
    {kind==='ascension'&&cost&&<section aria-label="v2 升階成本效益">
     <p>沿用原「升階目標」、已登記卡冊及已知配方；GS 採原卡片 GS 模型，不受木樁版本影響。</p>
     <p>變更 {cost.changed} 孔；GS 差額 <strong data-v2-ascension-gs={cost.gs??'unknown'}>{cost.gs===null?'待核':signed(cost.gs)}</strong>。{cost.limited>0&&(' '+cost.limited+' 孔尚未達成目標，僅試算已知可達階級。')}</p>
     <p>缺少材料 {cost.missing} 張（{cost.unpriced} 張價格待核）；已知合成費 {fmt(cost.fee)} 點{cost.unknownFees>0&&('，另有 '+cost.unknownFees+' 次費用待核')}；已涵蓋缺卡參考小計 {cost.materialPoints===null?'待核':fmt(cost.materialPoints)+' 點'}。</p>
     <p>從登記卡冊取得目標完整配置的新增支出參考 <strong data-v2-ascension-cost={cost.total??'unknown'}>{cost.total===null?'待核':fmt(cost.total)+' 點'}</strong>；含原模擬配裝缺卡，不是單純升階費。不含已有卡片機會成本，不外推歷史掛價。每百萬點 GS 差額：{ratio(cost.gs)}。</p>
     {cost.changed===0&&<p>目前無可核對的升階變更，DPS 不比較。</p>}
    </section>}
    {rows.length>0&&<>
     <p>若配置具有依賴最大 HP 或裝備／卡片原始閃避的特效，須獨立核對該配置數值；不借用目前配置的測量值。其他已確認場景條件固定。</p>
     {rows.map((row,i)=>{if(!row.candidate||row.candidate.active)return null;const needs=v2CandidateNeeds(row.candidate,config.cardStep,pair);return needs.playerMaxHp||needs.rawGearCardFlee?<fieldset key={i}><legend>{row.label}：獨立條件</legend>
      {needs.playerMaxHp&&<label>角色最大 HP（候選）<input type="number" min="1" step="any" value={row.conditions.playerMaxHp??''} placeholder={row.candidate.panel.hp===undefined?'未確認':String(row.candidate.panel.hp)} onChange={e=>update(i,'playerMaxHp',e.target.value)}/></label>}
      {needs.rawGearCardFlee&&<label>裝備與卡片原始迴避 %（候選）<input type="number" step="any" value={row.conditions.rawGearCardFlee??''} onChange={e=>update(i,'rawGearCardFlee',e.target.value)}/></label>}
     </fieldset>:null;})}
     <button type="button" onClick={calculate}>{kind==='plans'?'計算 v2 四方案':kind==='ascension'?'計算 v2 升階 DPS':'計算 v2 單卡移除差值'}</button>
     {rows.some(row=>row.result||row.error)&&<table className="dummy-report" aria-label="v2 同場景比較結果"><thead><tr><th>配置／模型</th><th>全場 DPS</th><th>主目標 DPS</th></tr></thead><tbody>
      {rows.flatMap((row,i)=>{if(!row.result)return [<tr key={i}><th>{row.label}</th><td colSpan={2}>{row.candidate?row.error??'尚未計算':'未設定／不同職業或資料待核，傷害未知'}</td></tr>];
       const result=row.result,partial=v2ComparisonPartial(result)||v2ComparisonPartial(pair);
       return (['jerry','reference'] as const).map(model=><tr key={i+model}><th scope="row">{row.label}<small>{model==='jerry'?'Jerry':'參考'}{v2ComparisonPartial(result)?' · 僅已建模部分':''}</small></th>
        {(['allDps','primaryDps'] as const).map(key=><td key={key}>{kind==='removal'?<>{fmt(pair[model][key])}／{fmt(result[model][key])}<small>{partial?'完整保留效益未知':'保留效益 '+signed(pair[model][key]-result[model][key])}</small></>:kind==='ascension'?<>{fmt(pair[model][key])}／{fmt(result[model][key])}<small data-v2-ascension-dps={result[model][key]-pair[model][key]}>差額 {signed(result[model][key]-pair[model][key])} · 每百萬點：{partial?'未完整建模':ratio(result[model][key]-pair[model][key])}</small></>:<CompactNumber value={result[model][key]} smallScientific={.01}/>}</td>)}</tr>);})}
     </tbody></table>}
     {kind==='ascension'&&<p>升階前／後 DPS 為同一 v2 模型的推估；不代表實戰，若原配置或候選含未建模特效，完整效益未知。</p>}
     {kind==='removal'&&<p>單卡移除顯示目前／移除後 DPS；正差值為保留該卡的模型效益，不可把多張卡的差值直接相加。</p>}
    </>}
   </>}
   {error&&<p role="alert">{error}</p>}
  </section>
 </details>;
}
