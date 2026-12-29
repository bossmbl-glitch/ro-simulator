import type {Equipment} from './types.ts';
import data from './data/hans-equipment-rules.json' with {type:'json'};
import {equipmentBaseValues,equipmentHpStat,gearRecord,equipmentStatId,isTwoHandedGear,shieldBonus,type OneHandGrip} from './equipment-stats.ts';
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

export interface EquipmentBaseGs{values:Record<GsClass,number>;partial:boolean}
export type EquipmentAdjustment={multiplier:number;affixes:string[];legacyAffixes?:string[]};
export type EquipmentGsRule =
 | {kind:'normal'; gear:number}
 | {kind:'twoHand'; legacy:number; gear:number}
 | {kind:'shieldBonus'; legacy:number; gear:number; cardMultiplier:number; gsMultiplier:number};
export function scoreEquipment(rule:EquipmentGsRule,cardGs:number):number {
 if(rule.kind==='normal')return rule.gear+cardGs;
 if(rule.kind==='twoHand')return Math.max(
  Math.round((rule.legacy+cardGs)*twoHanded.gs.legacy),
  Math.round(rule.gear*twoHanded.gs.next+cardGs*twoHanded.gs.legacy),
 );
 return Math.max(rule.legacy+cardGs,Math.round((rule.gear+cardGs*rule.cardMultiplier)*rule.gsMultiplier));
}
export const equipmentCardGs = (rule:EquipmentGsRule,cardGs:number)=>scoreEquipment(rule,cardGs)-scoreEquipment(rule,0);
export function equipmentCardGsBounds(rule:EquipmentGsRule,cardGs:number):[number,number] {
 if(rule.kind==='normal')return [cardGs,cardGs];
 if(rule.kind==='twoHand')return [Math.floor(cardGs*twoHanded.gs.legacy),Math.ceil(cardGs*twoHanded.gs.legacy)];
 const boosted=cardGs*rule.cardMultiplier*rule.gsMultiplier;
 return [Math.floor(Math.min(cardGs,boosted)),Math.ceil(Math.max(cardGs,boosted))];
}
/**
 * 雙手武器（V0.27.0）：額外難度詞綴 ×2、樂器與鞭子基本攻擊改用弓的權重；戰力取 max(更新前 ×1.75, 更新後 ×1.3)，不會低於更新前。
 * 公式照用戶端 or()：Math.max(round(舊×1.75), round(新×1.3))；這裡不含卡片。
 * 盾牌與單手武器（V0.28.0）見 shieldBonus()：盾牌與不拿盾的單手武器額外難度詞綴 ×1.5；盾牌與拿盾的單手武器戰力 ×1.11；取更新前與更新後較大者。
 */
export function equipmentBaseGs(item:Equipment,option:GearTierOption,quality=0,extra?:{stat:string;value:number},grip:OneHandGrip='shield',adjustment?:EquipmentAdjustment,wholeMultiplier?:number):EquipmentBaseGs|null{
 const result=equipmentGsRules(item,option,quality,extra,grip,adjustment,wholeMultiplier);
 if(!result)return null;
 return {
  values:Object.fromEntries(GS_CLASSES.map(([cls])=>[cls,scoreEquipment(result.rules[cls],0)])) as Record<GsClass,number>,
  partial:result.partial,
 };
}
export function equipmentGsRules(item:Equipment,option:GearTierOption,quality:number,extra:{stat:string;value:number}|undefined,grip:OneHandGrip,adjustment?:EquipmentAdjustment,wholeMultiplier?:number) {
 const next=equipmentBaseGsWith(item,option,quality,extra,false,undefined,adjustment,wholeMultiplier);
 if(!next)return null;
 const bonus=shieldBonus(item,grip);
 const twoHand=isTwoHandedGear(item);
 const legacy=bonus||twoHand ? equipmentBaseGsWith(item,option,quality,extra,true,undefined,adjustment,wholeMultiplier) : null;
 const boosted=bonus ? equipmentBaseGsWith(item,option,quality,extra,false,bonus.affixMultiplier,adjustment,wholeMultiplier) : next;
 const rules={} as Record<GsClass,EquipmentGsRule>;
 for(const [cls] of GS_CLASSES){
  rules[cls]=legacy&&boosted&&bonus ? {kind:'shieldBonus',legacy:legacy.values[cls],gear:boosted.values[cls],
   cardMultiplier:bonus.cardMultiplier,gsMultiplier:bonus.gsMultiplier}
   : legacy&&twoHand ? {kind:'twoHand',legacy:legacy.values[cls],gear:next.values[cls]}
   : {kind:'normal',gear:next.values[cls]};
 }
 return {rules,partial:next.partial};
}
export function equipmentBaseGsWith(item:Equipment,option:GearTierOption,quality:number,extra:{stat:string;value:number}|undefined,legacy:boolean,affixMultiplier?:number,adjustment?:EquipmentAdjustment,wholeMultiplier?:number):EquipmentBaseGs|null{
 const upgrade=adjustment?.multiplier ?? 1;
 const record=gearRecord(item),base=equipmentBaseValues(item,option,quality,legacy,upgrade,wholeMultiplier);
 if(!record||!base)return null;
 const factor=gearEffectiveTier(option);
 let partial=false;
 const deltas:Array<[string,number]>=[];
 for(const text of item.bonuses){
  const m=/^(.+?) ([+-])(\d+(?:\.\d+)?)(%| HP\/s)?$/.exec(text);
  const stat=m&&(equipmentHpStat(m[1],m[4])??LABEL_STAT[m[1]]);
  if(!m||!stat){partial=true;continue;}
  deltas.push([stat,(m[2]==='-'?-1:1)*Number(m[3])/(m[4]==='%'||POINT_STATS.has(stat)?100:1)]);
 }
 for(const key of record.fixed)deltas.push([equipmentStatId(key),fixedValues[key]*factor]);
 if(extra&&option.raid&&option.difficulty&&Number.isFinite(extra.value)&&extra.value>0)deltas.push([extra.stat,extra.value*(affixMultiplier??(!legacy&&isTwoHandedGear(item)?twoHanded.affixMultiplier:1))]);
 const multiplier=wholeMultiplier??gearDifficultyMultiplier(option);
 const flat=record.starter?0:TIER_FLAT*factor*(1+QUALITY_STEP*quality);
 const affixes:Array<[string,number]>=[];
 for(const text of (legacy ? adjustment?.legacyAffixes ?? adjustment?.affixes : adjustment?.affixes) ?? []){
  const match=/^(.+?) ([+-])(\d+(?:\.\d+)?)(%| HP\/s)?$/.exec(text);
  const stat=match&&(equipmentHpStat(match[1],match[4])??LABEL_STAT[match[1]]);
  if(!match||!stat||!Number.isFinite(Number(match[3]))){partial=true;continue;}
  affixes.push([stat,(match[2]==='-'?-1:1)*Number(match[3])/(match[4]==='%'||POINT_STATS.has(stat)?100:1)]);
 }
 const values={} as Record<GsClass,number>;
 for(const [cls] of GS_CLASSES){
  const gear=weight(cls,'atk')*base.atk+weight(cls,'matk')*base.matk+DEF_WEIGHT*base.def;
  const effects=deltas.reduce((sum,[stat,value])=>sum+weight(cls,stat)*(PRIMARY.has(stat)?Math.round(value):value),0)*multiplier;
  const affixGs=affixes.reduce((sum,[stat,value])=>sum+weight(cls,stat)*value,0);
  values[cls]=Math.max(0,Math.round(gear+(effects+affixGs)*upgrade+flat));
 }
 return {values,partial};
}
