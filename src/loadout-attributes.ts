import {effectiveFlee,effectiveRange,overflowCritDamage,ownReduction} from './combat-calculators.ts';
import {baseCriticalMultiplier,damageAbilityStats,vitDamageMultiplier} from './loadout-damage.ts';
import v0260 from './data/hans-v0260.json' with {type:'json'};
import v0282 from './data/hans-v0282.json' with {type:'json'};
import jobHealth from './data/hans-job-base-hp.json' with {type:'json'};

export const attributes = ['str','agi','vit','int','dex','luk'] as const;
export type Attribute = typeof attributes[number];
type Allocation = Record<Attribute,number>;
const starting:Allocation = {str:1,agi:1,vit:1,int:1,dex:1,luk:1};
export const rebirthMaximum = 15;
export const startingAttributePoints = 48;
export const pointsPerRebirth = 75;
export const maxBaseLevel = 99;

// The user-supplied level table lists the reward on reaching each level.
export function levelAttributePoints(baseLevel:number):number {
 let points = 0;
 for (let level=2;level<=Math.min(baseLevel,maxBaseLevel);level++) {
  points += 3+Math.floor((level-1)/5);
 }
 return points;
}
export const maxStartingBudget = Number.MAX_SAFE_INTEGER-levelAttributePoints(maxBaseLevel)-rebirthMaximum*pointsPerRebirth;

export const panelFields = [
 ['hp','目前最大 HP'],['baseHp','基礎 HP'],['recovery','目前每秒回復'],['haste','目前急速'],
 ['potion','目前藥水效果（%）'],['meleeAtk','目前近戰 ATK'],['rangedAtk','目前遠程 ATK'],['matk','目前 MATK'],
 ['meleePower','目前近戰威力（%）'],['rangedPower','目前遠程威力（%）'],['magicPower','目前魔法威力（%）'],
 ['damageBonus','目前傷害加成（%）'],['bossElite','目前對頭目與菁英怪傷害（%）'],
 ['cardDamage','卡片傷害加成（%）'],['talentDamage','天賦傷害加成（%）'],
 ['petDamage','寵物傷害加成（%）'],['totalVit','目前總 VIT'],
 ['totalStr','目前總 STR'],['totalAgi','目前總 AGI'],['totalInt','目前總 INT'],['totalDex','目前總 DEX'],['totalLuk','目前總 LUK'],
 ['bossUndead','目前對頭目與不死系傷害（%）'],['crit','目前暴擊率（%）'],['critMult','目前暴擊傷害倍率'],
 ['doubleCast','目前雙重施放（%）'],['rawFlee','未套上限的閃避（%）'],['rawRange','未套軟上限的範圍加成（%）'],
 ['rawPierce','穿透率總值（含溢出，%）'],
 ['rawMoveSpeed','移速加成總值（未套軟上限，%）'],['projectileSpeed','目前投射物速度加成（%）'],
 ['pickupRadius','目前拾取範圍'],['stun','目前命中時暈眩（%）'],['lifesteal','目前吸血（%）'],['discovery','目前尋寶率（%）'],
 ['rawReduction','未套軟上限的減傷（%）'],['def','目前 DEF'],['armor','目前護甲'],
 ['dot','目前持續傷害加成（%）'],['castHaste','目前詠唱速度'],
 ['revives','目前復活次數'],['exp','目前 EXP 加成（%）'],['zeny','目前 Zeny 加成（%）'],
] as const;
type PanelField = typeof panelFields[number][0];
const totalFields = {str:'totalStr',agi:'totalAgi',vit:'totalVit',int:'totalInt',dex:'totalDex',luk:'totalLuk'} as const;
export const isAttributePanelField = (key:PanelField)=>key.startsWith('total');

export type StatPlan = {
 mode:'current'|'new'; rebirths:number; budget:number; startingBudget?:number; baseLevel?:number;
 base:Allocation; planned:Allocation; other:Allocation;
 reference:Record<string,number>;
 gearReference?:Record<string,number>;
 talentReference?:Record<string,number>;
 petDamageReference?:number;
 mountEnabled?:boolean;
 mountReference?:boolean;
 observedJob?:string;
 panel:Partial<Record<PanelField,number>>;
};
export const defaultStatPlan:StatPlan = {
 mode:'current',rebirths:0,budget:0,base:starting,planned:starting,
 other:{str:0,agi:0,vit:0,int:0,dex:0,luk:0},reference:{},panel:{},
};
export const mountAttributeBonus = (plan:StatPlan)=>plan.mountEnabled ? 5 : 0;
export function attributeCap(key:Attribute):number {
 return v0282.statCap.stats.includes(key.toUpperCase()) ? v0282.statCap.after : v0282.statCap.before;
}

