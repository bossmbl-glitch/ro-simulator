import {loadoutCostEstimator,type CostRecipe} from './loadout-cost.ts';
import type {CardOption,FitSlot} from './card-loadout.ts';

export function previewLoadoutAscension(
 slots:FitSlot[],
 versions:ReadonlyMap<string,CardOption>,
 stock:Record<string,number>,
 recipes:CostRecipe[],
 goal:number,
) {
 const recipeOutputs = new Set(recipes.map(recipe=>recipe.output));
 const proposed = slots.map(({current})=>{
  if (!current || current.plus>=goal) return current;
  for (let level=goal;level>current.plus;level--) {
   const key = current.card.id+':'+level;
   const option = versions.get(key);
   if (option && recipeOutputs.has(key)) return option;
  }
  return current;
 });
 const rows = new Map<number,{name:string;current:Map<CardOption,number>;proposed:Map<CardOption,number>;limited:number}>();
 let delta:number|null = 0;
 let projectedCardGs:number|null = 0;
 slots.forEach(({current},index)=>{
  const next = proposed[index];
  if (!current || !next) return;
  const id = current.card.id;
  const row = rows.get(id) ?? {name:current.card.name,current:new Map(),proposed:new Map(),limited:0};
  row.current.set(current,(row.current.get(current) ?? 0)+1);
  row.proposed.set(next,(row.proposed.get(next) ?? 0)+1);
  if (next.plus<goal) row.limited++;
  rows.set(id,row);
  if (current!==next && delta!==null) {
   delta = current.gs===null || next.gs===null ? null : delta+next.gs-current.gs;
  }
  if (projectedCardGs!==null) projectedCardGs = next.gs===null ? null : projectedCardGs+next.gs;
 });
 const materials = loadoutCostEstimator({stock,recipes,ownedOnly:true},slots)(proposed);
 const missingByCard = new Map<number,typeof materials.missing>();
 for (const missing of materials.missing) {
  const version = versions.get(missing.key);
  if (!version) continue;
  const id = version.card.id;
  const existing = missingByCard.get(id) ?? [];
  existing.push(missing);
  missingByCard.set(id,existing);
 }
 return {
  rows:[...rows].map(([id,row])=>({id,...row,missing:missingByCard.get(id) ?? []})),
  delta,projectedCardGs,materials,
 };
}
