import {castSeconds,cooldownSeconds,overflowCritDamage} from './combat-calculators';
import {attackPower,type JobTier} from './damage-formula';
import {attributes,mountAttributeBonus,statBonuses,type projectedPanel,type StatPlan} from './loadout-attributes';
import {formatValue,metricLabel,metricUnit} from './card-loadout';
import {vitDamageMultiplier} from './loadout-damage';
import {computeOverflowDamage,OVERFLOW_RULES} from './overflow-damage';
import {skillDamageAffixNames} from './skill-affix';

import type {loadoutTalentEffects} from './loadout-talents';
type Segment = {label:string;text:string};
type StatusValue = {label:string;value?:number;unit?:string;hint?:string;precision?:number;sources?:Segment[]};
type Props = {
 plan:StatPlan; panel:ReturnType<typeof projectedPanel>; cards:ReadonlyMap<string,number>; gear:ReadonlyMap<string,number>; talents:ReturnType<typeof loadoutTalentEffects>; tier:JobTier; jobFactor:number;
 gearSkillDamage:{id:string;source:string;bonus:number}[];
 gearVitSources:{name:string;vit:number}[];
};
function StatGroup({title,rows}:{title:string;rows:StatusValue[]}) {
 return <section className="loadout-status-group" aria-label={title}>
  <h3>{title}</h3>
  <ul className="loadout-status-list">{rows.map(({label,value,unit='',hint,precision,sources})=>{
   const content = <>
    <span><span>{label}</span>{hint&&<small className="loadout-status-hint">{hint}</small>}</span>
    <strong>{value===undefined?'—':(unit==='×'?unit:'')+
     (precision===undefined?formatValue(value):value.toFixed(precision))+(unit==='×'?'':unit)}</strong>
   </>;
   return <li key={label}>
    {sources?.length ? <details>
     <summary className="loadout-status-value">{content}</summary>
     <dl className="loadout-status-breakdown" aria-label={label+'數值來源'}>
      {sources.map((source,index)=><div key={source.label+':'+index}><dt>{source.label}</dt><dd>{source.text}</dd></div>)}
     </dl>
    </details> : <div className="loadout-status-value">{content}</div>}
   </li>;
  })}</ul>
 </section>;
}

