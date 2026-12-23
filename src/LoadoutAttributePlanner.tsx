import {
 attributes,attributeCap,attributeChangeCost,capturePanelMetrics,levelAttributePoints,maxBaseLevel,maxStartingBudget,nextAttributeCost,panelFields,planStart,pointsPerRebirth,
 mountAttributeBonus,rebirthMaximum,remainingAttributePoints,startingAttributePoints,statBonuses,
} from './loadout-attributes';
import type {StatPlan} from './loadout-attributes';

type Props = {plan:StatPlan; totalVit:number; cards:ReadonlyMap<string,number>; gear:ReadonlyMap<string,number>; talents?:ReadonlyMap<string,number>; onChange:(plan:StatPlan)=>void};
const numberFrom = (input:HTMLInputElement,min:number,max:number,whole=true) => {
 const value = input.valueAsNumber;
 return Number.isFinite(value)&&value>=min&&value<=max&&(!whole||Number.isSafeInteger(value)) ? value : undefined;
};

export function LoadoutAttributePlanner({plan,totalVit,cards,gear,talents,onChange}:Props) {
 const remaining = remainingAttributePoints(plan);
 const bonuses = statBonuses(plan.planned);
 const bonusRows = [
  ['近戰 ATK',bonuses.meleeAtk,''],['遠程 ATK',bonuses.rangedAtk,''],
  ['魔法 MATK',bonuses.matk,''],['VIT 傷害',bonuses.vitDamage,'%'],
  ['暴擊率',bonuses.crit,'%'],['LUK 暴傷倍率',bonuses.lukCritMultiplier,''],
  ['急速',bonuses.haste,''],['雙重施放',bonuses.doubleCast,'%'],
 ] as const;
 const baseLevel = plan.baseLevel ?? 1;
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
  <table className="loadout-attribute-table">
   <thead><tr><th scope="col">素質</th><th scope="col">自行配點</th><th scope="col">試算總素質</th><th scope="col">下點花費</th></tr></thead>
   <tbody>{attributes.map(key=>{
    const value = plan.planned[key];
    const cost = nextAttributeCost(value);
    const label = key.toUpperCase();
    const stepButton = (amount:-10|-1|1|10)=>{
     const next = value+amount;
     const withinRange = next>=1 && next<=attributeCap(key);
     const changeCost = withinRange ? attributeChangeCost(value,next) : 0;
     const increasing = amount>0;
     const ten = Math.abs(amount)===10;
     return <button type="button" data-step={ten?'bulk':undefined}
      aria-label={label+' '+(increasing?'加':'減')+(ten?'十點':'一點')}
      title={withinRange ? (increasing?'花費 ':'退回 ')+Math.abs(changeCost)+' 點' : undefined}
      disabled={!withinRange || (increasing && remaining<changeCost)}
      onClick={()=>onChange({...plan,planned:{...plan.planned,[key]:next}})}>
      {increasing?'＋':'−'}{ten?'10':''}
     </button>;
    };
    return <tr key={key}><th scope="row">{label}</th><td><div className="loadout-attribute-step">
     {stepButton(-10)}{stepButton(-1)}
     <b>{value}</b>
     {stepButton(1)}{stepButton(10)}
    </div></td><td>{key==='vit'?totalVit:value+plan.other[key]+(cards.get(key) ?? 0)+(gear.get(key) ?? 0)+(talents?.get(key) ?? 0)+mountAttributeBonus(plan)}</td><td>{value>=attributeCap(key)?'已滿':cost}</td></tr>;
   })}</tbody>
  </table>
  <section className="loadout-stat-bonuses" aria-label="六圍提供的加成">
   <h3>六圍提供的加成</h3>
   <p className="loadout-effects">包含初始素質。此處只計自行配點的加成。</p>
   <dl className="loadout-stats">{bonusRows.map(([label,value,unit])=><div key={label}>
    <dt>{label}</dt><dd>+{value.toLocaleString('zh-TW',{maximumFractionDigits:4})}{unit}</dd>
   </div>)}</dl>
  </section>
  <details className="loadout-stat-baseline">
   <summary>輸入目前配點與面板基準</summary>
   <p className="loadout-effects">其他加成可填尚未自動計算的來源。裝備、卡片與天賦的已知數值會自動加上。</p>
   <p className="loadout-effects">可用遊戲的「詳細能力」校正卡片、天賦、寵物的傷害加成與總 VIT。</p>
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
   <div className="loadout-fields">{panelFields.map(([key,label])=><label key={key}>{label}
    <input type="number" min="0" step={key==='totalVit'?1:'any'} inputMode={key==='totalVit'?'numeric':'decimal'} placeholder="選填" value={plan.panel[key] ?? ''}
     onChange={event=>{
      const n = numberFrom(event.currentTarget,0,Number.MAX_SAFE_INTEGER,key==='totalVit');
      if(n!==undefined||event.currentTarget.value==='')onChange({...plan,panel:{...plan.panel,[key]:n}});
     }}/></label>)}</div>
   <button type="button" onClick={()=>onChange({...plan,reference:capturePanelMetrics(cards),gearReference:capturePanelMetrics(gear),
    talentReference:talents&&capturePanelMetrics(talents),petDamageReference:plan.panel.petDamage ?? 0,
    mountReference:!!plan.mountEnabled})}>記錄目前配裝與插卡為面板基準</button>
   <p className="loadout-effects">填目前遊戲面板數字前，先確認自行配點、配裝與插卡和遊戲一致。記錄目前配裝後再開始調整。標註未套上限的欄位請填各來源原始加總。</p>
  </details>
 </section>;
}
