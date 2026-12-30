import type {Equipment,Stage} from './types.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {latestHellGearDisplay} from './latest-hell-gear-display.ts';
import type {Coefficients} from './difficulty-rule-comparison.ts';
import {currentGearVersions} from './current-equipment-versions.ts';
import {equipmentEnhancedPreviews,type GearTierOption} from './tier.ts';
import {gearSetPieceEligible,gearVersionKey} from './equipment-difficulty.ts';
import {equipmentCardGs,equipmentGsRules,scoreEquipment,type GsClass} from './equipment-gs.ts';
import {difficultyAffixOptions,equipmentAffixChoices,equipmentBaseStats,fixedEquipmentEffects,gearAffixMultiplier,equipmentHpStat,gearRecord,isOneHandedGear,scaleEquipmentEffect,type OneHandGrip} from './equipment-stats.ts';
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import gearSets from './data/hans-gear-sets.json' with {type:'json'};
import {refineMultiplier,starMultiplier} from './equipment-upgrade.ts';

export type GearPanelGs = {base?:number;final?:number;panelCardGs?:number;cardGs?:number;grip?:OneHandGrip};
export type GearPanelGsField = 'base'|'final'|'panelCardGs';
export const gearPanelStatFields = [
 ['atk','ATK'],['matk','MATK'],['def','DEF'],['str','STR'],['agi','AGI'],['int','INT'],['dex','DEX'],['luk','LUK'],
] as const;
type GearPanelStat = typeof gearPanelStatFields[number][0];
export type LoadoutGear = {itemId:number;version:string;quality:number;refine:number;stars:number;affixes:string[];disabledAffixSources?:OptionalGearAffixSource[];actualGs?:GearPanelGs;skillDamage?:{id:string;bonus?:number};panelVit?:number;panelStats?:Partial<Record<GearPanelStat,number>>};

export const GEAR_AFFIX_SOURCES = [
 ['total','面板合計'],['ordinary','一般詞綴'],['difficulty','額外難度詞綴'],['seal','刻印'],
] as const;
export type GearAffixSource = (typeof GEAR_AFFIX_SOURCES)[number][0];
export const OPTIONAL_GEAR_AFFIX_SOURCES = ['seal','difficulty'] as const;
export type OptionalGearAffixSource = (typeof OPTIONAL_GEAR_AFFIX_SOURCES)[number];
export const isOptionalGearAffixSource = (source:unknown):source is OptionalGearAffixSource => source==='seal'||source==='difficulty';

export function readGearAffix(entry:string):{source:GearAffixSource;line:string}{
 const tagged=GEAR_AFFIX_SOURCES.find(([source])=>source!=='total'&&entry.startsWith(source+'|'));
 return tagged ? {source:tagged[0],line:entry.slice(tagged[0].length+1).trim()} : {source:'total',line:entry.trim()};
}

export const canRefineEquipment = (item:Equipment) =>
 !gearRecord(item)?.starter && ['weapon','shield','armor','head_top','garment','shoes'].includes(item.slot);

// Reported Jerry item instances are selectable only in simulation. They are not
// official HANS drop sources and must not enter the public acquisition catalog.
const JERRY_OBSERVED_GEAR:Readonly<Record<number,GearTierOption>>={
 5170:{tier:10,raid:true,difficulty:5},2718:{tier:10,raid:false},
};
export function observedGearVersion(item:Equipment,version:GearTierOption){
 const observed=JERRY_OBSERVED_GEAR[item.id];
 return !!observed&&gearVersionKey(observed)===gearVersionKey(version);
}
export function loadoutGearVersions(item:Equipment,stages:Map<string,Stage>,latestMechanics?:ReleaseBundle){
 const verifiedHell=latestMechanics?latestHellGearDisplay(item,latestMechanics):null;
 const options = [...currentGearVersions(item,stages,latestMechanics).filter(x=>!x.hell5||!!latestMechanics&&(!x.hell5Exclusive||!!verifiedHell)),...equipmentEnhancedPreviews(item)];
 const observed=JERRY_OBSERVED_GEAR[item.id];
 if(observed&&!options.some(option=>gearVersionKey(option)===gearVersionKey(observed)))options.push(observed);
 return options;
}

