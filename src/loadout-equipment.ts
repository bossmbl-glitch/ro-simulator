import type {Equipment,Stage} from './types.ts';
import {isObservedT11Namespace,isLinkedT11VersionKey,ownerObservedT11Options,type OwnerObservedT11} from './owner-observed-t11.ts';
import {OWNER_OBSERVED_T11} from './owner-observed-t11-overlay.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {latestHellGearDisplay} from './latest-hell-gear-display.ts';
import type {Coefficients} from './difficulty-rule-comparison.ts';
import {currentGearVersions,archivedSpecialGearTerms} from './current-equipment-versions.ts';
import {linkedRoleGearRule,linkedRoleDifficultyChoices} from './role-gear-rules.ts';
import {equipmentEnhancedPreviews,type GearTierOption} from './tier.ts';
import {gearSetPieceEligible,gearVersionKey} from './equipment-difficulty.ts';
import {equipmentCardGs,equipmentGsRules,scoreEquipment,type GsClass} from './equipment-gs.ts';
import {difficultyAffixOptions,equipmentAffixChoices,equipmentBaseStats,fixedEquipmentEffects,gearAffixMultiplier,equipmentHpStat,gearRecord,isOneHandedGear,scaleEquipmentEffect,type OneHandGrip} from './equipment-stats.ts';
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import gearSets from './data/hans-gear-sets.json' with {type:'json'};
import {latestHellSetStaticBonus} from './latest-gear-set-static.ts';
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
 if(version.observedT11)return true;
 const observed=JERRY_OBSERVED_GEAR[item.id];
 return !!observed&&gearVersionKey(observed)===gearVersionKey(version);
}
export function loadoutGearVersions(item:Equipment,stages:Map<string,Stage>,latestMechanics?:ReleaseBundle,ownerT11:readonly OwnerObservedT11[]=OWNER_OBSERVED_T11){
 const verifiedHell=latestMechanics?latestHellGearDisplay(item,latestMechanics):null;
 const options = [...currentGearVersions(item,stages,latestMechanics).filter(x=>!x.hell5||!!latestMechanics&&(!x.hell5Exclusive||!!verifiedHell)),...equipmentEnhancedPreviews(item)];
 const observed=JERRY_OBSERVED_GEAR[item.id];
 if(observed&&!options.some(option=>gearVersionKey(option)===gearVersionKey(observed)))options.push(observed);
 // Latest private data must be loaded; observed-only rows never enter the catalog acquisition pool.
 if(latestMechanics){
  options.push(...ownerObservedT11Options(item.id,ownerT11));
  // Role simulation only; T11 choices do not declare that this item drops from every source.
  if(gearRecord(item)&&!gearRecord(item)?.starter&&archivedSpecialGearTerms(latestMechanics).length===3){
   options.push({tier:11,raid:false,t11:'gacha'},{tier:11,raid:false,t11:'mythic'},{tier:11,raid:false,t11:'raid'});
  }
 }
 return options;
}

