import type {CardOption} from './card-loadout.ts';
import type {LatestRoleCardOptionsResult} from './latest-role-card-options.ts';
import {summarizeLatestRoleCards} from './latest-role-card-options.ts';
import {resolveEquipment,socketLayout,type WeaponPlan} from './weapon-plans.ts';
import {isTwoHandedGear} from './equipment-stats.ts';
import type {Equipment,Stage} from './types.ts';
import type {ReleaseBundle} from './game-release-data.ts';
export function projectLatestRoleCards(draft:WeaponPlan,table:LatestRoleCardOptionsResult,gearItems:Map<number,Equipment>,stages:Map<string,Stage>,gearClass:'magic'|'ranged'|'melee',legacy:ReadonlyMap<string,CardOption>=new Map(),latestMechanics?:ReleaseBundle){
 const byKey=new Map<string,CardOption>(table.status==='ready'?table.byKey:[]);
 // Slot legality depends only on grip, main-hand class and hole counts.
 // Do not evaluate all equipment/sets once just to discover those slots.
 const main=gearItems.get(draft.gearLoadout?.main?.itemId??-1);
 const holes=socketLayout(draft,!!main&&isTwoHandedGear(main)).flatMap(part=>part.holes);
 const project=(values:WeaponPlan['selected'])=>Object.fromEntries(holes.flatMap(s=>table.resolveSaved(values[s.id],s.type).status==='matched'?[[s.id,values[s.id]]]:[]));
 const resolved=resolveEquipment({...draft,selected:project(draft.selected),required:project(draft.required??{})},gearItems,byKey,stages,gearClass,latestMechanics);
 const summary=summarizeLatestRoleCards(table,resolved.slots.map(s=>({...s,key:draft.selected[s.id]})));
 const missingParts=new Set(summary.rows.flatMap(r=>r.result.status==='unknown'||r.result.status==='matched'&&r.result.option.gs===null?[r.slot.partKey]:[]));
 const recordedPartGs=new Map(resolved.equippedGear.flatMap(p=>{const n=p.gear?.actualGs?.final??draft.equipmentGs?.[p.partKey]?.final;return n===undefined?[]:[[p.partKey,n] as const];}));
 const selected=summary.rows.flatMap(r=>r.result.status==='matched'?[r.result.option]:[]);
 const sameStatic=(c:CardOption,o:CardOption)=>c.metrics.size===o.metrics.size&&[...c.metrics].every(([k,v])=>o.metrics.has(k)&&Math.abs(v-o.metrics.get(k)!)<=.005000001)&&Math.abs(c.passiveLifesteal-o.passiveLifesteal)<=1e-8&&Math.abs(c.conditionalLowHpBonus-o.conditionalLowHpBonus)<=1e-8;
 const directReady=table.status==='ready'&&summary.unresolvedCount===0&&selected.every(c=>c.metricUnknown.length===0);
 const staticCompatible=summary.statInputsKnown&&selected.every(c=>{const o=legacy.get(c.key);return !!o&&sameStatic(c,o)});
 const damageReady=staticCompatible&&selected.every(c=>{const o=legacy.get(c.key)!;return c.effectStatus==='no-registration'&&!c.special.length&&!o.special.length&&!o.abilityDamage.size});
 const gsCompatible=summary.totalGs!==null&&selected.every(c=>c.gs===legacy.get(c.key)?.gs);
 return {resolved,summary,missingParts,recordedPartGs,directReady,damageReady,gsCompatible};
}
export function createRoleProjectionWriteGuard(initial:unknown){let previous=JSON.stringify(initial);return {changed(snapshot:unknown){return JSON.stringify(snapshot)!==previous;},committed(snapshot:unknown){previous=JSON.stringify(snapshot)}}}
