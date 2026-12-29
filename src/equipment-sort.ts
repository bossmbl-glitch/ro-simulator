import {equipmentBaseGs,type GsClass} from './equipment-gs.ts';
import {equipmentBaseStats,fixedEquipmentEffects,gearRecord} from './equipment-stats.ts';
import {gearVersionKey,raidGearDifficulty} from './equipment-difficulty.ts';
import {totalGearMetrics} from './loadout-equipment.ts';
import type {Equipment} from './types.ts';
import type {GearTierOption} from './tier.ts';

export const GEAR_SORTS=[['catalog','原圖鑑順序'],['gs-desc','本體 GS 高→低'],['gs-asc','本體 GS 低→高'],['attr-desc','比較屬性 高→低'],['attr-asc','比較屬性 低→高']] as const;
export type GearSort=typeof GEAR_SORTS[number][0];
export const parseGearSort=(value:string|null):GearSort=>GEAR_SORTS.find(([id])=>id===value)?.[0]??'catalog';
export const GEAR_ATTRIBUTES=[
 ['','不指定比較屬性'],['str','STR'],['agi','AGI'],['vit','VIT'],['int','INT'],['dex','DEX'],['luk','LUK'],
 ['atk','ATK'],['matk','MATK'],['def','DEF'],['maxHp','HP（點）'],['maxHpPct%','最大 HP（%）'],['armor','護甲'],
 ['haste','急速'],['castHaste','詠唱速度'],['critChance%','暴擊率（%）'],['critMult%','暴擊傷害（%）'],
 ['damageMult%','傷害（%）'],['bossUndeadMult%','頭目與不死傷害（%）'],['bossEliteMult%','頭目與菁英傷害（%）'],
 ['dotDmg%','持續傷害（%）'],['lowHpDamage%','低 HP 時傷害（%）'],['doubleChance%','雙重施放（%）'],
 ['areaMult%','範圍（%）'],['reachMult%','近戰距離（%）'],['projSpeedMult%','投射物速度（%）'],
 ['pierceChance%','穿透率（%）'],['stunChance%','暈眩率（%）'],['flee%','閃避（%）'],['damageReduction%','減傷（%）'],
 ['regen HP/s','HP 回復（HP/s）'],['speedMult%','移動速度（%）'],['potionMult%','藥水回復（%）'],
 ['pickupRadius%','拾取範圍（%）'],['expMult%','EXP（%）'],['zenyMult%','Zeny（%）']
] as const;
export const parseGearAttribute=(value:string|null):string=>GEAR_ATTRIBUTES.find(([id])=>id===value)?.[0]??'';
export const parseGearClass=(value:string|null):GsClass=>value==='ranged'||value==='magic'?value:'melee';
export const gearThreshold=(value:string|null,nonNegative=false):number|null=>{
 if(!value?.trim()||!Number.isFinite(Number(value))||(nonNegative&&Number(value)<0))return null;
 return Number(value);
};
type RankingOptions={sort:GearSort;gsClass:GsClass;attribute:string;minGs:number|null;minAttribute:number|null};
export type GearRanking={item:Equipment;version:GearTierOption|null;gs:number|null;attribute:number|null};
const nullsLast=(a:number|null,b:number|null,asc=false)=>a===null||b===null?Number(a===null)-Number(b===null):asc?a-b:b-a;
const known=(value:number|null,threshold:number|null)=>threshold===null||(value!==null&&value>=threshold);

export const GEAR_RANK_QUALITY=4;
export function gearVersionRank(item:Equipment,version:GearTierOption,options:Pick<RankingOptions,'gsClass'|'attribute'>):GearRanking {
 // Only existing official-source versions and existing current model formulas.
 // Never default a missing raid difficulty to a 1x multiplier.
 const valid=!!gearRecord(item)&&!version.enhanced&&(!version.raid||version.difficulty===undefined||!!raidGearDifficulty(version.difficulty));
 if(!valid)return {item,version,gs:null,attribute:null};
 const base=equipmentBaseGs(item,version,GEAR_RANK_QUALITY,undefined,'shield');
 // An incomplete model is not a comparable full GS or proof of a threshold.
 const gs=base&&!base.partial&&Number.isFinite(base.values[options.gsClass])?base.values[options.gsClass]:null;
 const metrics=options.attribute?totalGearMetrics([equipmentBaseStats(item,version,GEAR_RANK_QUALITY),fixedEquipmentEffects(item,version)]):null;
 const value=metrics?.get(options.attribute);
 return {item,version,gs,attribute:value!==undefined&&Number.isFinite(value)?value:null};
}

/** Filter each eligible version before grouping by item or name. Choose the best qualifying
 * version by the metric (even when the user sorts those representative values ascending). */
export function rankEquipment(items:readonly Equipment[],versionsFor:(item:Equipment)=>readonly GearTierOption[],options:RankingOptions):GearRanking[]{
 const byAttr=!!options.attribute&&(options.sort.startsWith('attr')||options.sort==='catalog'&&options.minGs===null);
 const asc=options.sort.endsWith('asc');
 const metric=(row:GearRanking)=>byAttr?row.attribute:row.gs;
 const rows=items.flatMap(item=>{
  const versions=versionsFor(item),candidates=versions.length?versions.map(version=>gearVersionRank(item,version,options)):[{item,version:null,gs:null,attribute:null}];
  const eligible=candidates.filter(row=>known(row.gs,options.minGs)&&known(row.attribute,options.attribute?options.minAttribute:null));
  if(!eligible.length)return [];
  eligible.sort((a,b)=>nullsLast(metric(a),metric(b))||nullsLast(a.gs,b.gs)||
   (a.version&&b.version?gearVersionKey(a.version).localeCompare(gearVersionKey(b.version)):0));
  return [eligible[0]];
 });
 if(options.sort!=='catalog')rows.sort((a,b)=>nullsLast(metric(a),metric(b),asc)||nullsLast(a.gs,b.gs)||a.item.id-b.item.id);
 return rows;
}
