import {useEffect,useRef,useState} from 'react';
import {
 attributes,attributeCap,attributeChangeCost,isAttributePanelField,levelAttributePoints,maxBaseLevel,maxStartingBudget,nextAttributeCost,panelFields,planStart,pointsPerRebirth,
 rebirthMaximum,remainingAttributePoints,startingAttributePoints,statBonuses,validatePlannedAttributeInput,
} from './loadout-attributes';
import type {Attribute,StatPlan} from './loadout-attributes';

type Props = {plan:StatPlan; totalStats:StatPlan['planned']; onChange:(plan:StatPlan)=>void;observationMismatch:boolean;onClearObservation:()=>void};
const numberFrom = (input:HTMLInputElement,min:number,max:number,whole=true) => {
 const value = input.valueAsNumber;
 return Number.isFinite(value)&&value>=min&&value<=max&&(!whole||Number.isSafeInteger(value)) ? value : undefined;
};

function AllocationInput({plan,attribute,onChange}:{plan:StatPlan;attribute:Attribute;onChange:(plan:StatPlan)=>void}){
 const value=plan.planned[attribute],label=attribute.toUpperCase(),remaining=remainingAttributePoints(plan);
 const [draft,setDraft]=useState<string|null>(null),[error,setError]=useState('');
 const cancel=useRef(false);
 // Any independent plan update (such as switching schemes or resetting points) invalidates old draft text.
 useEffect(()=>{setDraft(null);setError('')},[plan]);
 function commit(){
  if(cancel.current){cancel.current=false;setDraft(null);return;}
  if(draft===null)return;
  const checked=validatePlannedAttributeInput(plan,attribute,draft);
  setDraft(null);
  if(!checked.ok){
   const message={
    empty:'請輸入素質數值。','not-integer':'請輸入整數。','below-min':'至少為 1。',
    'above-cap':'上限為 '+checked.cap+'。','over-budget':'點數不足，可配至 '+checked.maxAffordable+'。',
   }[checked.reason];
   setError(message);
   return;
  }
  setError('');
  if(checked.value!==value)onChange({...plan,planned:{...plan.planned,[attribute]:checked.value}});
 }
 function stepButton(amount:-10|-1|1|10){
  const next=value+amount,withinRange=next>=1&&next<=attributeCap(attribute);
  const changeCost=withinRange?attributeChangeCost(value,next):0,increasing=amount>0,ten=Math.abs(amount)===10;
  return <button type="button" data-step={ten?'bulk':undefined}
   aria-label={label+' '+(increasing?'加':'減')+(ten?'十點':'一點')}
   title={withinRange?(increasing?'花費 ':'退回 ')+Math.abs(changeCost)+' 點':undefined}
   disabled={!withinRange||(increasing&&remaining<changeCost)}
   onMouseDown={event=>{if(draft!==null)event.preventDefault();}}
   onClick={()=>{setDraft(null);setError('');onChange({...plan,planned:{...plan.planned,[attribute]:next}});}}>
   {increasing?'＋':'−'}{ten?'10':''}
  </button>;
 }
 return <div className="loadout-allocation-input">
  <div className="loadout-attribute-step">
   {stepButton(-10)}{stepButton(-1)}
   <input aria-label={label+' 自行配點'} aria-invalid={!!error} aria-describedby={error?'allocation-error-'+attribute:undefined}
    className="loadout-allocation-value" type="text" inputMode="numeric" value={draft??String(value)}
    onFocus={event=>event.currentTarget.select()} onChange={event=>{setDraft(event.currentTarget.value);setError('')}}
    onBlur={commit} onKeyDown={event=>{
     if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur()}
     else if(event.key==='Escape'){event.preventDefault();cancel.current=true;setDraft(null);setError('');event.currentTarget.blur()}
    }}/>
   {stepButton(1)}{stepButton(10)}
  </div>
  {error&&<span className="loadout-allocation-error" role="status" id={'allocation-error-'+attribute}>{error}</span>}
 </div>;
}

