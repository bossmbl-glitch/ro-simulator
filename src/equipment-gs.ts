import type {Equipment} from './types.ts';
import data from './data/hans-equipment-rules.json' with {type:'json'};
import {equipmentBaseValues,gearRecord,equipmentStatId,isTwoHandedGear,shieldBonus,type OneHandGrip} from './equipment-stats.ts';
import twoHanded from './data/hans-two-handed.json' with {type:'json'};
import {GEAR_DIFFICULTY_SOURCE,gearDifficultyMultiplier,gearEffectiveTier} from './equipment-difficulty.ts';
import type {GearTierOption} from './tier.ts';

/**
 * 裝備基礎 GS（試算）。依 HANS V0.21.0 客戶端 OC／PC／RC 公式：
 * GS = round(難度調整後基礎能力換算 + 原始詞綴 GS×整件倍率 + 3×有效Tier×(1+0.25×品質))。
 * 副本有效 Tier 為顯示 Tier+1；額外詞綴選填。不含其他隨機詞綴、精煉、升星、卡片與刻印。
 */
export type GsClass='melee'|'ranged'|'magic';
export const GS_CLASSES:ReadonlyArray<readonly [GsClass,string]>=[['melee','近戰物理'],['ranged','遠距物理'],['magic','魔法']];
const BASE:Record<string,number>={...GEAR_DIFFICULTY_SOURCE.gs.base,...GEAR_DIFFICULTY_SOURCE.gs.relative};
const CLASS:Record<GsClass,Record<string,number>>=GEAR_DIFFICULTY_SOURCE.gs.classes;
/** DEF 每點的換算：damageReduction 權重 × (DEF 21 與 20 的減傷差)，DEF 減傷 = DEF÷(DEF+80)。 */
const DEF_WEIGHT=250*(21/101-20/100);
const TIER_FLAT=3,QUALITY_STEP=.25;
const fixedValues:Record<string,number>=data.fixedValues;
const PRIMARY=new Set(['str','agi','vit','int','dex','luk']);
const LABEL_STAT:Record<string,string>={'傷害':'damageMult','爆擊率':'critChance','暴擊率':'critChance','護甲':'armor','HP':'maxHp','急速':'haste','範圍':'areaMult',
 '對頭目與不死系傷害':'bossUndeadMult','移動速度':'speedMult','投射物飛行速度':'projSpeedMult','Flee（迴避）':'flee','閃避':'flee','HP 回復':'regen','傷害減免':'damageReduction',
 'EXP 獲得':'expMult','Zeny 獲得':'zenyMult','雙倍投擲':'doubleChance','暈眩機率':'stunChance','額外投射物':'extraProjectiles','低 HP 時傷害':'lowHpDamage',
 '肉類回復量':'potionMult','詠唱速度':'castHaste','施法急速':'castHaste','持續傷害':'dotDmg','最大 HP':'maxHpPct','拾取範圍':'pickupRadius','暴擊傷害':'critMult','對頭目與菁英怪傷害':'bossEliteMult','近戰距離':'reachMult','穿透率':'pierceChance','STR':'str','AGI':'agi','VIT':'vit','INT':'int','DEX':'dex','LUK':'luk'};
const POINT_STATS=new Set(['haste','castHaste']);
const weight=(cls:GsClass,stat:string)=>({...BASE,...CLASS[cls]})[stat]??0;
/** 詞條速查用：每 +1 點（百分比與點數曲線詞條皆對齊每 +1 顯示單位）的 GS 分數。 */
export const gsPerUnit=(cls:GsClass,stat:string)=>{const option=GS_EFFECT_OPTIONS.find(x=>x.id===stat);return weight(cls,stat)/(option?.unit==='pct'||option?.unit==='points'?100:1);};

