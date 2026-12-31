import type {Equipment,Stage} from './types.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {parts,characterCardMetrics,type CardOption} from './card-loadout.ts';
import {isTwoHandedGear,type OneHandGrip} from './equipment-stats.ts';
import {activeLoadoutGearSets,evaluateLoadoutGear,loadoutGearScores,totalGearMetrics,type LoadoutGear} from './loadout-equipment.ts';
import {projectedPanel,type StatPlan} from './loadout-attributes.ts';
import v0282 from './data/hans-v0282.json' with {type:'json'};
export type Equipped = Record<string,string|undefined>;
export type EquipmentGs = {base?:number;final?:number};
export type WeaponPlan = {
 off:'weapon'|'shield'; extra:Record<string,number>; selected:Equipped; locked:Record<string,boolean>; required?:Equipped;
 equipmentGs?:Record<string,EquipmentGs>; gearLoadout?:Record<string,LoadoutGear>;
};
export type WeaponPlans<T extends WeaponPlan=WeaponPlan> = {active:number; stored:(T|null)[]; scope?:'full-v1'; names?:string[]};
export const weaponPlanNames = ['方案 1','方案 2','方案 3','方案 4'] as const;
const emptyWeaponPlan:WeaponPlan = {off:'shield',extra:{},selected:{},locked:{}};
const isWeaponKey = (key:string)=>key==='main'||key.startsWith('main:')||key.startsWith('off:');
export const socketCaps = v0282.holePunch.maxSlots;
const weaponEntries = <T,>(entries:Record<string,T> = {})=>Object.fromEntries(Object.entries(entries).filter(([key])=>isWeaponKey(key)));
const withWeaponEntries = <T,>(entries:Record<string,T>,weapon?:Record<string,T>)=>({
 ...Object.fromEntries(Object.entries(entries).filter(([key])=>!isWeaponKey(key))),...weaponEntries(weapon),
});

/** Keep the old weapon-only switch untouched for pre-migration data. */
function legacySwitch(draft:WeaponPlan,plans:WeaponPlans,index:number){
 const {off,extra,selected,locked,required:requiredCards,equipmentGs,gearLoadout}=draft;
 const target=plans.stored[index]??emptyWeaponPlan;
  const stowed:WeaponPlan={
   off,extra:weaponEntries(extra),selected:weaponEntries(selected),locked:weaponEntries(locked),
   required:weaponEntries(requiredCards),equipmentGs:weaponEntries(equipmentGs),gearLoadout:weaponEntries(gearLoadout),
  };
 const next={
  off:target.off,extra:withWeaponEntries(extra,target.extra),selected:withWeaponEntries(selected,target.selected),
  locked:withWeaponEntries(locked,target.locked),required:withWeaponEntries(requiredCards??{},target.required),
  equipmentGs:withWeaponEntries(equipmentGs??{},target.equipmentGs),gearLoadout:withWeaponEntries(gearLoadout??{},target.gearLoadout),
 };
 return {next,plans:{active:index,stored:plans.stored.map((plan,slot)=>slot===plans.active?stowed:slot===index?null:plan)}};
}

function cleanScheme<T extends WeaponPlan>(draft:T):T{
 // No nested scheme collections in a slot, no shared references.
 const {weaponPlans:_ignored,...fields}=draft as T&{weaponPlans?:unknown};
 return structuredClone(fields) as T;
}
/** Freeze the old shared nonweapon state into each of the four independent
 * schemes; preserve per-weapon data exactly, including inactive grip sockets. */
export function migrateFullSchemes<T extends WeaponPlan>(draft:T,plans:WeaponPlans<T>):WeaponPlans<T>{
 if(plans.scope==='full-v1')return plans;
 return {scope:'full-v1',active:plans.active,names:plans.names??[...weaponPlanNames],stored:weaponPlanNames.map((_,i)=>
  i===plans.active?null:cleanScheme({...draft,...legacySwitch(draft,plans,i).next}))};
}
export function switchPlan<T extends WeaponPlan>(draft:T,plans:WeaponPlans<T>,index:number):{next:T;plans:WeaponPlans<T>}{
 if(!Number.isInteger(index)||index<0||index>=4)throw Error('Invalid scheme');
 if(index===plans.active)return {next:draft,plans};
 if(plans.scope!=='full-v1'){
  const switched=legacySwitch(draft,plans,index);
  return {next:{...draft,...switched.next},plans:switched.plans as WeaponPlans<T>};
 }
 // New unused scheme starts as a clone of the live configuration.
 return {next:cleanScheme(plans.stored[index]??draft),plans:{...plans,active:index,
  stored:plans.stored.map((plan,i)=>i===plans.active?cleanScheme(draft):i===index?null:plan)}};
}
export function copyScheme<T extends WeaponPlan>(draft:T,plans:WeaponPlans<T>,target:number):WeaponPlans<T>{
 if(plans.scope!=='full-v1'||!Number.isInteger(target)||target<0||target>=4||target===plans.active)
  throw Error('Invalid scheme copy');
 return {...plans,stored:plans.stored.map((plan,i)=>i===target?cleanScheme(draft):plan)};
}
/** Explicit reset of the active complete scheme. All inactive slots and saved names remain untouched. */
export function clearActiveScheme<T extends WeaponPlan>(draft:T,plans:WeaponPlans<T>,blank:T):{next:T;plans:WeaponPlans<T>}{
 const full=migrateFullSchemes(draft,plans);
 return {next:cleanScheme(blank),plans:{...full,stored:full.stored.map((slot,index)=>index===full.active?null:slot)}};
}
export function weaponCandidates<T extends WeaponPlan>(draft:T,plans:WeaponPlans<T>){
 return weaponPlanNames.map((_,index)=>index===plans.active?draft:plans.stored[index]?switchPlan(draft,plans,index).next:null);
}