export function LoadoutAttributePlanner({plan,totalStats,onChange,observationMismatch,onClearObservation}:Props) {
 const remaining = remainingAttributePoints(plan);
 const bonuses = statBonuses(plan.planned);
 const bonusRows = [
  ['近戰 ATK',bonuses.meleeAtk,''],['遠程 ATK',bonuses.rangedAtk,''],
  ['魔法 MATK',bonuses.matk,''],['VIT 傷害',bonuses.vitDamage,'%'],
  ['暴擊率',bonuses.crit,'%'],['LUK 暴傷倍率',bonuses.lukCritMultiplier,''],
  ['急速',bonuses.haste,''],['雙重施放',bonuses.doubleCast,'%'],
 ] as const;
 const baseLevel = plan.baseLevel ?? 1;
 const panelInput = ([key,label]:typeof panelFields[number])=><label key={key}>{label}
  <input type="number" min="0" step={isAttributePanelField(key)?1:'any'} inputMode={isAttributePanelField(key)?'numeric':'decimal'} placeholder="選填" disabled={observationMismatch} value={plan.panel[key] ?? ''}
   onChange={event=>{
    const n = numberFrom(event.currentTarget,0,Number.MAX_SAFE_INTEGER,isAttributePanelField(key));
    if(n!==undefined||event.currentTarget.value==='')onChange({...plan,panel:{...plan.panel,[key]:n}});
   }}/>
 </label>;
 return <section className="loadout-attributes" aria-label="素質配點">
  <div className="loadout-fields">
   <label>配點起點<select value={plan.mode} onChange={event=>{
    const mode = event.target.value==='new'?'new':'current';
    onChange({...plan,mode,planned:planStart({...plan,mode})});
   }}><option value="current">從目前角色接著配</option><option value="new">從頭配點</option></select></label>
   {plan.mode==='new'&&<label>Base Lv.<select value={baseLevel} onChange={event=>onChange({...plan,baseLevel:Number(event.target.value)})}>
    {Array.from({length:maxBaseLevel},(_,i)=><option key={i} value={i+1}>Lv. {i+1}</option>)}
   </select></label>}
   <label>{plan.mode==='current'?'遊戲剩餘點數':'Lv. 1 起始點數'}<input type="number" min="0" step="1" inputMode="numeric"
    value={plan.mode==='current'?plan.budget:plan.startingBudget ?? startingAttributePoints} onChange={event=>{
     const budget = event.currentTarget.value===''?(plan.mode==='new'?startingAttributePoints:0):numberFrom(event.currentTarget,0,plan.mode==='new'?maxStartingBudget:Number.MAX_SAFE_INTEGER-750);
     if(budget!==undefined)onChange({...plan,[plan.mode==='current'?'budget':'startingBudget']:budget});
    }}/></label>
   <label>轉生次數<select value={plan.rebirths} onChange={event=>onChange({...plan,rebirths:Number(event.target.value)})}>
    {Array.from({length:rebirthMaximum+1},(_,i)=><option key={i} value={i}>{i} 次</option>)}
   </select></label>
  </div>
  <p className="loadout-effects">{plan.mode==='new' ? `升級累計 ${levelAttributePoints(baseLevel).toLocaleString('zh-TW')} 點，轉生 +${plan.rebirths*pointsPerRebirth} 點。` : '遊戲剩餘點數已包含轉生獎勵。'}</p>
  <div className="loadout-attribute-budget">
   <span>可用點數 <output aria-label="配點剩餘點數" aria-live="polite">{remaining}</output></span>
   <button type="button" onClick={()=>onChange({...plan,planned:planStart(plan)})}>還原試算配點</button>
  </div>
  {remaining<0&&<p role="status">試算已超出預算，請退點或調高預算。</p>}
  <table className="loadout-attribute-table loadout-allocation-table">
   <thead><tr><th scope="col">素質</th><th scope="col">自行配點</th><th scope="col">試算總素質</th><th scope="col">下點花費</th></tr></thead>
   <tbody>{attributes.map(key=>{
    const value=plan.planned[key];
    return <tr key={key}><th scope="row">{key.toUpperCase()}</th>
     <td><AllocationInput plan={plan} attribute={key} onChange={onChange}/></td>
     <td data-label="試算總素質">{totalStats[key]}</td><td data-label="下點花費">{value>=attributeCap(key)?'已滿':nextAttributeCost(value)}</td></tr>;
   })}</tbody>
  </table>
  <section className="loadout-stat-bonuses" aria-label="六圍提供的加成">
   <h3>六圍提供的加成</h3>
   <p className="loadout-effects">包含初始素質。此處只計自行配點的加成。</p>
   <dl className="loadout-stats">{bonusRows.map(([label,value,unit])=><div key={label}>
    <dt>{label}</dt><dd>+{value.toLocaleString('zh-TW',{maximumFractionDigits:4})}{unit}</dd>
   </div>)}</dl>
  </section>
  {observationMismatch&&<p role="status">原始面板屬於另一職業，暫停使用及編輯其面板輸入。<button type="button" onClick={onClearObservation}>清除舊面板並重新填寫</button></p>}
  <details className="loadout-stat-baseline">
   <summary>設定起始配點與其他加成</summary>
   <p className="loadout-effects">其他加成可填尚未自動計算的來源。裝備、卡片與天賦的已知數值會自動加上。</p>
   <table className="loadout-attribute-table">
    <thead><tr><th scope="col">素質</th><th scope="col">目前自行配點</th><th scope="col">其他加成</th></tr></thead>
    <tbody>{attributes.map(key=><tr key={key}><th scope="row">{key.toUpperCase()}</th>
     <td><input aria-label={key.toUpperCase()+' 目前自行配點'} type="number" inputMode="numeric" min="1" max={attributeCap(key)} value={plan.base[key]}
      onChange={event=>{
       const n = numberFrom(event.currentTarget,1,attributeCap(key));
       if(n!==undefined)onChange({...plan,base:{...plan.base,[key]:n},
        planned:plan.mode==='current'?{...plan.planned,[key]:n}:plan.planned});
      }}/></td>
     <td><input aria-label={key.toUpperCase()+' 其他加成'} type="number" inputMode="numeric" min="0" value={plan.other[key]}
      onChange={event=>{
       const n = event.currentTarget.value===''?0:numberFrom(event.currentTarget,0,Number.MAX_SAFE_INTEGER);
       if(n!==undefined)onChange({...plan,other:{...plan.other,[key]:n}});
      }}/></td>
    </tr>)}</tbody>
   </table>
   <p className="loadout-effects">基礎 HP 留空會採職業預設值。寵物有額外傷害加成時可在這裡填入。</p>
   <div className="loadout-fields">{panelFields.filter(([key])=>key==='baseHp'||key==='petDamage').map(panelInput)}</div>
  </details>
  <details className="loadout-stat-baseline">
   <summary>遊戲面板對照紀錄</summary>
   <p className="loadout-effects">這些數字只供對照。換裝或改配點後，角色狀態會依目前配置重算。</p>
   <div className="loadout-fields">{panelFields.filter(([key])=>key!=='baseHp'&&key!=='petDamage').map(panelInput)}</div>
  </details>
 </section>;
}