export interface EquipmentBaseGs{values:Record<GsClass,number>;partial:boolean}
/**
 * 雙手武器（V0.27.0）：額外難度詞綴 ×2、樂器與鞭子基本攻擊改用弓的權重；戰力取 max(更新前 ×1.75, 更新後 ×1.3)，不會低於更新前。
 * 公式照用戶端 or()：Math.max(round(舊×1.75), round(新×1.3))；這裡不含卡片。
 * 盾牌與單手武器（V0.28.0）見 shieldBonus()：盾牌與不拿盾的單手武器額外難度詞綴 ×1.5；盾牌與拿盾的單手武器戰力 ×1.11；取更新前與更新後較大者。
 */
export function equipmentBaseGs(item:Equipment,option:GearTierOption,quality=0,extra?:{stat:string;value:number},grip:OneHandGrip='shield'):EquipmentBaseGs|null{
 const next=equipmentBaseGsWith(item,option,quality,extra,false);
 if(!next)return next;
 const bonus=shieldBonus(item,grip);
 if(bonus){
  // V0.28.0 盾牌／單手武器（用戶端 RO_SHB.or）：max(更新前, round(詞綴×k 後的分數×gk))；這裡不含卡片。
  const legacy=equipmentBaseGsWith(item,option,quality,extra,true,1),boosted=equipmentBaseGsWith(item,option,quality,extra,false,bonus.affixMultiplier);
  if(!legacy||!boosted)return next;
  const values={} as Record<GsClass,number>;
  for(const [cls] of GS_CLASSES)values[cls]=Math.max(legacy.values[cls],Math.round(boosted.values[cls]*bonus.gsMultiplier));
  return {values,partial:next.partial};
 }
 if(!isTwoHandedGear(item))return next;
 const legacy=equipmentBaseGsWith(item,option,quality,extra,true);
 if(!legacy)return next;
 const values={} as Record<GsClass,number>;
 for(const [cls] of GS_CLASSES)values[cls]=Math.max(Math.round(legacy.values[cls]*twoHanded.gs.legacy),Math.round(next.values[cls]*twoHanded.gs.next));
 return {values,partial:next.partial};
}
export function equipmentBaseGsWith(item:Equipment,option:GearTierOption,quality:number,extra:{stat:string;value:number}|undefined,legacy:boolean,affixMultiplier?:number):EquipmentBaseGs|null{
 const record=gearRecord(item),base=equipmentBaseValues(item,option,quality,legacy);
 if(!record||!base)return null;
 const factor=gearEffectiveTier(option);
 let partial=false;
 const deltas:Array<[string,number]>=[];
 for(const text of item.bonuses){
  const m=/^(.+?) ([+-])([\d.]+)(%| HP\/s)?$/.exec(text);
  const stat=m&&LABEL_STAT[m[1]];
  if(!m||!stat){partial=true;continue;}
  deltas.push([stat,(m[2]==='-'?-1:1)*Number(m[3])/(m[4]==='%'||POINT_STATS.has(stat)?100:1)]);
 }
 for(const key of record.fixed)deltas.push([equipmentStatId(key),fixedValues[key]*factor]);
 if(extra&&option.raid&&option.difficulty&&Number.isFinite(extra.value)&&extra.value>0)deltas.push([extra.stat,extra.value*(affixMultiplier??(!legacy&&isTwoHandedGear(item)?twoHanded.affixMultiplier:1))]);
 const multiplier=gearDifficultyMultiplier(option);
 const flat=record.starter?0:TIER_FLAT*factor*(1+QUALITY_STEP*quality);
 const values={} as Record<GsClass,number>;
 for(const [cls] of GS_CLASSES){
  const gear=weight(cls,'atk')*base.atk+weight(cls,'matk')*base.matk+DEF_WEIGHT*base.def;
  const effects=deltas.reduce((sum,[stat,value])=>sum+weight(cls,stat)*(PRIMARY.has(stat)?Math.round(value):value),0)*multiplier;
  values[cls]=Math.max(0,Math.round(gear+effects+flat));
 }
 return {values,partial};
}

