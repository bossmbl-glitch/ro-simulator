import type {Equipment} from './types.ts';
import data from './data/hans-equipment-rules.json' with {type:'json'};
import type {GearTierOption} from './tier.ts';
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import {GEAR_DIFFICULTIES,GEAR_DIFFICULTY_SOURCE,gearDifficultyMultiplier,gearEffectiveTier,raidGearDifficulty} from './equipment-difficulty.ts';

type GearRecord={slot:string;weaponType?:string;starter?:boolean;secret?:boolean;magicBase?:boolean;fixed:string[]};
const records:Record<string,GearRecord>=data.records;
const fixedValues:Record<string,number>=data.fixedValues;
const defense:Record<string,number>=data.defBySlot;
const weaponWeights:Record<string,number>=data.weaponWeights;
export const EQUIPMENT_RULES_VERSION=GEAR_DIFFICULTY_SOURCE.version;
export const EQUIPMENT_QUALITIES=['普通','優良','稀有','史詩','傳說'] as const;
const labels:Record<string,[string,string?]>={
 str:['STR'],agi:['AGI'],vit:['VIT'],int:['INT'],dex:['DEX'],luk:['LUK'],
 crit:['暴擊率','%'],flee:['閃避','%'],cd:['急速'],spd:['移動速度','%'],area:['攻擊範圍','%'],cast:['詠唱速度'],
 hp:['HP'],armor:['護甲'],dr:['減傷','%'],regen:['HP 回復',' HP/s'],critDmg:['暴擊傷害','%'],stun:['命中暈眩率','%'],
 boss:['Boss／不死系傷害','%'],dot:['持續傷害','%'],reach:['近戰距離','%'],proj:['投射物速度','%'],
 zeny:['Zeny 獲得','%'],pickup:['拾取範圍','%'],potion:['藥水回復','%'],lowHp:['低 HP 時傷害','%'],pierce:['穿透率','%']
};
export const gearRecord=(item:Equipment)=>records[String(item.id)];
function number(n:number){return String(Number(n.toFixed(2)));}
export const equipmentStatId=(key:string)=>({crit:'critChance',cd:'haste',spd:'speedMult',area:'areaMult',cast:'castHaste',hp:'maxHp',dr:'damageReduction',critDmg:'critMult',stun:'stunChance',boss:'bossUndeadMult',dot:'dotDmg',reach:'reachMult',proj:'projSpeedMult',zeny:'zenyMult',pickup:'pickupRadius',potion:'potionMult',lowHp:'lowHpDamage',pierce:'pierceChance'} as Record<string,string>)[key]??key;
const primaryKeys=['str','agi','vit','int','dex','luk'];
const isPrimary=(key:string)=>primaryKeys.includes(key);
const scaledValue=(key:string,value:number,mult:number)=>isPrimary(key)?Math.round(value*mult):value*mult;
function scaleBonus(text:string,mult:number):string{
 if(mult===1)return text;
 const m=/^(.+?) ([+-])([\d.]+)(%| HP\/s)?$/.exec(text);
 if(!m)return text;
 const value=Number(m[3])*mult;
 return m[1]+' '+m[2]+number(isPrimary(m[1].toLowerCase())?Math.round(value):value)+(m[4]??'');
}
function statName(key:string):string{
 return (statLabels as Record<string,{label:string}>)[equipmentStatId(key)]?.label??labels[key]?.[0]??key;
}
const pointKeys=new Set(['cd','cast']);
function formatEffectValue(key:string,value:number):string{
 const unit=labels[key]?.[1]??'';
 return '+'+number(unit==='%'||pointKeys.has(key)?value*100:value)+unit;
}
function effect(key:string,value?:number):string{
 return value===undefined?statName(key):statName(key)+' '+formatEffectValue(key,value);
}
export function fixedEquipmentEffects(item:Equipment,option?:GearTierOption):string[]{
 const record=gearRecord(item);
 if(!record)return item.bonuses;
 const factor=option?gearEffectiveTier(option):undefined;
 const mult=gearDifficultyMultiplier(option);
 return [...item.bonuses.map(text=>scaleBonus(text,mult)),...record.fixed.map(key=>effect(key,factor===undefined?undefined:scaledValue(key,fixedValues[key]*factor,mult)))];
}
export interface EquipmentBaseValues{atk:number;matk:number;def:number}
export function equipmentBaseValues(item:Equipment,option:GearTierOption,quality=0):EquipmentBaseValues|null{
 const r=gearRecord(item);if(!r)return null;
 if(r.starter)return {atk:0,matk:0,def:0};
 const t=option.tier;
 const tier=(option.raid||option.enhanced)?Math.min(11,gearEffectiveTier(option)):Math.min(t>8?10:t>3?8:3,t+(r.secret?1:0));
 const mult=gearDifficultyMultiplier(option);
 if(r.slot!=='weapon')return {atk:0,matk:0,def:Math.round((defense[r.slot]??0)*tier*mult*10)/10};
 const weight=weaponWeights[r.weaponType??'']??(!r.weaponType&&item.jobs.includes('taekwon')?.8:.15);
 const [low,high]=data.weaponRange;
 const raw=(low+(high-low)*weight)*Math.pow(data.weaponGrowth,tier-1)*(data.qualityBase[quality]??1);
 const magic=r.weaponType==='롯드'||r.weaponType==='책';
 return {atk:Math.round(raw*(magic?data.weaponMagicRatio:1)*mult),matk:magic||r.magicBase?Math.round(raw*mult):0,def:0};
}
export function equipmentBaseStats(item:Equipment,option:GearTierOption,quality=0):string[]{
 const r=gearRecord(item);if(!r||r.starter)return [];
 const v=equipmentBaseValues(item,option,quality);if(!v)return [];
 if(r.slot!=='weapon')return v.def?['DEF +'+number(v.def)]:[];
 return [v.atk?'ATK +'+v.atk:null,v.matk?'MATK +'+v.matk:null].filter((x):x is string=>x!==null);
}
export function equipmentSearchEffects(item:Equipment):string[]{
 const r=gearRecord(item);
 if(!r)return item.bonuses;
 return [...fixedEquipmentEffects(item),...(r.starter?[]:r.slot==='weapon'?['ATK',...(r.weaponType==='롯드'||r.weaponType==='책'||r.magicBase?['MATK']:[])]:defense[r.slot]?['DEF']:[])];
}
const PIERCE_WEAPONS=new Set(GEAR_DIFFICULTY_SOURCE.ordinaryAffix.pierceWeaponTypes);
const canPierce=(r:GearRecord)=>r.slot==='armor'||r.slot==='weapon'&&PIERCE_WEAPONS.has(r.weaponType??'');
const ordinaryBase:Record<string,number>={crit:.01,cd:.01,area:.01,pierce:.01,hp:5,armor:.4,spd:.01,flee:.01};
export function equipmentAffixPools(item:Equipment,option?:GearTierOption){
 const r=gearRecord(item);if(!r||r.starter)return null;
 const t=option?gearEffectiveTier(option):undefined,mult=gearDifficultyMultiplier(option);
 const value=(k:string,v:number)=>effect(k,t===undefined?undefined:scaledValue(k,v*t,mult));
 const offensive=[...GEAR_DIFFICULTY_SOURCE.ordinaryAffix.attack,...(canPierce(r)?['pierce']:[])];
 return {attributes:primaryKeys.map(k=>value(k,1)),
  offensive:offensive.map(k=>value(k,ordinaryBase[k])),defensive:GEAR_DIFFICULTY_SOURCE.ordinaryAffix.defense.map(k=>value(k,ordinaryBase[k]))};
}
export interface DifficultyAffix {
 key:string;stat:string;name:string;rawValue:number|null;displayValue:string|null;label:string;group:'主屬性'|'攻擊'|'防禦'
}