export function socketLayout(draft:Pick<WeaponPlan,'off'|'extra'>,twoHandedMain:boolean) {
 return parts.map(([id,label,baseType]) => {
  const type = id === 'off' ? draft.off : baseType;
  const partKey = id === 'off' ? id + ':' + draft.off : id;
  const base = type === 'weapon' ? 4 : 2;
  const name = id === 'off' ? '副手・' + (type === 'weapon' ? '武器' : '盾牌') : label;
  const blocked = id==='off'&&twoHandedMain;
  const max = blocked ? 0 : type==='weapon' ? twoHandedMain ? socketCaps.twoHand : socketCaps.oneHand :
   type==='shield' ? socketCaps.shield : socketCaps.other;
  const extra = blocked ? 0 : Math.min(draft.extra[partKey] ?? 0,max-base);
  const holes=Array.from({length:blocked ? 0 : base+extra},(_,index) =>
   ({id:partKey+':'+index,part:id,type,partKey,base,name,index}));
  return {id,label:name,type,partKey,base,max,extra,blocked,holes};
 });
}

export function resolveEquipment(draft:WeaponPlan,gearItems:Map<number,Equipment>,byKey:Map<string,CardOption>,
 stages:Map<string,Stage>,gearClass:'magic'|'ranged'|'melee',latestMechanics?:ReleaseBundle){
 const {gearLoadout={},equipmentGs={},selected,required:requiredCards={},locked,off}=draft;
 const mainGear = gearItems.get(gearLoadout.main?.itemId ?? -1);
 const twoHandedMain = !!mainGear && isTwoHandedGear(mainGear);
 const socketParts = socketLayout(draft,twoHandedMain);
 const selectedSlots = socketParts.flatMap(part=>part.holes).map(hole => {
  const current = byKey.get(selected[hole.id] ?? '') ?? null;
  const required = byKey.get(requiredCards[hole.id] ?? '');
  // A locked, explicitly specified card is fixed by the solver's required assignment.
  const isLocked = !!locked[hole.id];
  return {...hole,current,required,copyLimitExempt:isLocked,locked:isLocked && (!required || required.key === current?.key)};
 });
 const layout = socketParts.map(part=>({...part,holes:selectedSlots.filter(hole=>hole.part===part.id)}));
 const equipmentCount=layout.filter(part=>!part.blocked).length;
 const grip:OneHandGrip = !twoHandedMain&&gearLoadout['off:'+off] ? off==='shield' ? 'shield' : 'dual' : 'bare';
 const equippedGear = layout.map(part=>{
  const gear = part.blocked ? undefined : gearLoadout[part.partKey];
  const item = gearItems.get(gear?.itemId ?? -1);
  const result = item && gear ? evaluateLoadoutGear(item,gear,stages,gearClass,grip,undefined,latestMechanics) : null;
  const cardGs = part.holes.reduce((sum,hole)=>sum+(hole.current?.gs ?? 0),0);
  const gearScores = loadoutGearScores(result,gear?.actualGs,cardGs);
  const scores = item ? gearScores : part.blocked ? undefined : equipmentGs[part.partKey];
  return {...part,gear,item,result,cardGs,scores,gearScores};
 });
 const gsRules = new Map(equippedGear.map(part=>[part.partKey,part.result?.scoreRule]));
 const slots = selectedSlots.map(hole=>{
  const rule=gsRules.get(hole.partKey);
  return {...hole,socketIndex:hole.index,unopened:false,gsRule:rule?.kind==='normal' ? undefined : rule};
 });
 const itemEffects = equippedGear.flatMap(({result})=>result ? [result.effects] : []);
 const activeSets = activeLoadoutGearSets(equippedGear.flatMap(({item,result,partKey})=>
  item&&result?.version ? [{itemId:item.id,item,partKey,version:result.version}] : []),latestMechanics);
 const setEffects = activeSets.map(set=>set.effects);
 const gearTotals = totalGearMetrics([...itemEffects,...setEffects]);
 const gearSkillDamage = equippedGear.flatMap(({gear,item,result})=>{
  const affix=gear?.skillDamage;
  return item&&(!result?.manualOnly||!!result.version)&&affix?.bonus!==undefined ? [{id:affix.id,source:item.name,bonus:affix.bonus}] : [];
 });
 return {mainGear,twoHandedMain,layout,equipmentCount,grip,gsRules,equippedGear,slots,itemEffects,activeSets,setEffects,gearTotals,gearSkillDamage};
}

export function dummyInputs(resolved:ReturnType<typeof resolveEquipment>,plan:StatPlan,talents:ReadonlyMap<string,number>,job?:string,exactCardMetrics?:ReadonlyMap<string,number>){
 const {slots,gearTotals,gearSkillDamage}=resolved;
 const cards=slots.map(slot=>slot.current);
 const panel=projectedPanel(plan,exactCardMetrics??characterCardMetrics(cards),gearTotals,talents,job);
 const skillBonus=gearSkillDamage.filter(effect=>effect.id==='rolling_cutter').reduce((sum,effect)=>sum+effect.bonus,0)+(talents.get('skillDamage:rolling_cutter')??0);
 return {cards,panel,skillBonus};
}