export interface GsEffectOption{id:string;label:string;unit:'flat'|'pct'|'points'}
export const GS_EFFECT_OPTIONS:ReadonlyArray<GsEffectOption>=[
 {id:'str',label:'STR',unit:'flat'},{id:'agi',label:'AGI',unit:'flat'},{id:'vit',label:'VIT',unit:'flat'},
 {id:'int',label:'INT',unit:'flat'},{id:'dex',label:'DEX',unit:'flat'},{id:'luk',label:'LUK',unit:'flat'},
 {id:'damageMult',label:'傷害',unit:'pct'},{id:'critChance',label:'暴擊率',unit:'pct'},{id:'critMult',label:'暴擊傷害',unit:'pct'},
 {id:'pierceChance',label:'穿透率',unit:'pct'},{id:'areaMult',label:'範圍',unit:'pct'},{id:'haste',label:'急速',unit:'points'},
 {id:'castHaste',label:'詠唱速度',unit:'points'},{id:'reachMult',label:'近戰距離',unit:'pct'},{id:'doubleChance',label:'雙倍投擲',unit:'pct'},
 {id:'bossUndeadMult',label:'對頭目與不死系傷害',unit:'pct'},{id:'bossEliteMult',label:'對頭目與菁英怪傷害',unit:'pct'},{id:'pickupRadius',label:'拾取範圍',unit:'pct'},{id:'dotDmg',label:'持續傷害',unit:'pct'},{id:'lowHpDamage',label:'低 HP 時傷害',unit:'pct'},
 {id:'stunChance',label:'暈眩機率',unit:'pct'},{id:'maxHp',label:'最大 HP',unit:'flat'},{id:'maxHpPct',label:'最大 HP %',unit:'pct'},
 {id:'armor',label:'護甲',unit:'flat'},{id:'flee',label:'閃避',unit:'pct'},{id:'damageReduction',label:'傷害減免',unit:'pct'},
 {id:'regen',label:'HP 回復（每秒）',unit:'flat'},{id:'speedMult',label:'移動速度',unit:'pct'},{id:'projSpeedMult',label:'投射物飛行速度',unit:'pct'},
 {id:'extraProjectiles',label:'額外投射物',unit:'flat'},{id:'expMult',label:'EXP 獲得',unit:'pct'},{id:'zenyMult',label:'Zeny 獲得',unit:'pct'},
 {id:'potionMult',label:'肉類回復量',unit:'pct'},{id:'skill',label:'技能傷害（你的職業會用這招才算）',unit:'pct'},
];
export interface GsEstimateInput{cls:GsClass;atk:number;matk:number;def:number;tier:number;quality:number;raid?:boolean;effects:Array<{stat:string;value:number}>}
export interface GsEstimate{total:number;parts:Array<{label:string;value:number}>}
const SKILL_AFFIX_WEIGHT=60;
/** 依輸入的基礎能力與每一行詞條，用同一組權重試算裝備 GS。 */
export function estimateGs(input:GsEstimateInput):GsEstimate{
 const parts:Array<{label:string;value:number}>=[];
 const base=weight(input.cls,'atk')*input.atk+weight(input.cls,'matk')*input.matk+DEF_WEIGHT*input.def;
 parts.push({label:'基礎 ATK／MATK／DEF',value:base});
 parts.push({label:'Tier 與品質固定分',value:TIER_FLAT*(input.tier+(input.raid?1:0))*(1+QUALITY_STEP*input.quality)});
 for(const {stat,value} of input.effects){
  const option=GS_EFFECT_OPTIONS.find(x=>x.id===stat);
  if(!option||!value)continue;
  const amount=option.unit==='pct'||option.unit==='points'?value/100:value;
  parts.push({label:option.label+' '+(value>0?'+':'')+value+(option.unit==='pct'?'%':''),value:(stat==='skill'?SKILL_AFFIX_WEIGHT:weight(input.cls,stat))*amount});
 }
 return {total:Math.max(0,Math.round(parts.reduce((sum,x)=>sum+x.value,0))),parts};
}
