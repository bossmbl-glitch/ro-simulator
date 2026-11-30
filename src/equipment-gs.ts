import type {Equipment} from './types.ts';
import data from './data/hans-equipment-rules.json' with {type:'json'};
import {equipmentBaseValues,gearRecord} from './equipment-stats.ts';
import type {GearTierOption} from './tier.ts';

/**
 * 裝備基礎 GS（試算）。依 HANS V0.17.3 客戶端 OC／PC／RC 公式：
 * GS = round(ATK×權重 + MATK×權重 + DEF×LC + 固定效果換算 + 3×Tier×(1+0.25×品質))。
 * 不含隨機詞綴、精煉、升星、卡片與刻印。權重依職業類型（Bk 與 CC）。
 */
export type GsClass='melee'|'ranged'|'magic';
export const GS_CLASSES:ReadonlyArray<readonly [GsClass,string]>=[['melee','近戰物理'],['ranged','遠距物理'],['magic','魔法']];
const BASE:Record<string,number>={damageMult:250,speedMult:120,areaMult:100,extraProjectiles:30,armor:4,damageReduction:250,maxHp:.25,maxHpPct:180,regen:12,
 discovery:80,dotDmg:80,critChance:150,pierceChance:60,critMult:50,doubleChance:150,flee:220,expMult:60,zenyMult:30,potionMult:20,bossUndeadMult:70,
 lowHpDamage:40,stunChance:120,castHaste:60,haste:250,atk:.3,matk:.3,str:1,agi:1.5,vit:1.5,int:1,dex:1.5,luk:1.5};
const CLASS:Record<GsClass,Record<string,number>>={
 melee:{atk:1.2,str:3,dex:1.5,reachMult:80,critChance:180,castHaste:40},
 ranged:{atk:1.2,dex:3,str:1,projSpeedMult:40,extraProjectiles:50,critChance:180,pierceChance:150,castHaste:40},
 magic:{matk:1.2,int:3,dex:2.5,atk:.2,str:.3,castHaste:180,critChance:180,doubleChance:40},
};
/** DEF 每點的換算：damageReduction 權重 × (DEF 21 與 20 的減傷差)，DEF 減傷 = DEF÷(DEF+80)。 */
const DEF_WEIGHT=250*(21/101-20/100);
const TIER_FLAT=3,QUALITY_STEP=.25;
const fixedValues:Record<string,number>=data.fixedValues;
const FIXED_STAT:Record<string,string>={str:'str',agi:'agi',vit:'vit',int:'int',dex:'dex',luk:'luk',crit:'critChance',flee:'flee',cd:'haste',spd:'speedMult',area:'areaMult',cast:'castHaste'};
const LABEL_STAT:Record<string,string>={'傷害':'damageMult','爆擊率':'critChance','暴擊率':'critChance','護甲':'armor','HP':'maxHp','急速':'haste','範圍':'areaMult',
 '對頭目與不死系傷害':'bossUndeadMult','移動速度':'speedMult','投射物飛行速度':'projSpeedMult','Flee（迴避）':'flee','閃避':'flee','HP 回復':'regen','傷害減免':'damageReduction',
 'EXP 獲得':'expMult','Zeny 獲得':'zenyMult','雙倍投擲':'doubleChance','暈眩機率':'stunChance','額外投射物':'extraProjectiles','低 HP 時傷害':'lowHpDamage',
 '肉類回復量':'potionMult','施法急速':'castHaste','持續傷害':'dotDmg','最大 HP':'maxHpPct'};
const weight=(cls:GsClass,stat:string)=>({...BASE,...CLASS[cls]})[stat]??0;
/** 詞條速查用：每 +1 點（百分比詞條為每 +1%）的 GS 分數。 */
export const gsPerUnit=(cls:GsClass,stat:string)=>{const option=GS_EFFECT_OPTIONS.find(x=>x.id===stat);return weight(cls,stat)/(option?.unit==='pct'?100:1);};

