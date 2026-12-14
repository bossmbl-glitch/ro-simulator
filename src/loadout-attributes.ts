import {effectiveFlee,effectiveRange,overflowCritDamage,ownReduction} from './combat-calculators.ts';
import v0260 from './data/hans-v0260.json' with {type:'json'};
import v0282 from './data/hans-v0282.json' with {type:'json'};

export const attributes = ['str','agi','vit','int','dex','luk'] as const;
export type Attribute = typeof attributes[number];
type Allocation = Record<Attribute,number>;
const starting:Allocation = {str:1,agi:1,vit:1,int:1,dex:1,luk:1};
export const rebirthMaximum = 10;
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
 ['damageBonus','目前傷害加成（%）'],['bossElite','目前對頭目與菁英怪傷害（%）'],
 ['bossUndead','目前對頭目與不死系傷害（%）'],['crit','目前暴擊率（%）'],['critMult','目前暴擊傷害倍率'],
 ['doubleCast','目前雙重施放（%）'],['rawFlee','未套上限的閃避（%）'],['rawRange','未套軟上限的範圍加成（%）'],
 ['rawReduction','未套軟上限的減傷（%）'],['def','目前 DEF'],['armor','目前護甲'],
 ['dot','目前持續傷害加成（%）'],['castHaste','目前詠唱速度'],
 ['revives','目前復活次數'],['exp','目前 EXP 加成（%）'],['zeny','目前 Zeny 加成（%）'],
] as const;
type PanelField = typeof panelFields[number][0];

export type StatPlan = {
 mode:'current'|'new'; rebirths:number; budget:number; startingBudget?:number; baseLevel?:number;
 base:Allocation; planned:Allocation; other:Allocation;
 reference:Record<string,number>;
 panel:Partial<Record<PanelField,number>>;
};
export const defaultStatPlan:StatPlan = {
 mode:'current',rebirths:0,budget:0,base:starting,planned:starting,
 other:{str:0,agi:0,vit:0,int:0,dex:0,luk:0},reference:{},panel:{},
};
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
 const budget = plan.mode==='new' ? (plan.startingBudget ?? 0)+levelAttributePoints(plan.baseLevel ?? 1)+plan.rebirths*pointsPerRebirth : plan.budget;
 return budget-spent;
}
const attackContribution = (n:number)=>Math.min(n,99)+Math.max(0,n-99)/2;
export function allocatedAttackDelta(plan:StatPlan,kind:'melee'|'ranged'|'magic'):number {
 const delta = (key:Attribute)=>attackContribution(plan.planned[key])-attackContribution(plan.base[key]);
 return kind==='melee' ? 3*delta('str') : kind==='ranged' ? delta('str')+3*delta('dex') : 3*delta('int');
}

const referenceKeys = ['str','dex','int','luk','agi','vit','maxHpPct%','maxHp','haste','regen HP/s','potionMult%',
 'damageMult%','bossEliteMult%','bossUndeadMult%','critChance%','critMult%',
 'doubleChance%','flee%','areaMult%','damageReduction%','armor','dotDmg%','castHaste','revives','expMult%','zenyMult%'] as const;
export function capturePanelCards(totals:ReadonlyMap<string,number>):Record<string,number> {
 return Object.fromEntries(referenceKeys.map(key=>[key,totals.get(key) ?? 0]));
}