export function loadoutAffixOptions(item:Equipment,version:GearTierOption|undefined,grip:OneHandGrip,affixMultiplier=gearAffixMultiplier(item,grip),coefficients?:Coefficients){
 const ordinary=equipmentAffixChoices(item,version,grip,affixMultiplier,coefficients?.multiplier);
 const attack=ordinary.find(group=>group.label==='攻擊類')?.choices ?? [];
 const primary=ordinary.find(group=>group.label==='能力值')?.choices ?? [];
 const difficulty=difficultyAffixOptions(item,version,grip,affixMultiplier,coefficients);
 // Use the displayed tier for seal values. Each affix keeps its own unit.
 const sealValue=version ? String(version.tier*affixMultiplier) : '';
 return {
  ordinary,
  difficulty:version?.enhanced ? ordinary.map(({label,choices})=>({label,choices:choices.map(choice=>({...choice,value:''}))})) :
   ['主屬性','攻擊','防禦'].map(label=>({label,choices:difficulty.filter(option=>option.group===label).map(option=>({
    key:option.key,name:option.name,value:option.displayValue?.replace(/^\+|%$/g,'') ?? '',
    unit:option.displayValue?.endsWith('%') || ['crit','critDmg','area','pierce','spd','flee'].includes(option.key) ? '%' : '',
   }))})).filter(group=>group.choices.length),
  seal:[
   {label:'主屬性',choices:primary.map(choice=>({...choice,value:sealValue}))},
   {label:'攻擊',choices:attack.map(choice=>({...choice,value:sealValue}))},
  ].filter(group=>group.choices.length),
 };
}

export function resolveLoadoutAffix(entry:string,options:ReturnType<typeof loadoutAffixOptions>){
 const {source,line}=readGearAffix(entry);
 if (!line.startsWith('@') || source==='total') return {name:line,text:line};
 const found=options[source].flatMap(group=>group.choices).find(choice=>choice.key===line.slice(1));
 return {name:found?.name ?? line.slice(1),text:found?.value ? found.name+' +'+found.value+found.unit : undefined};
}

export function evaluateLoadoutGear(item:Equipment,gear:LoadoutGear,stages:Map<string,Stage>,job:GsClass,grip:OneHandGrip,coefficients?:Coefficients,latestMechanics?:ReleaseBundle) {
 const version=loadoutGearVersions(item,stages,latestMechanics).find(option=>gearVersionKey(option)===gear.version);
 if(version?.hell5){
  const reference=latestMechanics?latestHellGearDisplay(item,latestMechanics):null;
  const observed=new Map<string,string>();
  for(const [key,label] of gearPanelStatFields){const value=gear.panelStats?.[key];if(value!==undefined)observed.set(key,label+' +'+value);}
  if(gear.panelVit!==undefined)observed.set('vit','VIT +'+gear.panelVit);
  const fixed=reference&&gear.refine===0&&gear.stars===0?[...reference.base,...reference.fixed]:[];
  const manual=gear.affixes.flatMap(entry=>{const {source,line}=readGearAffix(entry);if(line.startsWith('@')||!line||isOptionalGearAffixSource(source)&&gear.disabledAffixSources?.includes(source))return [];return totalGearMetrics([[line]]).size?[line]:[];});
  const known=[...fixed,...manual];
  return {version,multiplier:1,baseGs:undefined,gearGs:undefined,scoreRule:undefined,scoreGrip:undefined,partial:true,effects:[...known.filter(effect=>![...totalGearMetrics([[effect]]).keys()].some(key=>observed.has(key))),...observed.values()]};
 }
 const starter=!!gearRecord(item)?.starter;
 const multiplier=refineMultiplier(canRefineEquipment(item) ? gear.refine : 0)*starMultiplier(starter ? 0 : gear.stars);
 const affixOptions=loadoutAffixOptions(item,version,grip,undefined,coefficients);
 const activeAffixes=gear.affixes.filter(entry=>{
  const {source}=readGearAffix(entry);
  return !isOptionalGearAffixSource(source)||!gear.disabledAffixSources?.includes(source);
 });
 const resolved=activeAffixes.map(entry=>resolveLoadoutAffix(entry,affixOptions));
 const affixes=resolved.flatMap(({text})=>text?[text]:[]);
 const legacyOptions=loadoutAffixOptions(item,version,grip,1,coefficients);
 const legacyAffixes=activeAffixes.flatMap(entry=>{
  const {text}=resolveLoadoutAffix(entry,legacyOptions);
  return text?[text]:[];
 });
 const base=version ? equipmentGsRules(item,version,gear.quality,undefined,grip,{multiplier:1,affixes,legacyAffixes},coefficients?.multiplier) : null;
 const refined=version ? equipmentGsRules(item,version,gear.quality,undefined,grip,{multiplier,affixes,legacyAffixes},coefficients?.multiplier) : null;
 const baseRule=base?.rules[job];
 const scoreRule=refined?.rules[job];
 const effects = [...(version ? equipmentBaseStats(item,version,gear.quality,multiplier,coefficients?.multiplier,true) : []),
  ...[...fixedEquipmentEffects(item,version,coefficients?.multiplier),...affixes].map(effect=>scaleEquipmentEffect(effect,multiplier))];
 const observed = new Map<string,string>();
 for (const [key,label] of gearPanelStatFields) {
  const value = gear.panelStats?.[key];
  if (value!==undefined) observed.set(key,label+' +'+value);
 }
 if (gear.panelVit!==undefined) observed.set('vit','VIT +'+gear.panelVit);
 return {
  version,multiplier,baseGs:baseRule&&scoreEquipment(baseRule,0),gearGs:scoreRule&&scoreEquipment(scoreRule,0),scoreRule,
  scoreGrip:isOneHandedGear(item) ? grip : undefined,
  partial:(refined?.partial ?? false)||resolved.some(({text})=>!text),
  effects:!observed.size ? effects : [
   ...effects.filter(effect=>![...totalGearMetrics([[effect]]).keys()].some(key=>observed.has(key))),...observed.values(),
  ],
 };
}