// HANS charges by the currently allocated value, before the increase.
export const nextAttributeCost = (value:number)=>2+Math.floor((value-1)/10);
function spentOn(value:number):number {
 let total = 0;
 for (let current=1;current<value;current++) total+=nextAttributeCost(current);
 return total;
}

// A negative cost is a refund for points removed.
export function attributeChangeCost(from:number,to:number):number {
 return spentOn(to)-spentOn(from);
}

export const planStart = (plan:StatPlan)=>plan.mode==='new' ? starting : plan.base;
export function remainingAttributePoints(plan:StatPlan):number {
 const base = planStart(plan);
 const spent = attributes.reduce((sum,key)=>sum+attributeChangeCost(base[key],plan.planned[key]),0);
 const budget = plan.mode==='new' ? (plan.startingBudget ?? startingAttributePoints)+levelAttributePoints(plan.baseLevel ?? 1)+plan.rebirths*pointsPerRebirth : plan.budget;
 return budget-spent;
}
/** Highest reachable allocation without spending more than this plan's remaining budget. */
export function maxAffordableAttribute(plan:StatPlan,key:Attribute):number {
 const from=plan.planned[key],remaining=remainingAttributePoints(plan);
 let low=from,high=attributeCap(key);
 if(remaining<0)return from;
 while(low<high){
  const mid=Math.ceil((low+high)/2);
  if(attributeChangeCost(from,mid)<=remaining)low=mid;
  else high=mid-1;
 }
 return low;
}
export type PlannedAttributeInputResult=
 | {ok:true;value:number;changeCost:number;remainingAfter:number}
 | {ok:false;reason:'empty'|'not-integer'|'below-min'|'above-cap'|'over-budget';cap:number;maxAffordable:number};
/** Draft text is not an allocation. Validate once at commit, against the entire current plan.
 * A decrease is a refund; allow it even if an already-overspent plan needs several refunds. */
export function validatePlannedAttributeInput(plan:StatPlan,key:Attribute,raw:string):PlannedAttributeInputResult {
 const cap=attributeCap(key);
 const invalid=(reason:Extract<PlannedAttributeInputResult,{ok:false}>['reason']):PlannedAttributeInputResult=>
  ({ok:false,reason,cap,maxAffordable:maxAffordableAttribute(plan,key)});
 const trimmed=raw.trim();
 if(!trimmed)return invalid('empty');
 if(!/^-?\d+$/.test(trimmed))return invalid('not-integer');
 const value=Number(trimmed);
 if(!Number.isSafeInteger(value))return invalid('not-integer');
 if(value<1)return invalid('below-min');
 if(value>cap)return invalid('above-cap');
 const changeCost=attributeChangeCost(plan.planned[key],value),remaining=remainingAttributePoints(plan);
 if(changeCost>0&&changeCost>remaining)return invalid('over-budget');
 return {ok:true,value,changeCost,remainingAfter:remaining-changeCost};
}
const attackContribution = (n:number)=>n-Math.max(0,n-99)/2;
const hastePerAgi = 100*(1/.6-1)/99;
const critPerLuk = .3;
const hasteFromAgi = (agi:number)=>agi*hastePerAgi;
const doubleFromStats = (dex:number,luk:number)=>dex*.1+luk*.05;
const damageFromVit = (vit:number)=>vit*v0260.stats.vitDamagePct;

export function statBonuses({str,agi,vit,int,dex,luk}:Allocation) {
 return {
  meleeAtk:3*attackContribution(str),
  rangedAtk:attackContribution(str)+3*attackContribution(dex),
  matk:3*attackContribution(int),
  vitDamage:damageFromVit(vit),
  crit:critPerLuk*luk,
  lukCritMultiplier:v0260.stats.lukCritDamage*luk,
  haste:hasteFromAgi(agi),
  doubleCast:doubleFromStats(dex,luk),
 };
}