export function projectedPanel(plan:StatPlan,totals:ReadonlyMap<string,number>) {
 const delta = (key:string)=>plan.reference[key]===undefined ? 0 : (totals.get(key) ?? 0)-plan.reference[key];
 const totalDelta = (key:Attribute)=>plan.planned[key]-plan.base[key]+delta(key);
 const vit = totalDelta('vit');
 const agi = totalDelta('agi');
 const luck = totalDelta('luk');
 const {panel} = plan;
 const adjusted = (key:PanelField,amount:number)=>panel[key]===undefined?undefined:Math.max(0,panel[key]+amount);
 const {hp,baseHp,recovery,haste,potion} = panel;
 const crit = adjusted('crit',delta('critChance%')+luck*.3);
 return {
  hp:hp!==undefined && baseHp!==undefined && delta('maxHp')===0
   ? Math.max(0,Math.round(hp+baseHp*(vit*.02+delta('maxHpPct%')/100)))
   : vit===0 && delta('maxHpPct%')===0 && delta('maxHp')===0 ? hp : undefined,
  recovery:recovery===undefined ? undefined : Math.max(0,recovery+vit*.1+delta('regen HP/s')),
  potion:potion===undefined ? undefined : Math.max(0,potion+vit*2+delta('potionMult%')),
  haste:haste===undefined ? undefined : Math.max(0,haste+agi*.67+delta('haste')),
  meleeAtk:adjusted('meleeAtk',allocatedAttackDelta(plan,'melee')+3*delta('str')),
  rangedAtk:adjusted('rangedAtk',allocatedAttackDelta(plan,'ranged')+delta('str')+3*delta('dex')),
  matk:adjusted('matk',allocatedAttackDelta(plan,'magic')+3*delta('int')),
  damageBonus:adjusted('damageBonus',delta('damageMult%')),
  bossElite:adjusted('bossElite',delta('bossEliteMult%')),
  bossUndead:adjusted('bossUndead',delta('bossUndeadMult%')),
  crit,
  critMult:crit===undefined || panel.crit===undefined ? undefined : adjusted('critMult',
   (delta('critMult%')+overflowCritDamage(crit)-overflowCritDamage(panel.crit))/100+luck*v0260.stats.lukCritDamage),
  doubleCast:adjusted('doubleCast',delta('doubleChance%')+totalDelta('dex')*.1+luck*.05),
  flee:panel.rawFlee===undefined ? undefined : effectiveFlee(Math.max(0,panel.rawFlee+delta('flee%')+agi*.2+luck*.1),0),
  range:panel.rawRange===undefined ? undefined : (effectiveRange(panel.rawRange+delta('areaMult%'))-1)*100,
  reduction:panel.rawReduction===undefined ? undefined : ownReduction(panel.rawReduction+delta('damageReduction%'))*100,
  def:panel.def,
  armor:adjusted('armor',delta('armor')),
  dot:adjusted('dot',delta('dotDmg%')),
  castHaste:adjusted('castHaste',delta('castHaste')),
  revives:adjusted('revives',delta('revives')),
  exp:adjusted('exp',delta('expMult%')),
  zeny:adjusted('zeny',delta('zenyMult%')),
 };
}

const record = (value:unknown):value is Record<string,unknown> => !!value && typeof value==='object'&&!Array.isArray(value);
const within = (value:unknown,min:number,max:number) =>
 typeof value==='number' && Number.isSafeInteger(value) && value>=min && value<=max;
export function isStatPlan(value:unknown):value is StatPlan {
 if(!record(value)||!record(value.base)||!record(value.planned)||!record(value.other)||!record(value.reference)||!record(value.panel)) return false;
 const {base,planned,other,reference,panel} = value;
 return (value.mode==='current'||value.mode==='new') && within(value.rebirths,0,rebirthMaximum) &&
  within(value.budget,0,Number.MAX_SAFE_INTEGER-750) &&
  (value.baseLevel===undefined || within(value.baseLevel,1,maxBaseLevel)) &&
  (value.startingBudget===undefined || within(value.startingBudget,0,maxStartingBudget)) &&
  attributes.every(key=>within(base[key],1,attributeCap(key))&&within(planned[key],1,attributeCap(key))&&within(other[key],0,Number.MAX_SAFE_INTEGER)) &&
  Object.entries(reference).every(([key,v])=>referenceKeys.some(known=>known===key)&&typeof v==='number'&&Number.isFinite(v)) &&
  Object.entries(panel).every(([key,v])=>panelFields.some(([name])=>name===key)&&typeof v==='number'&&Number.isFinite(v)&&v>=0);
}