export function LoadoutCharacterStatus({plan,panel,cards,gear,talents,tier,jobFactor,gearSkillDamage,gearVitSources}:Props) {
 const breakdown = (keys:string[],allocation?:string):Segment[]=>{
  const sourceRows:Segment[] = ([['裝備',gear],['卡片',cards]] as const).flatMap(([label,metrics])=>{
   const values=keys.filter(key=>metrics.get(key)).map(key=>
    metricLabel(key)+' '+formatValue(metrics.get(key)!)+metricUnit(key));
   return values.length?[{label,text:values.join(' · ')}]:[];
  });
  const nodes=talents.applied.filter(effect=>keys.includes(effect.key));
  if(nodes.length)sourceRows.push({label:'天賦',text:nodes.map(node=>node.name+' '+formatValue(node.value)+metricUnit(node.key)).join(' · ')});
  if(allocation)sourceRows.unshift({label:'素質',text:allocation});
  return sourceRows;
 };
 const own=statBonuses(plan.planned);
 const pierceCap = OVERFLOW_RULES.pierceCap*100;
 const {pierceOverflowPct,pierceMult,doubleOverflowPct,doubleMult} = computeOverflowDamage({
  pierceChancePct:panel.rawPierce,canPierce:true,doubleChancePct:panel.doubleCast,canDouble:true,
  castHastePts:0,dex:0,castKind:'none',pvp:false,
 });
 const vitMultiplier = vitDamageMultiplier(panel.vit);
 const damageFactor = 1+panel.damageBonus/100;
 const pickupFromCards = 130*(cards.get('pickupRadiusFactor') ?? 0);
 const pickupFromGear = (130+pickupFromCards)*(gear.get('pickupRadiusFactor') ?? 0);
 const pickupBaselineChange = panel.pickupRadius-Math.round(130+pickupFromCards+pickupFromGear);
 const damageBreakdown = [
  {label:'裝備',value:panel.damageSources.gear},{label:'卡片',value:panel.damageSources.cards},
  {label:'天賦',value:panel.damageSources.talents},{label:'寵物',value:panel.damageSources.pet},
  {label:'面板基準差額',value:panel.otherDamage},
 ].filter(({value})=>Math.abs(value)>=.005).map(({label,value})=>({label,text:(value>0?'+':'')+formatValue(value)+'%'}));
 const skillRows = new Map<string,{label:string;value:number;unit:string;sources:Segment[]}>();
 const addSkillDamage = (id:string,source:string,bonus:number)=>{
  if (!bonus) return;
  const row = skillRows.get(id) ?? {label:skillDamageAffixNames[id] ?? id,value:0,unit:'%',sources:[]};
  row.value += bonus;
  row.sources.push({label:source,text:'+'+formatValue(bonus)+'%'});
  skillRows.set(id,row);
 };
 for (const {id,source,bonus} of gearSkillDamage) addSkillDamage(id,source,bonus);
 for (const effect of talents.applied)
  if (effect.key.startsWith('skillDamage:')) addSkillDamage(effect.key.slice('skillDamage:'.length),'天賦 · '+effect.name,effect.value);
 const recorded = (field:keyof StatPlan['panel'],unit=''):Segment[]=>{
  const value = plan.panel[field];
  return value===undefined ? [] : [{label:'遊戲面板基準',text:formatValue(value)+unit}];
 };
 const attackRow = (label:string,field:'meleeAtk'|'rangedAtk'|'matk',powerField:'meleePower'|'rangedPower'|'magicPower',keys:string[],allocation:number):StatusValue=>{
  const value = panel[field];
  const baseline = plan.panel[field];
  const referencePower = plan.panel[powerField];
  const power = attackPower(value,tier)*100;
  const displayPower = referencePower===undefined||baseline===undefined ? power : referencePower*power/(attackPower(baseline,tier)*100);
  return {label,value,sources:[...recorded(field),...breakdown(keys,'+'+formatValue(allocation))],
   hint:'威力 '+displayPower.toLocaleString('zh-TW',{maximumFractionDigits:displayPower>=10000?0:1})+'%'};
 };
 const vitHpSource = {label:'VIT '+formatValue(panel.vit),text:'＋'+formatValue(panel.vitHpBonus)+'%'};
 return <div className="loadout-character-panel">
  <StatGroup title="攻擊" rows={[
   {label:'實際傷害倍率',value:damageFactor*jobFactor,unit:'×',precision:2,sources:[
    {label:'傷害加成換算',text:'×'+damageFactor.toFixed(3)},{label:'職業係數',text:'×'+formatValue(jobFactor)},
   ]},
   attackRow('近戰 ATK','meleeAtk','meleePower',['atk','str'],own.meleeAtk),
   attackRow('遠程 ATK','rangedAtk','rangedPower',['atk','str','dex'],own.rangedAtk),
   attackRow('魔法 MATK','matk','magicPower',['matk','int'],own.matk),
   {label:'傷害加成',value:panel.damageBonus,unit:'%',sources:[
    ...damageBreakdown,{label:'VIT '+formatValue(panel.vit)+' 增傷乘區',text:'×'+vitMultiplier.toFixed(3)},
   ]},
   {label:'VIT 增傷',value:vitMultiplier,unit:'×',precision:3,sources:[
    {label:'總 VIT',text:formatValue(panel.vit)},
    {label:'傷害乘區',text:'每點 VIT ＋0.2%，乘入傷害加成。'},
   ]},
   {label:'對頭目與菁英怪',value:panel.bossElite,unit:'%',sources:breakdown(['bossEliteMult%'])},
   {label:'對頭目與不死系',value:panel.bossUndead,unit:'%',sources:breakdown(['bossUndeadMult%'])},
   {label:'暴擊率',value:panel.crit,unit:'%',precision:2,sources:[
    ...recorded('crit','%'),{label:'職業基礎',text:'+3%'},...breakdown(['critChance%','luk'],formatValue(own.crit)+'%'),
   ]},
   {label:'暴擊傷害',value:panel.critMult,unit:'×',precision:4,sources:[...recorded('critMult',' 倍'),...breakdown(['critMult%','critChance%','luk'])]},
   {label:'暴擊溢出增傷',value:overflowCritDamage(panel.crit),unit:'%'},
   {label:'穿透率',value:Math.min(panel.rawPierce,pierceCap),unit:'%',sources:[
    ...breakdown(['pierceChance%']),{label:'穿透率總值',text:formatValue(panel.rawPierce)+'%'},
    {label:'穿透率上限',text:formatValue(pierceCap)+'%'},
   ]},
   {label:'穿透溢出增傷',value:pierceMult,unit:' 倍率',precision:2,
    hint:pierceOverflowPct>0?'溢出 ＋'+formatValue(pierceOverflowPct)+'%':undefined,sources:[
     {label:'適用技能',text:'具有穿透強化且非必定全穿透的投射物。'},
     {label:'每下倍率',text:'未暴擊 ×'+(1+pierceMult).toFixed(2)+'，暴擊時加進暴擊倍率。'},
    ]},
   {label:'雙重施放',value:Math.min(panel.doubleCast,100),unit:'%',sources:[
    ...recorded('doubleCast','%'),...breakdown(['doubleChance%','dex','luk'],formatValue(own.doubleCast)+'%'),
    {label:'含溢出的總值',text:formatValue(panel.doubleCast)+'%'},
   ]},
   {label:'雙重施放溢出增傷',value:doubleMult,unit:' 倍率',precision:2,
    hint:doubleOverflowPct>0?'溢出 ＋'+formatValue(doubleOverflowPct)+'%':undefined,
    sources:[{label:'適用技能',text:'可雙重施放的技能。未暴擊 ×'+(1+doubleMult).toFixed(2)+'，暴擊時加進暴擊倍率。'}]},
   {label:'投射物速度',value:panel.projectileSpeed,unit:'%',sources:breakdown(['projSpeedMult%'])},
   {label:'持續傷害',value:panel.dot,unit:'%',sources:[...recorded('dot','%'),...breakdown(['dotDmg%'])]},
   {label:'命中時暈眩',value:panel.stun,unit:'%',sources:[...recorded('stun','%'),...breakdown(['stunChance%'])]},
  ]}/>
  <StatGroup title="防禦" rows={[
   {label:'最大 HP',value:panel.hp,sources:[
    ...(panel.baseHp===undefined ? [] : [{label:panel.baseHpSource==='input'?'手填基礎 HP':'職業基礎',text:formatValue(panel.baseHp)}]),
    ...(plan.panel.hp===undefined ? [] : [{label:'已記錄的最大 HP',text:formatValue(plan.panel.hp)}]),
    ...breakdown(['maxHp','maxHpPct%']),vitHpSource,
   ]},
   {label:'最大 HP 加成',value:panel.hpBonus,unit:'%',sources:[...breakdown(['maxHpPct%']),vitHpSource]},
   {label:'固定 HP 加成',value:panel.flatHp,sources:breakdown(['maxHp'])},
   {label:'減傷',value:panel.reduction,unit:'%',precision:1,sources:breakdown(['damageReduction%','vit'])},
   {label:'DEF',value:panel.def,sources:[...recorded('def'),...breakdown(['def'])],hint:panel.def===undefined?undefined:'DEF 減傷 '+formatValue(panel.def/(panel.def+80)*100)+'%'},
   {label:'護甲',value:panel.armor,sources:[...recorded('armor'),...breakdown(['armor'])]},
   {label:'閃避',value:panel.flee,unit:'%',precision:1,sources:[
    ...breakdown(['flee%','agi','luk']),{label:'套用上限前',text:formatValue(panel.rawFlee)+'%'},
   ]},
   {label:'回復',value:panel.recovery,unit:' HP/s',sources:[...recorded('recovery',' HP/s'),...breakdown(['regen HP/s','vit'])]},
   {label:'吸血',value:panel.lifesteal,unit:'%',sources:breakdown(['lifesteal%'])},
   {label:'藥水效果',value:panel.potion,unit:'%',sources:[...recorded('potion','%'),...breakdown(['potionMult%','vit'])]},
   {label:'復活',value:panel.revives,unit:' 次',sources:breakdown(['revives'])},
  ]}/>
  <div className="loadout-status-utilities">
   <StatGroup title="機動與範圍" rows={[
    {label:'移動速度',value:panel.moveSpeed,unit:'%',precision:1,sources:[
     ...recorded('rawMoveSpeed','%（套用軟上限前）'),...breakdown(['speedMult%']),{label:'套用軟上限前',text:formatValue(panel.rawMoveSpeed)+'%'},
    ]},
    {label:'急速',value:panel.haste,precision:1,sources:[...recorded('haste'),...breakdown(['haste','agi'],formatValue(own.haste))],
     hint:panel.haste===undefined?undefined:'冷卻縮短 '+((1-cooldownSeconds(1,panel.haste))*100).toFixed(1)+'%'},
    {label:'詠唱速度',value:panel.castHaste,
     hint:'詠唱縮短 '+((1-castSeconds(1,0,panel.castHaste,false))*100).toFixed(1)+'%',
     sources:[...recorded('castHaste'),...breakdown(['castHaste'])]},
    {label:'範圍',value:panel.range,unit:'%',precision:1,sources:[
     ...breakdown(['areaMult%']),{label:'套用軟上限前',text:formatValue(panel.rawRange)+'%'},
    ]},
    {label:'拾取範圍',value:panel.pickupRadius,sources:[
     {label:'職業基礎',text:'130'},
     ...(pickupFromCards ? [{label:'卡片',text:'+'+formatValue(pickupFromCards)}] : []),
     ...(pickupFromGear ? [{label:'裝備',text:'+'+formatValue(pickupFromGear)}] : []),
     ...(pickupBaselineChange ? [{label:'遊戲面板基準差額',text:formatValue(pickupBaselineChange)}] : []),
    ]},
   ]}/>
   <StatGroup title="收益" rows={[
    {label:'EXP',value:panel.exp,unit:'%',sources:breakdown(['expMult%'])},
    {label:'Zeny',value:panel.zeny,unit:'%',sources:breakdown(['zenyMult%'])},
    {label:'尋寶率（掉落品質）',value:panel.discovery,unit:'%',sources:breakdown(['discovery%'])},
   ]}/>
  </div>
  <StatGroup title="六圍" rows={attributes.map(key=>{
   const card = cards.get(key) ?? 0;
   const equipment = gear.get(key) ?? 0;
   const mount = mountAttributeBonus(plan);
   const modeled = plan.planned[key]+plan.other[key]+card+equipment+(talents.totals.get(key) ?? 0)+mount;
   const value = panel.stats[key];
   return {
    label:key.toUpperCase(),value,
    sources:[
     {label:'職業基礎',text:'＋1'},
     ...(plan.planned[key]>1 ? [{label:'素質點（自己分配）',text:'＋'+(plan.planned[key]-1)}] : []),
     ...breakdown([key]),
     ...(key==='vit' ? gearVitSources.map(item=>({label:item.name,text:'＋'+formatValue(item.vit)})) : []),
     ...(mount ? [{label:'坐騎',text:'＋'+mount}] : []),
     ...(plan.other[key] ? [{label:'其他加成',text:'＋'+formatValue(plan.other[key])}] : []),
     ...(value!==modeled ? [{label:'面板基準調整',text:formatValue(value-modeled)}] : []),
    ],
    hint:key==='vit'?'傷害 ×'+vitMultiplier.toFixed(3):undefined,
   };
  })}/>
  {!!skillRows.size&&<StatGroup title="技能傷害（天賦、裝備詞綴）" rows={[...skillRows.values()].sort((a,b)=>b.value-a.value)}/>}
  {!!talents.conditional.length&&<section className="loadout-status-group loadout-conditional-effects">
   <h3>天賦技能與條件效果</h3>
   <details className="loadout-stat-sources">
    <summary>查看 {talents.conditional.length} 項效果</summary>
    <ul>{talents.conditional.map(node=><li key={node.id}><b>{node.name}</b> {node.summary}</li>)}</ul>
   </details>
  </section>}
 </div>;
}