const attackFields = {melee:'meleeAtk',ranged:'rangedAtk',magic:'matk'} as const;
export function allocatedAttackDelta(plan:StatPlan,kind:keyof typeof attackFields):number {
 const field = attackFields[kind];
 return statBonuses(plan.planned)[field]-statBonuses(plan.base)[field];
}

const referenceKeys = ['str','dex','int','luk','agi','vit','atk','matk','def','maxHpPct%','maxHp','haste','regen HP/s','potionMult%',
 'damageMult%','bossEliteMult%','bossUndeadMult%','critChance%','critMult%',
 'doubleChance%','flee%','areaMult%','pierceChance%','damageReduction%','armor','dotDmg%','castHaste','revives','expMult%','zenyMult%',
 'speedMult%','projSpeedMult%','pickupRadiusFactor','stunChance%','lifesteal%','discovery%',...damageAbilityStats] as const;
export function capturePanelMetrics(totals:ReadonlyMap<string,number>):Record<string,number> {
 return Object.fromEntries(referenceKeys.map(key=>[key,totals.get(key) ?? 0]));
}

export function recordPanelReference(plan:StatPlan,cards:ReadonlyMap<string,number>,gear:ReadonlyMap<string,number>,talents?:ReadonlyMap<string,number>):StatPlan {
 return {...plan,reference:capturePanelMetrics(cards),gearReference:capturePanelMetrics(gear),
  talentReference:talents&&capturePanelMetrics(talents),petDamageReference:plan.panel.petDamage ?? 0,mountReference:!!plan.mountEnabled};
}

/** Raw game panel entries are comparison data; base HP and pet damage are explicit model inputs. */
export function hasObservedPanel(plan:StatPlan):boolean {
 return panelFields.some(([key])=>key!=='baseHp'&&key!=='petDamage'&&plan.panel[key]!==undefined);
}
export function observationReferenceState(plan:StatPlan,job?:string) {
 if(!hasObservedPanel(plan))return {status:'none' as const,missing:[] as string[]};
 if(plan.observedJob&&job&&plan.observedJob!==job)return {status:'mismatched' as const,missing:['職業']};
 const complete=(reference:Record<string,number>|undefined)=>referenceKeys.every(key=>reference?.[key]!==undefined);
 const missing=[...(!plan.observedJob?['職業']:[]),...(!complete(plan.reference)?['卡片']:[]),
  ...(!complete(plan.gearReference)?['裝備']:[]),...(!complete(plan.talentReference)?['天賦']:[]),
  ...(plan.mountReference===undefined?['坐騎']:[]),...(plan.petDamageReference===undefined?['寵物傷害']:[])];
 return {status:missing.length?'incomplete' as const:'recorded' as const,missing};
}
export function clearPanelReferences(plan:StatPlan):StatPlan {
 return {...plan,reference:{},gearReference:undefined,talentReference:undefined,mountReference:undefined,petDamageReference:undefined};
}
export function clearObservedRecord(plan:StatPlan):StatPlan {
 return {...clearPanelReferences(plan),observedJob:undefined,panel:{}};
}
export function liveStatPlan(plan:StatPlan,job?:string):StatPlan {
 const mismatched=!!(job&&plan.observedJob&&job!==plan.observedJob);
 return {...clearPanelReferences(plan),observedJob:undefined,
  panel:mismatched?{}:{baseHp:plan.panel.baseHp,petDamage:plan.panel.petDamage}};
}

export function readObservedPanel(hash:string) {
 const match = /^#game-panel=([a-z0-9_]+),(0|1),([\d,]+);(.{1,1400})$/.exec(hash);
 if (!match) return null;
 const values = match[3].split(',').map(Number);
 if (values.length!==attributes.length || !attributes.every((key,i)=>within(values[i],1,attributeCap(key)))) return null;
 const base = {...starting};
 attributes.forEach((key,i)=>{base[key]=values[i];});
 const panel:StatPlan['panel'] = {};
 for (const entry of match[4].split(',')) {
  const value=/^([A-Za-z]+)=(\d+(?:\.\d+)?)$/.exec(entry);
  const field = value&&panelFields.find(([key])=>key===value[1])?.[0];
  if (!field || !value || Object.hasOwn(panel,field) || !validPanelValue(field,Number(value[2]))) return null;
  panel[field]=Number(value[2]);
 }
 return {job:match[1],mountEnabled:match[2]==='1',base,panel};
}