export function loadoutAffixOptions(item:Equipment,version:GearTierOption|undefined,grip:OneHandGrip,affixMultiplier=gearAffixMultiplier(item,grip),coefficients?:Coefficients,latestMechanics?:ReleaseBundle){
 if(version?.observedT11||version?.t11)return {ordinary:[],difficulty:[],seal:[]};
 const ordinary=equipmentAffixChoices(item,version,grip,affixMultiplier,coefficients?.multiplier);
 const attack=ordinary.find(group=>group.label==='攻擊類')?.choices ?? [];
 const primary=ordinary.find(group=>group.label==='能力值')?.choices ?? [];
 const linked=linkedRoleGearRule(version,latestMechanics);
 const difficulty=difficultyAffixOptions(item,version,grip,affixMultiplier,coefficients);
 const linkedDifficulty=linked&&version?linkedRoleDifficultyChoices(item,version,latestMechanics,grip):null;
 // Use the displayed tier for seal values. Each affix keeps its own unit.
 const sealValue=version ? String(version.tier*affixMultiplier) : '';
 return {
  ordinary:version?.hell5?[]:ordinary,
  difficulty:linkedDifficulty??(version?.enhanced ? ordinary.map(({label,choices})=>({label,choices:choices.map(choice=>({...choice,value:''}))})) :
   ['主屬性','攻擊','防禦'].map(label=>({label,choices:difficulty.filter(option=>option.group===label).map(option=>({
    key:option.key,name:option.name,value:option.displayValue?.replace(/^\+|%$/g,'') ?? '',
    unit:option.displayValue?.endsWith('%') || ['crit','critDmg','area','pierce','spd','flee'].includes(option.key) ? '%' : '',
   }))})).filter(group=>group.choices.length)),
  seal:version?.hell5?[]:[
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

/** Accept only individually entered numeric, recognized lines; no @ formulas, duplicate same-source stat, or untagged panel totals. */
export function validObservedT11Affixes(entries:unknown):entries is string[]{
 if(!Array.isArray(entries)||entries.length>30)return false;
 const seen=new Set<string>();
 return entries.every(entry=>{
  if(typeof entry!=='string'||entry.length>100||! /^(ordinary|difficulty|seal)\|/.test(entry))return false;
  const {source,line}=readGearAffix(entry);
  if(!/^.+? \+\d+(?:\.\d+)?(?:%| HP\/s)?$/.test(line))return false;
  const metrics=totalGearMetrics([[line]]);
  if(!metrics.size||[...metrics.values()].some(v=>!Number.isFinite(v)||v<0||v>1e12))return false;
  const keys=[...metrics.keys()].map(key=>source+':'+key);
  if(keys.some(key=>seen.has(key)))return false;
  for(const key of keys)seen.add(key);
  return true;
 });
}
export function switchObservedT11Version(gear:LoadoutGear,next:string):LoadoutGear{
 if(next===gear.version)return gear;
 const crossing=isObservedT11Namespace(next)||isObservedT11Namespace(gear.version)||isLinkedT11VersionKey(next)||isLinkedT11VersionKey(gear.version);
 return crossing?{...gear,version:next,actualGs:undefined,panelVit:undefined,panelStats:undefined,affixes:[],disabledAffixSources:undefined,skillDamage:undefined}:{...gear,actualGs:undefined,version:next};
}
export function evaluateLoadoutGear(item:Equipment,gear:LoadoutGear,stages:Map<string,Stage>,job:GsClass,grip:OneHandGrip,coefficients?:Coefficients,latestMechanics?:ReleaseBundle,ownerT11:readonly OwnerObservedT11[]=OWNER_OBSERVED_T11) {
 const version=loadoutGearVersions(item,stages,latestMechanics,ownerT11).find(option=>gearVersionKey(option)===gear.version);
 if(version?.t11){
  const rule=linkedRoleGearRule(version,latestMechanics);const model={tier:10,raid:true};
  const base=rule&&gear.refine===0&&gear.stars===0?[...equipmentBaseStats(item,model,gear.quality,1,rule.whole,true),...fixedEquipmentEffects(item,model,rule.whole)]:[];
  const explicit=validObservedT11Affixes(gear.affixes)?gear.affixes.flatMap(entry=>{const {source,line}=readGearAffix(entry);return isOptionalGearAffixSource(source)&&gear.disabledAffixSources?.includes(source)?[]:[line];}):[];
  const observed=new Map<string,string>();for(const [key,label] of gearPanelStatFields){const value=gear.panelStats?.[key];if(typeof value==='number'&&Number.isFinite(value)&&value>=0)observed.set(key,label+' +'+value);}if(typeof gear.panelVit==='number'&&Number.isFinite(gear.panelVit)&&gear.panelVit>=0)observed.set('vit','VIT +'+gear.panelVit);
  return {version,multiplier:1,baseGs:undefined,gearGs:undefined,scoreRule:undefined,scoreGrip:isOneHandedGear(item)?grip:undefined,partial:true,manualOnly:true as const,effects:[...[...base,...explicit].filter(effect=>![...totalGearMetrics([[effect]]).keys()].some(key=>observed.has(key))),...observed.values()]};
 }
 if(isObservedT11Namespace(gear.version)){
  // No automatic base/fixed/random/refine/star/GS values; an orphaned/forged version also never falls back to normal T11.
  const observed=new Map<string,string>();
  if(version?.observedT11){
   for(const [key,label] of gearPanelStatFields){const value=gear.panelStats?.[key];if(typeof value==='number'&&Number.isFinite(value)&&value>=0)observed.set(key,label+' +'+value);}
   if(typeof gear.panelVit==='number'&&Number.isFinite(gear.panelVit)&&gear.panelVit>=0)observed.set('vit','VIT +'+gear.panelVit);
  }
  const explicit=version?.observedT11&&validObservedT11Affixes(gear.affixes)?gear.affixes.flatMap(entry=>{const {source,line}=readGearAffix(entry);return isOptionalGearAffixSource(source)&&gear.disabledAffixSources?.includes(source)?[]:[line];}):[];
  return {version,multiplier:1,baseGs:undefined,gearGs:undefined,scoreRule:undefined,scoreGrip:isOneHandedGear(item)?grip:undefined,partial:true,manualOnly:true as const,effects:[...explicit.filter(effect=>![...totalGearMetrics([[effect]]).keys()].some(key=>observed.has(key))),...observed.values()]};
 }
 if(version?.hell5){
  const reference=latestMechanics?latestHellGearDisplay(item,latestMechanics):null;
  const observed=new Map<string,string>();
  for(const [key,label] of gearPanelStatFields){const value=gear.panelStats?.[key];if(value!==undefined)observed.set(key,label+' +'+value);}
  if(gear.panelVit!==undefined)observed.set('vit','VIT +'+gear.panelVit);
  const linked=linkedRoleGearRule(version,latestMechanics);
  const fixed=gear.refine===0&&gear.stars===0?(reference?[...reference.base,...reference.fixed]:linked&&gearRecord(item)?[...equipmentBaseStats(item,version,gear.quality,1,linked.whole,true),...fixedEquipmentEffects(item,version,linked.whole)]:[]):[];
  const available=loadoutAffixOptions(item,version,grip,undefined,undefined,latestMechanics);
  const manual=gear.affixes.flatMap(entry=>{const {source,line}=readGearAffix(entry);if(!line||isOptionalGearAffixSource(source)&&gear.disabledAffixSources?.includes(source))return [];if(line.startsWith('@')){const resolved=source==='difficulty'?resolveLoadoutAffix(entry,available).text:undefined;return resolved?[resolved]:[];}return totalGearMetrics([[line]]).size?[line]:[];});
  const known=[...fixed,...manual];
  return {version,multiplier:1,baseGs:undefined,gearGs:undefined,scoreRule:undefined,scoreGrip:undefined,partial:true,effects:[...known.filter(effect=>![...totalGearMetrics([[effect]]).keys()].some(key=>observed.has(key))),...observed.values()]};
 }
 const starter=!!gearRecord(item)?.starter;
 const multiplier=refineMultiplier(canRefineEquipment(item) ? gear.refine : 0)*starMultiplier(starter ? 0 : gear.stars);
 const linkedRule=linkedRoleGearRule(version,latestMechanics);
 if(!coefficients&&linkedRule?.source==='raid'&&linkedRule.extra!==null)coefficients={multiplier:linkedRule.whole,affixMultiplier:linkedRule.extra};
 const affixOptions=loadoutAffixOptions(item,version,grip,undefined,coefficients,latestMechanics);
 const activeAffixes=gear.affixes.filter(entry=>{
  const {source}=readGearAffix(entry);
  return !isOptionalGearAffixSource(source)||!gear.disabledAffixSources?.includes(source);
 });
 const resolved=activeAffixes.map(entry=>resolveLoadoutAffix(entry,affixOptions));
 const affixes=resolved.flatMap(({text})=>text?[text]:[]);
 const legacyOptions=loadoutAffixOptions(item,version,grip,1,coefficients,latestMechanics);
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
// Exact static equipment-set catalogue spelling (without 怪).
gearMetricKeys.set('對頭目與菁英的傷害','bossEliteMult');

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

export function activeLoadoutGearSets(equipped:readonly {itemId:number;version:GearTierOption;item?:Equipment;partKey?:string}[],latestMechanics?:ReleaseBundle) {
 const legacyActive=gearSets.sets.flatMap(set=>{
  const eligible = new Set(equipped.filter(({itemId,version})=>gearSetPieceEligible(set,itemId,version)).map(({itemId})=>itemId));
  const pieces = set.pieces.filter(group=>group.some(({id})=>eligible.has(id))).length;
  const effects = set.bonuses.filter(bonus=>bonus.pieces<=pieces).flatMap(bonus=>bonus.effects);
  return effects.length ? [{id:set.id,name:set.name,pieces,effects}] : [];
 });
 const latest=latestHellSetStaticBonus(latestMechanics,equipped.flatMap(e=>e.item&&e.item.id===e.itemId&&e.partKey?[{item:e.item,partKey:e.partKey,version:e.version}]:[]));
 if(latest.status!=='known'||!latest.effects.length)return legacyActive;
 // One aggregate source after the shared cap, never add each raw set separately.
 return [...legacyActive,{id:'hell_shared_038',name:latest.sets.map(s=>s.name).join('／')+'（共同上限）',pieces:latest.sets.reduce((n,s)=>n+s.pieces,0),effects:latest.effects}];
}

export function matchingGearPanelGs(result:ReturnType<typeof evaluateLoadoutGear>|null,actual:GearPanelGs|undefined) {
 return result?.scoreGrip && actual?.grip && result.scoreGrip!==actual.grip ? undefined : actual;
}
export function loadoutGearScores(result:ReturnType<typeof evaluateLoadoutGear>|null,recorded:GearPanelGs|undefined,cardGs:number){
 const actual=matchingGearPanelGs(result,recorded);
 if(result?.manualOnly){
  // Actual GS is a receipt, not an inferred T11 upgrade or card-delta calculation.
  const same=!!result.version&&actual?.cardGs!==undefined&&actual.cardGs===cardGs;
  return {base:result.version?actual?.base:undefined,cards:same?actual?.panelCardGs:undefined,upgrade:undefined,final:same?actual?.final:undefined,gear:undefined};
 }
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
 if(result?.manualOnly){
  if(field==='base')return {...actual,base:value,grip:result.scoreGrip??actual?.grip};
  const same=actual?.cardGs===cardGs;
  return {base:actual?.base,cardGs,grip:result.scoreGrip??actual?.grip,panelCardGs:same?actual?.panelCardGs:undefined,final:same?actual?.final:undefined,[field]:value};
 }
 const scores=loadoutGearScores(result,actual,cardGs);
 return {base:actual?.base,final:actual?.final===undefined?undefined:scores.final,panelCardGs:actual?.panelCardGs===undefined?undefined:scores.cards,
  cardGs,grip:result?.scoreGrip ?? actual?.grip,[field]:value};
}
