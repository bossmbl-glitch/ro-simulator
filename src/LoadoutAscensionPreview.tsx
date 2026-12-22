import {useState} from 'react';
import {jerryAscension} from './jerry-card-ascension';
import {previewLoadoutAscension} from './loadout-ascension';
import {formatPrice} from './format-price';
import type {CardOption,FitSlot} from './card-loadout';
import type {CostRecipe} from './loadout-cost';

type Props = {
 slots:FitSlot[];
 versions:ReadonlyMap<string,CardOption>;
 stock:Record<string,number>;
 owned:Record<string,number>;
 recipes:CostRecipe[];
 initialGs?:number;
};
const number = (value:number)=>value.toLocaleString('zh-TW');
function version(card:CardOption) {
 if (card.lap===null) return card.version;
 return card.lap===1 ? '原卡' : '改'+'⁰¹²³⁴⁵'[card.lap-1];
}
const versionCounts = (cards:Map<CardOption,number>)=>
 [...cards].map(([card,count])=>version(card)+'\u00a0×'+count).join('、');

export function LoadoutAscensionPreview({slots,versions,stock,owned,recipes,initialGs}:Props) {
 const [goal,setGoal] = useState(2);
 const [base,setBase] = useState(initialGs?.toString() ?? '');
 const result = previewLoadoutAscension(slots,versions,stock,recipes,goal);
 if (!result.rows.length) return <p>目前沒有已插卡片。插卡後即可查看升階試算。</p>;
 const entered = Number(base);
 const inputGs = base.trim() && Number.isSafeInteger(entered) && entered>=0 ? entered : null;
 const projected = inputGs===null || result.delta===null ? null : inputGs+result.delta;
 const hasLimited = result.rows.some(row=>row.limited>0);
 const {materials} = result;
 return <>
  <div className="loadout-fields">
   <label>目標等級<select value={goal} onChange={event=>setGoal(Number(event.currentTarget.value))}>
    {jerryAscension.map((_,index)=><option key={index} value={index+1}>改⁵＋{index+1}</option>)}
   </select></label>
   <label>目前總 GS<input type="number" min="0" step="1" inputMode="numeric" value={base} placeholder="填遊戲面板總 GS"
    onChange={event=>setBase(event.currentTarget.value)}/></label>
  </div>
  <dl className="loadout-stats loadout-ascension-stats" aria-label="升階結果" aria-live="polite">
   <div><dt>預估總 GS</dt><dd>{projected===null ? '—' : number(projected)}</dd></div>
   <div data-ascension-total={result.delta!==null&&result.delta>0?'gain':undefined}><dt>GS 增加量</dt><dd>{result.delta===null ? '待確認' : (result.delta>0?'+':'')+number(result.delta)}</dd></div>
   <div data-ascension-total={materials.missingCount>0?'missing':'ready'}><dt>還缺材料</dt><dd>{number(materials.missingCount)} 張</dd></div>
  </dl>
  <p className="loadout-effects">升階後卡片 GS {result.projectedCardGs===null ? '待確認' : number(result.projectedCardGs)}。
   {inputGs===null ? ' 填目前遊戲總 GS 後可試算升階後總 GS。' : ' 總 GS 以目前輸入值加上卡片 GS 差額估算。'}
   {' '}缺卡已扣除卡冊及可用的已插卡，材料按各階已知配方計算。</p>
  {hasLimited&&<p className="loadout-effects">部分卡片只能試算到較低階。表內已列出這些卡片的預估等級。</p>}
  <div className="loadout-ascension-list" aria-label="身上卡片、庫存與缺少材料">
   {result.rows.map(row=>{
    const changed=row.current.size!==row.proposed.size||[...row.current].some(([card,count])=>row.proposed.get(card)!==count);
    return <section className="loadout-ascension-row" key={row.id} aria-label={row.name}>
     <header><strong>{row.name}</strong>
      <div className="loadout-ascension-change">
       <span className="loadout-ascension-current">{versionCounts(row.current)}</span>
       <span className="loadout-ascension-next" data-upgraded={changed}>→ {versionCounts(row.proposed)}</span>
      </div>
      {row.limited>0&&<small className="loadout-ascension-limited">部分或全部未達目標</small>}
     </header>
     {row.materials.length ? <dl>
      {row.materials.map(({key,missing,used})=>{
       const option=versions.get(key);
       return <div className="loadout-ascension-material" key={key}>
        <dt>{option ? version(option) : key}</dt>
        <dd><span className="loadout-in-stock">庫存 {number(owned[key] ?? 0)} 張</span>
         {missing>0 ? <span className="loadout-ascension-shortage">還缺 <strong>{number(missing)} 張</strong></span>
          : <span className="loadout-ascension-ready">已備齊</span>}
         {used>0&&<small>試算會用掉現有 {number(used)} 張（含可用的已插卡）</small>}
        </dd>
       </div>;
      })}
     </dl> : <span className="loadout-ascension-ready">無需材料</span>}
    </section>;
   })}
  </div>
  <details className="loadout-stat-baseline loadout-ascension-fees">
   <summary>合成步驟與手續費</summary>
   <p>預估合成手續費 <strong>{materials.points ? formatPrice(materials.points)+' 點' : '0 點'}</strong>
    {materials.unknownFees>0&&'，另有 '+materials.unknownFees+' 次費用待確認'}。補卡價格另計。</p>
   {materials.steps.length>0&&<ol className="loadout-plan-actions">{materials.steps.map(step=>{
    const source = versions.get(step.source);
    const output = versions.get(step.output);
    return <li key={step.output}>{output?.card.name ?? step.output}：
     {source ? version(source) : step.source} {step.count*step.quantity} 張 → {output ? version(output) : step.output} {step.quantity} 張
     <small className="loadout-plan-fee">{step.fee===null ? '手續費待確認' : formatPrice(step.fee*step.quantity)+' 點'}</small>
    </li>;
   })}</ol>}
  </details>
 </>;
}