export function importObservedPanel(plan:StatPlan,observation:NonNullable<ReturnType<typeof readObservedPanel>>):StatPlan {
 const {base,panel,mountEnabled,job}=observation;
 return {...clearPanelReferences(plan),mode:'current',base,planned:base,panel,mountEnabled,observedJob:job};
}

const jobBaseHp:Readonly<Partial<Record<string,number>>> = jobHealth.byJob;
const jobBaseArmor:Readonly<Partial<Record<string,number>>> = jobHealth.armorByJob;
const hpPerVit = jobHealth.hpPerVit;

export function projectedPanel(plan:StatPlan,cards:ReadonlyMap<string,number>,gear?:ReadonlyMap<string,number>,talents?:ReadonlyMap<string,number>,job?:string) {
 const observation=observationReferenceState(plan,job);
 if(job&&plan.observedJob&&job!==plan.observedJob)plan=liveStatPlan(plan,job);
 const total = (key:string)=>(cards.get(key) ?? 0)+(gear?.get(key) ?? 0)+(talents?.get(key) ?? 0);
 const cardDelta = (key:string)=>plan.reference[key]===undefined ? 0 : (cards.get(key) ?? 0)-plan.reference[key];
 // Missing reference is unknown, not an observed zero. Keep the recorded field unchanged by that source.
 const talentDelta = (key:string)=>plan.talentReference?.[key]===undefined ? 0 : (talents?.get(key) ?? 0)-plan.talentReference[key];
 const delta = (key:string)=>{
  const gearChange = plan.gearReference?.[key]===undefined ? 0 : (gear?.get(key) ?? 0)-plan.gearReference[key];
  return cardDelta(key)+gearChange+talentDelta(key);
 };
 const allocationDelta = (key:Attribute)=>plan.planned[key]-plan.base[key];
 const mount = mountAttributeBonus(plan);
 const mountDelta = mount-(plan.mountReference===undefined ? mount : plan.mountReference ? 5 : 0);
 const totalDelta = (key:Attribute)=>allocationDelta(key)+delta(key)+mountDelta;
 const modeledStat = (key:Attribute)=>plan.planned[key]+plan.other[key]+total(key)+mount;
 const bonuses = statBonuses(plan.planned);
 const {panel} = plan;
 const baseArmor = job===undefined ? 0 : jobBaseArmor[job] ?? 0;
 const adjusted = (key:PanelField,amount:number,known:number)=>panel[key]===undefined?known:Math.max(0,panel[key]+amount);
 const stat = (key:Attribute)=>adjusted(totalFields[key],totalDelta(key),modeledStat(key));
 const stats = {str:stat('str'),agi:stat('agi'),vit:stat('vit'),int:stat('int'),dex:stat('dex'),luk:stat('luk')};
 const vit = stats.vit;
 const agi = stat('agi');
 const luk = stat('luk');
 const {hp,baseHp} = panel;
 const crit = adjusted('crit',delta('critChance%')+critPerLuk*totalDelta('luk'),3+total('critChance%')+critPerLuk*luk);
 const critMult = adjusted('critMult',
  (delta('critMult%')+overflowCritDamage(crit)-overflowCritDamage(panel.crit ?? crit))/100+totalDelta('luk')*v0260.stats.lukCritDamage,
  baseCriticalMultiplier+(total('critMult%')+overflowCritDamage(crit))/100+luk*v0260.stats.lukCritDamage);
 const baseHpSource = baseHp!==undefined ? 'input' : 'job';
 const knownBaseHp = baseHp ?? (job===undefined ? undefined : jobBaseHp[job]);
 const hpChange = totalDelta('vit')*hpPerVit+delta('maxHpPct%')/100;
 const vitHpBonus = vit*hpPerVit*100;
 const hpBonus = vitHpBonus+total('maxHpPct%');
 const flatHp = total('maxHp');
 // HANS applies VIT and maximum-HP percentage after the fixed HP sources.
 const hpScale = 1+hpBonus/100;
 const baselineScale = hpScale-hpChange;
 const flatHpChange = delta('maxHp');
 const baselineFixedHp = knownBaseHp===undefined
  ? hp!==undefined && baselineScale>0 ? hp/baselineScale : undefined
  : knownBaseHp+flatHp-flatHpChange;
 const projectedHp = baselineFixedHp===undefined ? hp :
  (hp ?? baselineFixedHp*baselineScale)+baselineFixedHp*hpChange+flatHpChange*hpScale;
 const rawMoveSpeed = adjusted('rawMoveSpeed',delta('speedMult%'),total('speedMult%'));
 const rawRange = adjusted('rawRange',delta('areaMult%'),total('areaMult%'));
 const rawFlee = adjusted('rawFlee',delta('flee%')+totalDelta('agi')*.2+totalDelta('luk')*.1,total('flee%')+agi*.2+luk*.1);
 const pickupKey = 'pickupRadiusFactor';
 const pickupCards = 1+(cards.get(pickupKey) ?? 0);
 const pickupGear = 1+(gear?.get(pickupKey) ?? 0);
 const pickupFactor = pickupGear*pickupCards;
 const baselinePickupFactor = (1+(plan.reference[pickupKey] ?? pickupCards-1))*
  (1+(plan.gearReference?.[pickupKey] ?? pickupGear-1));
 // A recorded damage bonus already includes the VIT multiplier of that snapshot.
 const baselineVit = vit-totalDelta('vit');
 const damageKey = 'damageMult%';
 const damageSources = {
  gear:gear?.get(damageKey) ?? 0,
  cards:panel.cardDamage===undefined ? cards.get(damageKey) ?? 0 : Math.max(0,panel.cardDamage+cardDelta(damageKey)),
  talents:panel.talentDamage===undefined ? talents?.get(damageKey) ?? 0 : Math.max(0,panel.talentDamage+talentDelta(damageKey)),
  pet:panel.petDamage ?? 0,
 };
 const knownDamage = Object.values(damageSources).reduce((sum,bonus)=>sum+bonus,0);
 const rawDamageBonus = panel.damageBonus===undefined ? knownDamage
  : ((1+panel.damageBonus/100)/vitDamageMultiplier(baselineVit)-1)*100+
    delta(damageKey)+damageSources.pet-(plan.petDamageReference ?? damageSources.pet);
 return {
  observation,
  hp:projectedHp===undefined ? undefined : Math.max(0,Math.round(projectedHp)),
  hpBonus,flatHp,vitHpBonus,baseHp:knownBaseHp,baseHpSource,
  recovery:adjusted('recovery',totalDelta('vit')*.1+delta('regen HP/s'),vit*.1+total('regen HP/s')),
  potion:adjusted('potion',totalDelta('vit')*2+delta('potionMult%'),vit*2+total('potionMult%')),
  haste:adjusted('haste',hasteFromAgi(totalDelta('agi'))+delta('haste'),hasteFromAgi(agi)+total('haste')),
  meleeAtk:adjusted('meleeAtk',allocatedAttackDelta(plan,'melee')+3*(delta('str')+mountDelta)+delta('atk'),
   bonuses.meleeAtk+3*(stat('str')-plan.planned.str)+total('atk')),
  rangedAtk:adjusted('rangedAtk',allocatedAttackDelta(plan,'ranged')+delta('str')+3*delta('dex')+4*mountDelta+delta('atk'),
   bonuses.rangedAtk+stat('str')-plan.planned.str+3*(stat('dex')-plan.planned.dex)+total('atk')),
  matk:adjusted('matk',allocatedAttackDelta(plan,'magic')+3*(delta('int')+mountDelta)+delta('matk'),
   bonuses.matk+3*(stat('int')-plan.planned.int)+total('matk')),
  stats,vit,vitDamage:damageFromVit(vit),damageSources,otherDamage:rawDamageBonus-knownDamage,
  damageBonus:Math.max(0,((1+rawDamageBonus/100)*vitDamageMultiplier(vit)-1)*100),
  bossElite:adjusted('bossElite',delta('bossEliteMult%'),total('bossEliteMult%')),
  bossUndead:adjusted('bossUndead',delta('bossUndeadMult%'),total('bossUndeadMult%')),
  crit,critMult,
  doubleCast:adjusted('doubleCast',delta('doubleChance%')+doubleFromStats(totalDelta('dex'),totalDelta('luk')),
   total('doubleChance%')+doubleFromStats(stat('dex'),luk)),
  rawPierce:adjusted('rawPierce',delta('pierceChance%'),total('pierceChance%')),
  rawFlee,flee:effectiveFlee(rawFlee,0),
  rawRange,range:(effectiveRange(rawRange)-1)*100,
  rawMoveSpeed,moveSpeed:(effectiveRange(rawMoveSpeed)-1)*100,
  pickupRadius:Math.round(panel.pickupRadius===undefined ? 130*pickupFactor : panel.pickupRadius*pickupFactor/(baselinePickupFactor || 1)),
  projectileSpeed:adjusted('projectileSpeed',delta('projSpeedMult%'),total('projSpeedMult%')),
  stun:adjusted('stun',delta('stunChance%'),total('stunChance%')),
  lifesteal:adjusted('lifesteal',delta('lifesteal%'),total('lifesteal%')),
  discovery:adjusted('discovery',delta('discovery%'),total('discovery%')),
  reduction:ownReduction(panel.rawReduction===undefined ? total('damageReduction%')+vit*v0260.stats.vitReductionRating
   : panel.rawReduction+delta('damageReduction%')+totalDelta('vit')*v0260.stats.vitReductionRating)*100,
  def:adjusted('def',delta('def'),total('def')),
  baseArmor,armor:adjusted('armor',delta('armor'),baseArmor+total('armor')),
  dot:adjusted('dot',delta('dotDmg%'),total('dotDmg%')),
  castHaste:adjusted('castHaste',delta('castHaste'),total('castHaste')),
  revives:adjusted('revives',delta('revives'),total('revives')),
  exp:adjusted('exp',delta('expMult%'),total('expMult%')),
  zeny:adjusted('zeny',delta('zenyMult%'),total('zenyMult%')),
 };
}