function difficultyAffixValue(key:string,tier:number,difficulty:(typeof GEAR_DIFFICULTIES)[number]){
 const base=isPrimary(key)?1:ordinaryBase[key];
 if(base===undefined)return {rawValue:null,displayValue:null};
 const value=(tier+1)*difficulty.affixMultiplier*base;
 const rawValue=isPrimary(key)?Math.max(1,Math.round(value)):key==='hp'?Math.round(value):Number(value.toFixed(4));
 return {rawValue,displayValue:formatEffectValue(key,scaledValue(key,rawValue,difficulty.multiplier))};
}

const comparisonStats=[
 ['str','單項主屬性'],
 ['crit','暴擊率、範圍、移速、閃避、穿透率'],
 ['hp','HP'],
 ['armor','護甲']
] as const;
export const HELL_AFFIX_RANGES=GEAR_DIFFICULTIES.filter(difficulty=>difficulty.id>=2).map(difficulty=>({
 name:difficulty.name,
 stats:comparisonStats.map(([key,name])=>({
  name,
  min:difficultyAffixValue(key,8,difficulty).displayValue,
  max:difficultyAffixValue(key,10,difficulty).displayValue
 }))
}));

/** Server chooses the random affix. Known values follow the library examples; crit damage base is not published. */
export function difficultyAffixOptions(item:Equipment,option?:GearTierOption):DifficultyAffix[]{
 const r=gearRecord(item),d=option?.raid?raidGearDifficulty(option.difficulty):undefined;
 if(!r||r.starter||!option||!d)return [];
 const make=(key:string,group:DifficultyAffix['group']):DifficultyAffix=>{
  const name=statName(key);
  const values=difficultyAffixValue(key,option.tier,d);
  const label=values.displayValue===null?name+'（基礎數值待核實）':name+' '+values.displayValue;
  return {key,stat:equipmentStatId(key),name,group,label,...values};
 };
 return [...primaryKeys.map(k=>make(k,'主屬性')),make('crit','攻擊'),make('critDmg','攻擊'),make('area','攻擊'),...(canPierce(r)?[make('pierce','攻擊')]:[]),
  ...GEAR_DIFFICULTY_SOURCE.ordinaryAffix.defense.map(k=>make(k,'防禦'))];
}