const gearMetricKeys = new Map<string,string>(Object.entries(statLabels).flatMap(([key,{label,aliases}])=>
 [label,...aliases].map(name=>[name.toLowerCase(),key])));
for (const key of ['atk','matk','def']) gearMetricKeys.set(key,key);
gearMetricKeys.set('雙重施放','doubleChance');
gearMetricKeys.set('傷害加成','damageMult');
gearMetricKeys.set('經驗值','expMult');

export function totalGearMetrics(effects:readonly (readonly string[])[]):Map<string,number> {
 const totals = new Map<string,number>();
 let pickup = 1;
 for (const line of effects.flat()) {
  const entry = /^(.+?) ([+-]\d+(?:\.\d+)?)(%| HP\/s)?$/.exec(line.trim());
  if (!entry) continue;
  const base = equipmentHpStat(entry[1],entry[3])??gearMetricKeys.get(entry[1].toLowerCase());
  if (base===undefined) continue;
  const unit = base==='regen' ? ' HP/s' : entry[3] ?? '';
  const key = base+unit;
  if(key==='pickupRadius%') pickup *= 1+Number(entry[2])/100;
  totals.set(key,(totals.get(key) ?? 0)+Number(entry[2]));
 }
 if(pickup!==1) totals.set('pickupRadiusFactor',pickup-1);
 return totals;
}

export function activeLoadoutGearSets(equipped:readonly {itemId:number;version:GearTierOption}[]) {
 return gearSets.sets.flatMap(set=>{
  const eligible = new Set(equipped.filter(({itemId,version})=>gearSetPieceEligible(set,itemId,version)).map(({itemId})=>itemId));
  const pieces = set.pieces.filter(group=>group.some(({id})=>eligible.has(id))).length;
  const effects = set.bonuses.filter(bonus=>bonus.pieces<=pieces).flatMap(bonus=>bonus.effects);
  return effects.length ? [{id:set.id,name:set.name,pieces,effects}] : [];
 });
}

export function matchingGearPanelGs(result:ReturnType<typeof evaluateLoadoutGear>|null,actual:GearPanelGs|undefined) {
 return result?.scoreGrip && actual?.grip && result.scoreGrip!==actual.grip ? undefined : actual;
}
export function loadoutGearScores(result:ReturnType<typeof evaluateLoadoutGear>|null,recorded:GearPanelGs|undefined,cardGs:number){
 const actual=matchingGearPanelGs(result,recorded);
 const scoreFor=(score:number)=>result?.scoreRule ? equipmentCardGs(result.scoreRule,score) : score;
 const projectedCards=scoreFor(cardGs);
 const originalCards=scoreFor(actual?.cardGs ?? cardGs);
 const cardDelta=projectedCards-originalCards;
 const cards=actual?.panelCardGs===undefined ? projectedCards : Math.max(0,actual.panelCardGs+cardDelta);
 const base=actual?.base ?? result?.baseGs;
 const estimatedUpgrade=result?.gearGs===undefined || result.baseGs===undefined ? undefined : result.gearGs-result.baseGs;
 const estimatedGear=base===undefined||estimatedUpgrade===undefined ? undefined : base+estimatedUpgrade;
 const gear=actual?.final===undefined ? estimatedGear : actual.final-(actual.panelCardGs ?? originalCards);
 const final=actual?.final===undefined ? gear===undefined ? undefined : gear+cards : Math.max(0,actual.final+cardDelta);
 const upgrade=actual?.final!==undefined && base!==undefined && gear!==undefined
  ? gear>=base ? gear-base : undefined
  : estimatedUpgrade;
 return {base,cards,upgrade,final,gear};
}

export function updateGearPanelGs(recorded:GearPanelGs|undefined,field:GearPanelGsField,value:number|undefined,cardGs:number,result:ReturnType<typeof evaluateLoadoutGear>|null=null):GearPanelGs{
 const actual=matchingGearPanelGs(result,recorded);
 const scores=loadoutGearScores(result,actual,cardGs);
 return {base:actual?.base,final:actual?.final===undefined?undefined:scores.final,panelCardGs:actual?.panelCardGs===undefined?undefined:scores.cards,
  cardGs,grip:result?.scoreGrip ?? actual?.grip,[field]:value};
}