const record = (value:unknown):value is Record<string,unknown> => !!value && typeof value==='object'&&!Array.isArray(value);
const within = (value:unknown,min:number,max:number) =>
 typeof value==='number' && Number.isSafeInteger(value) && value>=min && value<=max;
function validPanelValue(key:PanelField,value:unknown) {
 return typeof value==='number'&&Number.isFinite(value)&&value>=0&&
  (!isAttributePanelField(key)||Number.isSafeInteger(value));
}
const validReference = (value:unknown)=>record(value)&&Object.entries(value).every(([key,v])=>
 referenceKeys.some(known=>known===key)&&typeof v==='number'&&Number.isFinite(v));
export function isStatPlan(value:unknown):value is StatPlan {
 if(!record(value)||!record(value.base)||!record(value.planned)||!record(value.other)||!record(value.reference)||!record(value.panel)) return false;
 const {base,planned,other,reference,gearReference,talentReference,panel} = value;
 return (value.mode==='current'||value.mode==='new') && within(value.rebirths,0,rebirthMaximum) &&
  within(value.budget,0,Number.MAX_SAFE_INTEGER-750) &&
  (value.baseLevel===undefined || within(value.baseLevel,1,maxBaseLevel)) &&
  (value.startingBudget===undefined || within(value.startingBudget,0,maxStartingBudget)) &&
  (value.petDamageReference===undefined || typeof value.petDamageReference==='number' && Number.isFinite(value.petDamageReference) && value.petDamageReference>=0) &&
  (value.observedJob===undefined || typeof value.observedJob==='string' && /^[a-z0-9_]+$/.test(value.observedJob)) &&
  [value.mountEnabled,value.mountReference].every(flag=>flag===undefined||typeof flag==='boolean') &&
  attributes.every(key=>within(base[key],1,attributeCap(key))&&within(planned[key],1,attributeCap(key))&&within(other[key],0,Number.MAX_SAFE_INTEGER)) &&
  validReference(reference) && (gearReference===undefined || validReference(gearReference)) && (talentReference===undefined || validReference(talentReference)) &&
  Object.entries(panel).every(([key,v])=>panelFields.some(([name])=>name===key&&validPanelValue(name,v)));
}
