import {loadoutCostEstimator,type CostRecipe} from './loadout-cost.ts';
import {loadoutCardGs,type CardOption,type FitSlot} from './card-loadout.ts';
import type {Card} from './types';

export type AscensionTargets = {
 defaultGoal:number;
 byCard:Readonly<Partial<Record<number,number>>>;
 bySlot?:Readonly<Partial<Record<string,{cardId:number;goal:number}>>>;
 currentGs?:string;
 chapterFilter?:string;
};

export const defaultAscensionTargets:AscensionTargets = {defaultGoal:2,byCard:{}};

type AscensionRow = {
 card:Card;name:string;current:Map<CardOption,number>;proposed:Map<CardOption,number>;
 copies:{slotId:string;current:CardOption;goal:number}[];limited:number;
};

export function previewLoadoutAscension(
 slots:FitSlot[],
 versions:ReadonlyMap<string,CardOption>,
 stock:Record<string,number>,
 recipes:CostRecipe[],
 goal:number,
 goalsByCard?:AscensionTargets['byCard'],
 goalsBySlot?:AscensionTargets['bySlot'],
) {
 const recipeOutputs = new Set(recipes.map(recipe=>recipe.output));
 const targets = slots.map(({id,current})=>{
  if (!current) return 0;
  const override = goalsBySlot?.[id];
  return override?.cardId===current.card.id ? override.goal : goalsByCard?.[current.card.id] ?? goal;
 });
 const proposed = slots.map(({current},index)=>{
  if (!current) return null;
  for (let level=targets[index];level>current.plus;level--) {
   const key = current.card.id+':'+level;
   const option = versions.get(key);
   if (option && recipeOutputs.has(key)) return option;
  }
  return current;
 });
 const rows = new Map<number,AscensionRow>();
 let unknownDelta = false;
 slots.forEach(({current},index)=>{
  const next = proposed[index];
  if (!current || !next) return;
  const id = current.card.id;
  const row:AscensionRow = rows.get(id) ?? {card:current.card,name:current.card.name,current:new Map(),proposed:new Map(),copies:[],limited:0};
  row.current.set(current,(row.current.get(current) ?? 0)+1);
  row.proposed.set(next,(row.proposed.get(next) ?? 0)+1);
  row.copies.push({slotId:slots[index].id,current,goal:targets[index]});
  if (next.plus<targets[index]) row.limited++;
  rows.set(id,row);
  if (current!==next && (current.gs===null||next.gs===null)) unknownDelta=true;
 });
 const materials = loadoutCostEstimator({stock,recipes,ownedOnly:true},slots)(proposed,true);
 const materialKeys = new Set([
  ...materials.steps.map(step=>step.source),
  ...materials.missing.map(entry=>entry.key),
  ...(materials.supply?.onHand.map(entry=>entry.key) ?? []),
 ]);
 const shortages = new Map(materials.missing.map(({key,count})=>[key,count]));
 const consumed = new Map(materials.supply?.onHand.map(({key,count})=>[key,count]));
 const byCard = new Map<number,{key:string;missing:number;used:number}[]>();
 for (const key of materialKeys) {
  const option = versions.get(key);
  if (!option) continue;
  const id = option.card.id;
  const entries = byCard.get(id) ?? [];
  entries.push({key,missing:shortages.get(key) ?? 0,used:consumed.get(key) ?? 0});
  byCard.set(id,entries);
 }
 return {
  rows:[...rows].map(([id,row])=>({id,...row,materials:byCard.get(id) ?? [],
   missing:materials.missing.filter(({key})=>versions.get(key)?.card.id===id)})),
  delta:unknownDelta ? null : loadoutCardGs(slots,proposed)-loadoutCardGs(slots,slots.map(slot=>slot.current)),
  projectedCardGs:proposed.some(card=>card?.gs===null) ? null : loadoutCardGs(slots,proposed),materials,
 };
}
