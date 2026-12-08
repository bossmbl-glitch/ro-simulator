import {CardTradePrice} from './CardTradePrice';
import {LoadoutCardEffects} from './LoadoutCardEffects';
import {formatPrice} from './format-price';
import type {CardOption} from './card-loadout';
import type {compareLoadoutAcquisition,CostInput} from './loadout-cost';

export function LoadoutCostComparison({comparison,config,cards,cardPrices}:{
 comparison:NonNullable<ReturnType<typeof compareLoadoutAcquisition>>;
 config:CostInput;cards:ReadonlyMap<string,CardOption>;cardPrices:Record<string,number>;
}) {
 const {buy,fuse,savings} = comparison;
 const name = (key:string) => cards.get(key)?.name ?? key;
 const routes = [{label:'直接買成品',plan:buy},{label:'優先用庫存合成',plan:fuse}];
 return <section aria-label="補卡與合成費用比較">
  <h4>補卡與合成費用比較</h4>
  <p>兩種做法使用同一套配裝，先保留要裝上的卡。優先合成時，需購買的材料也計入費用。{fuse.medals > 0 && '兩者的打孔成本相同。'}</p>
  <div className="loadout-plan-summary">{routes.map(({label,plan}) => {
   const complete = !plan.unpricedCards && !plan.unknownFees;
   const total = plan.points+plan.purchasePoints;
   const overBudget = config.maxPoints !== undefined && total > config.maxPoints;
   return <div key={label}>
    <h4>{label}</h4>
    <p><strong>{complete ? formatPrice(total)+' 點' : '總價未確認'}</strong>
     {complete && plan.estimatedCards > 0 && '（含推估）'}</p>
    {plan.steps.length > 0 && <p>已知合成費 {formatPrice(plan.points)} 點，已知補卡費 {formatPrice(plan.purchasePoints)} 點。</p>}
    {plan.unpricedCards > 0 && <p>{plan.unpricedCards} 張卡缺少價格。</p>}
    {plan.unknownFees > 0 && <p>{plan.unknownFees} 次合成費未確認。</p>}
    {config.ownedOnly && plan.missingCount > 0 && <p>需購買 {plan.missingCount} 張，超出「僅用持有卡」範圍。</p>}
    {overBudget && <p>已知費用超出預算。</p>}
    {(plan.missing.length > 0 || plan.steps.length > 0) && <details><summary>查看用料與價格來源</summary>
     {!!plan.missing.length && <ul>{plan.missing.map(({key,count}) => <li key={key}>
      購買 <LoadoutCardEffects card={cards.get(key)} fallback={key}/> ×{count} · <CardTradePrice tradeKey={key} average={cardPrices[key]} estimate={Object.hasOwn(config.estimatedPrices ?? {},key)}/>
     </li>)}</ul>}
     {!!plan.steps.length && <ol>{plan.steps.map(step => <li key={step.output}>
      用 {name(step.source)} ×{step.count*step.quantity} 合成 {name(step.output)} ×{step.quantity}
     </li>)}</ol>}
    </details>}
   </div>;
  })}</div>
  {savings !== null && <p><strong>{savings === 0 ? '兩種做法費用相同'
   : `${savings > 0 ? '優先合成' : '直接買成品'}${buy.estimatedCards || fuse.estimatedCards ? '推估少花' : '少花'} ${formatPrice(Math.abs(savings))} 點`}</strong></p>}
 </section>;
}
