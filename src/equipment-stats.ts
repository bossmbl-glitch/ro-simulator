import type {Equipment} from './types.ts';
import data from './data/hans-equipment-rules.json' with {type:'json'};
import type {GearTierOption} from './tier.ts';
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import twoHanded from './data/hans-two-handed.json' with {type:'json'};
import shieldRules from './data/hans-shield-onehand.json' with {type:'json'};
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
// The displayed unit, not the label alone, distinguishes an absolute HP bonus
// (including the player's wording 「最大 HP +40」) from a max-HP multiplier.
export function equipmentHpStat(label:string,unit:string|undefined):'maxHp'|'maxHpPct'|undefined {
 const compact=label.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'');
 if(!['hp','最大hp','maxhp','生命值','血量','最大生命','最大生命值'].includes(compact))return undefined;
 return unit==='%'?'maxHpPct':!unit?'maxHp':undefined;
}
const primaryKeys=['str','agi','vit','int','dex','luk'];
const isPrimary=(key:string)=>primaryKeys.includes(key);
const scaledValue=(key:string,value:number,mult:number)=>isPrimary(key)?Math.round(value*mult):value*mult;
/** The panel rounds primary attributes after enhancement. Prefer an integral source value when it reproduces the displayed roll. */
export function unscaleEquipmentAffixValue(key:string,value:number,multiplier:number):string{
 const raw=value/multiplier;
 const nearest=Math.round(Math.abs(raw));
 return String(isPrimary(key)&&Math.round(nearest*multiplier)===Math.abs(value) ? Math.sign(value)*nearest : Number(raw.toFixed(6)));
}
export function scaleEquipmentEffect(text:string,mult:number):string{
 if(mult===1)return text;
 const m=/^(.+?) ([+-])(\d+(?:\.\d+)?)(%| HP\/s)?$/.exec(text);
 if(!m||!Number.isFinite(Number(m[3])))return text;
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
export function fixedEquipmentEffects(item:Equipment,option?:GearTierOption,wholeMultiplier?:number):string[]{
 const record=gearRecord(item);
 if(!record)return item.bonuses;
 const factor=option?gearEffectiveTier(option):undefined;
 const mult=wholeMultiplier??gearDifficultyMultiplier(option);
 return [...item.bonuses.map(text=>scaleEquipmentEffect(text,mult)),...record.fixed.map(key=>effect(key,factor===undefined?undefined:scaledValue(key,fixedValues[key]*factor,mult)))];
}
export interface EquipmentBaseValues{atk:number;matk:number;def:number}
const TWO_HAND_TYPES=new Set<string>(twoHanded.types);
/** 用戶端 AW()：武器欄位且武器類型在雙手武器清單裡（弓、槍、樂器、鞭等也算）。 */
export const isTwoHandedGear=(item:Equipment)=>{const r=gearRecord(item);return !!r&&r.slot==='weapon'&&TWO_HAND_TYPES.has(r.weaponType??'');};
/** V0.28.0（用戶端 RO_SHB）：單手武器＝武器欄位且不是雙手武器；盾牌＝盾牌欄位。左手拿武器（雙刀）不適用。 */
export const isOneHandedGear=(item:Equipment)=>{const r=gearRecord(item);return !!r&&!r.starter&&r.slot==='weapon'&&!TWO_HAND_TYPES.has(r.weaponType??'');};
export const isShieldGear=(item:Equipment)=>{const r=gearRecord(item);return !!r&&!r.starter&&r.slot==='shield';};
/** 單手武器的搭配：拿盾（shield）或不拿盾（bare）。 */
export type OneHandGrip='shield'|'bare'|'dual';
/** V0.28.0 盾牌／單手武器的加成參數；其他裝備回傳 null。 */
export function shieldBonus(item:Equipment,grip:OneHandGrip='shield'){
 if(isShieldGear(item))return shieldRules.shield;
 if(isOneHandedGear(item)&&grip!=='dual')return grip==='bare'?shieldRules.oneHandWithoutShield:shieldRules.oneHandWithShield;
 return null;
}
/** 詞綴（隨機詞綴、額外難度詞綴）倍率：雙手武器 ×2；盾牌 ×1.5；單手武器不拿盾 ×1.5。 */
export const gearAffixMultiplier=(item:Equipment,grip:OneHandGrip='shield')=>isTwoHandedGear(item)?twoHanded.affixMultiplier:shieldBonus(item,grip)?.affixMultiplier??1;
/** V0.27.0 起樂器、鞭子的基本攻擊權重與弓相同；legacy=true 取更新前的權重。 */
export function equipmentBaseValues(item:Equipment,option:GearTierOption,quality=0,legacy=false,upgrade=1,wholeMultiplier?:number,preciseAttack=false):EquipmentBaseValues|null{
 const r=gearRecord(item);if(!r)return null;
 if(r.starter)return {atk:0,matk:0,def:0};
 const t=option.tier;
 const tier=(option.raid||option.enhanced)?Math.min(11,gearEffectiveTier(option)):Math.min(t>8?10:t>3?8:3,t+(r.secret?1:0));
 const mult=wholeMultiplier??gearDifficultyMultiplier(option);
 if(!Number.isFinite(mult)||mult<=0)return null;
 if(r.slot!=='weapon')return {atk:0,matk:0,def:Math.round((defense[r.slot]??0)*tier*mult*upgrade*10)/10};
 const weight=(legacy?undefined:(twoHanded.weaponWeight as Record<string,number>)[r.weaponType??''])??weaponWeights[r.weaponType??'']??(!r.weaponType&&item.jobs.includes('taekwon')?.8:.15);
 const [low,high]=data.weaponRange;
 const raw=(low+(high-low)*weight)*Math.pow(data.weaponGrowth,tier-1)*(data.qualityBase[quality]??1)*upgrade;
 const magic=r.weaponType==='롯드'||r.weaponType==='책';
 const attack=(value:number)=>preciseAttack?value:Math.round(value);
 return {atk:attack(raw*(magic?data.weaponMagicRatio:1)*mult),matk:magic||r.magicBase?attack(raw*mult):0,def:0};
}
export function equipmentBaseStats(item:Equipment,option:GearTierOption,quality=0,upgrade=1,wholeMultiplier?:number,preciseAttack=false):string[]{
 const r=gearRecord(item);if(!r||r.starter)return [];
 const v=equipmentBaseValues(item,option,quality,false,upgrade,wholeMultiplier,preciseAttack);if(!v)return [];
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
export function equipmentAffixChoices(item:Equipment,option?:GearTierOption,grip:OneHandGrip='shield',affixMultiplier=gearAffixMultiplier(item,grip),wholeMultiplier?:number){
 const r=gearRecord(item);if(!r||r.starter)return [];
 const tier=option?gearEffectiveTier(option):undefined,mult=wholeMultiplier??gearDifficultyMultiplier(option);
 const groups=[
  {label:'能力值',keys:primaryKeys},
  {label:'攻擊類',keys:[...GEAR_DIFFICULTY_SOURCE.ordinaryAffix.attack,...(canPierce(r)?['pierce']:[])]},
  {label:'防禦類',keys:GEAR_DIFFICULTY_SOURCE.ordinaryAffix.defense},
 ];
 return groups.map(({label,keys})=>({
  label,
  choices:keys.map(key=>{
   const unit=labels[key]?.[1]??'';
   const raw=tier===undefined?undefined:scaledValue(key,(isPrimary(key)?1:ordinaryBase[key])*tier*affixMultiplier,mult);
   const value=raw===undefined?'':number(unit==='%'||pointKeys.has(key)?raw*100:raw);
   return {key,name:statName(key),value,unit};
  }),
 }));
}

export function equipmentAffixPools(item:Equipment,option?:GearTierOption,grip:OneHandGrip='shield'){
 const groups=equipmentAffixChoices(item,option,grip);
 if(!groups.length)return null;
 const lines=({choices}:(typeof groups)[number])=>choices.map(({name,value,unit})=>value===''?name:name+' +'+value+unit);
 return {attributes:lines(groups[0]),offensive:lines(groups[1]),defensive:lines(groups[2])};
}
export interface DifficultyAffix {
 key:string;stat:string;name:string;rawValue:number|null;displayValue:string|null;label:string;group:'主屬性'|'攻擊'|'防禦'
}

export function difficultyAffixValue(key:string,tier:number,difficulty:(typeof GEAR_DIFFICULTIES)[number],twoHand=1,baseOverride?:number){
 const base=baseOverride??(isPrimary(key)?1:ordinaryBase[key]);
 if(base===undefined||!Number.isFinite(base)||base<0)return {rawValue:null,displayValue:null};
 const value=(tier+1)*difficulty.affixMultiplier*base;
 const rawValue=isPrimary(key)?Math.max(1,Math.round(value)):key==='hp'?Math.round(value):Number(value.toFixed(4));
 return {rawValue,displayValue:formatEffectValue(key,scaledValue(key,rawValue*twoHand,difficulty.multiplier))};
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
export function difficultyAffixOptions(item:Equipment,option?:GearTierOption,grip:OneHandGrip='shield',affixMultiplier=gearAffixMultiplier(item,grip),coefficients?:{multiplier:number;affixMultiplier:number}):DifficultyAffix[]{
 const r=gearRecord(item),base=option?.raid?raidGearDifficulty(option.difficulty):undefined,d=base&&coefficients?{...base,...coefficients}:base;
 if(!r||r.starter||!option||!d)return [];
 const make=(key:string,group:DifficultyAffix['group']):DifficultyAffix=>{
  const name=statName(key);
  const values=difficultyAffixValue(key,option.tier,d,affixMultiplier);
  const label=values.displayValue===null?name+'（基礎數值待核實）':name+' '+values.displayValue;
  return {key,stat:equipmentStatId(key),name,group,label,...values};
 };
 return [...primaryKeys.map(k=>make(k,'主屬性')),make('crit','攻擊'),make('critDmg','攻擊'),make('area','攻擊'),...(canPierce(r)?[make('pierce','攻擊')]:[]),
  ...GEAR_DIFFICULTY_SOURCE.ordinaryAffix.defense.map(k=>make(k,'防禦'))];
}
/** 裝備的固定詞綴（規則資料 records[id].fixed）。給定版本時依 Tier／難度算出數值；多個版本列出最小～最大；沒有版本資訊只給屬性名，不推定數值。 */
export interface FixedAffix{key:string;stat:string;name:string;value:string|null}
export function fixedAffixes(item:Equipment,options:readonly GearTierOption[]=[]):FixedAffix[]{
 const record=gearRecord(item);
 if(!record)return [];
 return record.fixed.map(key=>{
  const values=[...new Set(options.map(option=>scaledValue(key,fixedValues[key]*gearEffectiveTier(option),gearDifficultyMultiplier(option))))].sort((a,b)=>a-b);
  const value=!values.length?null:values.length===1?formatEffectValue(key,values[0])
   :formatEffectValue(key,values[0])+'～'+formatEffectValue(key,values[values.length-1]).replace(/^\+/,'');
  return {key,stat:equipmentStatId(key),name:statName(key),value};
 });
}
/** 固定詞綴以外的效果名稱（目錄附加效果與 ATK／MATK／DEF 類別），列表灰字用，避免與固定詞綴膠囊重複。 */
export function equipmentOtherEffects(item:Equipment):string[]{
 const fixed=new Set(fixedAffixes(item).map(affix=>affix.name));
 return equipmentSearchEffects(item).filter(line=>!fixed.has(line));
}
