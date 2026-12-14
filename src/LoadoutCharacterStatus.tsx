import {cooldownSeconds,overflowCritDamage} from './combat-calculators';
import {attackPower} from './damage-formula';
import {attributes,type projectedPanel,type StatPlan} from './loadout-attributes';
import {formatValue} from './card-loadout';
import {loadoutAttack,type LoadoutDamage} from './loadout-damage';

type StatusValue = {label:string;value?:number;unit?:string;hint?:string;precision?:number};
type Props = {
 plan:StatPlan; panel:ReturnType<typeof projectedPanel>; totals:ReadonlyMap<string,number>;
 damage:LoadoutDamage; hasAttackBaseline:boolean; hasCriticalBaseline:boolean;
};
function StatGroup({title,rows}:{title:string;rows:StatusValue[]}) {
 return <section className="loadout-status-group" aria-label={title}>
  <h3>{title}</h3>
  <dl>{rows.map(({label,value,unit='',hint,precision})=><div key={label}>
   <dt>{label}{hint&&<small>{hint}</small>}</dt>
   <dd>{value===undefined?'—':(unit==='×'?unit:'')+
    (precision===undefined?formatValue(value):value.toFixed(precision))+(unit==='×'?'':unit)}</dd>
  </div>)}</dl>
 </section>;
}

export function LoadoutCharacterStatus({plan,panel,totals,damage,hasAttackBaseline,hasCriticalBaseline}:Props) {
 const stat = (key:string)=>totals.get(key) ?? 0;
 const crit = panel.crit ?? (hasCriticalBaseline ? damage.crit+stat('critChance%')+stat('luk')*.3 : undefined);
 const attackRow = (kind:LoadoutDamage['kind'],label:string,recorded?:number):StatusValue=>{
  const value = recorded ?? (damage.kind===kind && hasAttackBaseline ? loadoutAttack(damage,stat) : undefined);
  return {label,value,hint:value===undefined ? undefined : '威力 ×'+formatValue(attackPower(value,damage.tier))};
 };
 return <div className="loadout-character-panel">
  <StatGroup title="攻擊" rows={[
   attackRow('melee','近戰 ATK',panel.meleeAtk),attackRow('ranged','遠程 ATK',panel.rangedAtk),
   attackRow('magic','MATK',panel.matk),
   {label:'傷害加成',value:panel.damageBonus ?? damage.damage+stat('damageMult%'),unit:'%'},
   {label:'對頭目與菁英怪',value:panel.bossElite ?? (damage.bossElite ?? 0)+stat('bossEliteMult%'),unit:'%'},
   {label:'對頭目與不死系',value:panel.bossUndead ?? (damage.bossUndead ?? 0)+stat('bossUndeadMult%'),unit:'%'},
   {label:'暴擊率',value:crit,unit:'%',precision:1},
   {label:'暴擊傷害',value:panel.critMult,unit:'×',precision:2},
   {label:'暴擊溢出增傷',value:crit===undefined ? undefined : overflowCritDamage(crit),unit:'%'},
   {label:'雙重施放',value:panel.doubleCast,unit:'%'},
   {label:'持續傷害',value:panel.dot,unit:'%'},
  ]}/>
  <StatGroup title="防禦" rows={[
   {label:'最大 HP',value:panel.hp},
   {label:'減傷',value:panel.reduction,unit:'%',precision:1},
   {label:'DEF',value:panel.def,hint:panel.def===undefined?undefined:'DEF 減傷 '+formatValue(panel.def/(panel.def+80)*100)+'%'},
   {label:'護甲',value:panel.armor},
   {label:'閃避',value:panel.flee,unit:'%',precision:1},
   {label:'回復',value:panel.recovery,unit:' HP/s'},
   {label:'藥水效果',value:panel.potion,unit:'%'},
   {label:'復活',value:panel.revives ?? totals.get('revives'),unit:' 次'},
  ]}/>
  <StatGroup title="機動與範圍" rows={[
   {label:'急速',value:panel.haste,precision:1,
    hint:panel.haste===undefined?undefined:'冷卻縮短 '+((1-cooldownSeconds(1,panel.haste))*100).toFixed(1)+'%'},
   {label:'詠唱速度',value:panel.castHaste},
   {label:'範圍',value:panel.range,unit:'%',precision:1},
  ]}/>
  <StatGroup title="收益" rows={[
   {label:'EXP',value:panel.exp ?? totals.get('expMult%'),unit:'%'},
   {label:'Zeny',value:panel.zeny ?? totals.get('zenyMult%'),unit:'%'},
  ]}/>
  <StatGroup title="六圍" rows={attributes.map(key=>({
   label:key.toUpperCase(),value:plan.planned[key]+plan.other[key]+stat(key),
   hint:'自行配點 '+plan.planned[key]+' · 其他 '+formatValue(plan.other[key])+' · 卡片 '+formatValue(stat(key)),
  }))}/>
 </div>;
}