export interface EquipmentBaseGs{values:Record<GsClass,number>;partial:boolean}
export function equipmentBaseGs(item:Equipment,option:GearTierOption,quality=0):EquipmentBaseGs|null{
 const record=gearRecord(item),base=equipmentBaseValues(item,option,quality);
 if(!record||!base)return null;
 const factor=option.tier+(option.raid?1:0);
 let partial=false;
 const deltas:Array<[string,number]>=[];
 for(const text of item.bonuses){
  const m=/^(.+?) ([+-])([\d.]+)(%| HP\/s)?$/.exec(text);
  const stat=m&&LABEL_STAT[m[1]];
  if(!m||!stat){partial=true;continue;}
  deltas.push([stat,(m[2]==='-'?-1:1)*Number(m[3])/(m[4]==='%'?100:1)]);
 }
 for(const key of record.fixed)deltas.push([FIXED_STAT[key],fixedValues[key]*factor]);
 const flat=record.starter?0:TIER_FLAT*factor*(1+QUALITY_STEP*quality);
 const values={} as Record<GsClass,number>;
 for(const [cls] of GS_CLASSES){
  const gear=weight(cls,'atk')*base.atk+weight(cls,'matk')*base.matk+DEF_WEIGHT*base.def;
  const effects=deltas.reduce((sum,[stat,value])=>sum+weight(cls,stat)*value,0);
  values[cls]=Math.max(0,Math.round(gear+effects+flat));
 }
 return {values,partial};
}

export interface GsEffectOption{id:string;label:string;unit:'flat'|'pct'}
export const GS_EFFECT_OPTIONS:ReadonlyArray<GsEffectOption>=[
 {id:'str',label:'STR',unit:'flat'},{id:'agi',label:'AGI',unit:'flat'},{id:'vit',label:'VIT',unit:'flat'},
 {id:'int',label:'INT',unit:'flat'},{id:'dex',label:'DEX',unit:'flat'},{id:'luk',label:'LUK',unit:'flat'},
 {id:'damageMult',label:'傷害',unit:'pct'},{id:'critChance',label:'暴擊率',unit:'pct'},{id:'critMult',label:'暴擊傷害',unit:'pct'},
 {id:'pierceChance',label:'穿透率',unit:'pct'},{id:'areaMult',label:'範圍',unit:'pct'},{id:'haste',label:'急速',unit:'pct'},
 {id:'castHaste',label:'施法急速',unit:'pct'},{id:'reachMult',label:'近戰距離',unit:'pct'},{id:'doubleChance',label:'雙倍投擲',unit:'pct'},
 {id:'bossUndeadMult',label:'對頭目與不死系傷害',unit:'pct'},{id:'dotDmg',label:'持續傷害',unit:'pct'},{id:'lowHpDamage',label:'低 HP 時傷害',unit:'pct'},
 {id:'stunChance',label:'暈眩機率',unit:'pct'},{id:'maxHp',label:'最大 HP',unit:'flat'},{id:'maxHpPct',label:'最大 HP %',unit:'pct'},
 {id:'armor',label:'護甲',unit:'flat'},{id:'flee',label:'閃避',unit:'pct'},{id:'damageReduction',label:'傷害減免',unit:'pct'},
 {id:'regen',label:'HP 回復（每秒）',unit:'flat'},{id:'speedMult',label:'移動速度',unit:'pct'},{id:'projSpeedMult',label:'投射物飛行速度',unit:'pct'},
 {id:'extraProjectiles',label:'額外投射物',unit:'flat'},{id:'expMult',label:'EXP 獲得',unit:'pct'},{id:'zenyMult',label:'Zeny 獲得',unit:'pct'},
 {id:'potionMult',label:'肉類回復量',unit:'pct'},{id:'skill',label:'技能傷害（你的職業會用這招才算）',unit:'pct'},
];
export interface GsEstimateInput{cls:GsClass;atk:number;matk:number;def:number;tier:number;quality:number;effects:Array<{stat:string;value:number}>}
export interface GsEstimate{total:number;parts:Array<{label:string;value:number}>}
const SKILL_AFFIX_WEIGHT=60;
/** 依輸入的基礎能力與每一行詞條，用同一組權重試算裝備 GS。 */
export function estimateGs(input:GsEstimateInput):GsEstimate{
 const parts:Array<{label:string;value:number}>=[];
 const base=weight(input.cls,'atk')*input.atk+weight(input.cls,'matk')*input.matk+DEF_WEIGHT*input.def;
 parts.push({label:'基礎 ATK／MATK／DEF',value:base});
 parts.push({label:'Tier 與品質固定分',value:TIER_FLAT*input.tier*(1+QUALITY_STEP*input.quality)});
 for(const {stat,value} of input.effects){
  const option=GS_EFFECT_OPTIONS.find(x=>x.id===stat);
  if(!option||!value)continue;
  const amount=option.unit==='pct'?value/100:value;
  parts.push({label:option.label+' '+(value>0?'+':'')+value+(option.unit==='pct'?'%':''),value:(stat==='skill'?SKILL_AFFIX_WEIGHT:weight(input.cls,stat))*amount});
 }
 return {total:Math.max(0,Math.round(parts.reduce((sum,x)=>sum+x.value,0))),parts};
}
