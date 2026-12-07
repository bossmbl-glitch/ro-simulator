import {canFuse, fusionTier, FUSION_RULES} from './card-fusion.ts';
import {RAID_DIFFICULTY_FEES, RAID_FUSION_COUNTS, RAID_PLUS_FEES} from './raid-fusion-preview.ts';
import {raidCardId} from './card-ranking.ts';
import type {LapRules} from './types';
import type {CardOption, FitSlot} from './card-loadout.ts';

export const SOCKET_FEES = [50,100,200,350,500,800] as const;
export type RaidRecipe = {source:string; count:number; fee:number|null};
export type CostRecipe = RaidRecipe & {output:string; level:number; raid?:boolean};

export function loadoutRecipes(options:CardOption[], rules:LapRules):CostRecipe[] {
 const byKey = new Map(options.map(option => [option.key,option]));
 return options.flatMap<CostRecipe>(option => {
  const {card,plus,key,raidTier} = option;
  if (card.raidVariant) {
   if (!raidTier) return [];
   const count = RAID_FUSION_COUNTS[raidTier];
   if (plus) {
    const source = card.id+':'+(plus-1);
    const fee = RAID_PLUS_FEES[plus-1];
    return byKey.has(source) && fee !== undefined ? [{source,output:key,count,fee,level:plus,raid:true}] : [];
   }
   const difficulty = card.raidDifficulty ?? 0;
   const fee = RAID_DIFFICULTY_FEES[difficulty];
   if (fee === undefined) return [];
   const source = raidCardId(card.id % rules.cardStep,rules,difficulty-1)+':0';
   return byKey.has(source) ? [{source,output:key,count,fee,level:0,raid:true}] : [];
  }
  if (!canFuse(card) || !plus) return [];
  const previous = plus === 1 ? card.id+':0:6' : card.id+':'+(plus-1);
  const fee = FUSION_RULES.plus.fees[plus-1];
  return byKey.has(previous) && fee !== undefined
   ? [{source:previous,output:key,count:FUSION_RULES.need[fusionTier(card)],fee,level:plus}] : [];
 });
}

// The solver receives card-book copies plus equipped copies and reserves final slots before fusion.
export type CostInput = {stock:Record<string,number>; recipes:CostRecipe[]; ownedOnly:boolean};
type Material = {key:string; count:number};
type Step = CostRecipe & {quantity:number};
export type PlanCost = {
 points:number; medals:number; unknownFees:number; missing:Material[];
 steps:Step[]; pulled:{id:string;key:string}[]; inventoryAfter:Record<string,number>;
 order:number[];
};

export function loadoutCostEstimator(config:CostInput, slots:FitSlot[]) {
 const recipeByOutput = new Map(config.recipes.map(recipe => [recipe.output,recipe]));
 const installed = new Map<string,number>();
 for (const slot of slots) if (slot.current) installed.set(slot.current.key,(installed.get(slot.current.key) ?? 0)+1);
 return (cards:(CardOption|null)[]):PlanCost => {
  const free = new Map(Object.entries(config.stock));
  const demand = new Map<string,number>();
  const missing = new Map<string,number>();
  const used = new Map<string,number>();
  const steps = new Map<string,Step>();
  const opened = new Map<string,{count:number;first:number}>();
  let points = 0, medals = 0, unknownFees = 0;
  cards.forEach((card,index) => {
   if (!card) return;
   demand.set(card.key,(demand.get(card.key) ?? 0)+1);
   const slot = slots[index];
   if (slot?.unopened) {
    const part = slot.partKey ?? slot.id;
    const group = opened.get(part) ?? {count:0,first:slot.socketIndex ?? 0};
    group.count++;
    group.first = Math.min(group.first,slot.socketIndex ?? 0);
    opened.set(part,group);
   }
  });
  for (const group of opened.values()) {
   for (let offset = 0; offset < group.count; offset++) medals += SOCKET_FEES[group.first+offset] ?? 0;
  }
  // Reserve all equipped copies before spending any materials.
  const shortages = [...demand].flatMap(([key,count]) => {
   const have = Math.min(count,free.get(key) ?? 0);
   free.set(key,(free.get(key) ?? 0)-have);
   return count === have ? [] : [{key,count:count-have}];
  });
  function obtain(key:string,count:number,material = false) {
   const have = material ? Math.min(count,free.get(key) ?? 0) : 0;
   if (have) {
    free.set(key,(free.get(key) ?? 0)-have);
    used.set(key,(used.get(key) ?? 0)+have);
   }
   const needed = count-have;
   if (!needed) return;
   const recipe = recipeByOutput.get(key);
   if (!recipe) {
    missing.set(key,(missing.get(key) ?? 0)+needed);
    return;
   }
   obtain(recipe.source,recipe.count*needed,true);
   const step = steps.get(key) ?? {...recipe,quantity:0};
   step.quantity += needed;
   steps.set(key,step);
   if (recipe.fee === null) unknownFees += needed;
   else points += recipe.fee*needed;
  }
  for (const {key,count} of shortages) obtain(key,count);
  const pulls = new Map([...used].map(([key,count]) => {
   const stock = config.stock[key] ?? 0;
   const bag = Math.max(0,stock-(installed.get(key) ?? 0));
   const bagReserved = Math.max(0,Math.min(stock,demand.get(key) ?? 0)-(installed.get(key) ?? 0));
   return [key,Math.max(0,count-bag+bagReserved)];
  }));
  const pulled = slots.flatMap((slot,index) => {
   const key = slot.current?.key;
   if (!key || slot.locked || cards[index]?.key === key || !(pulls.get(key) ?? 0)) return [];
   pulls.set(key,(pulls.get(key) ?? 0)-1);
   return [{id:slot.id,key}];
  });
  const inventoryAfter = {...config.stock};
  for (const [key,count] of missing) inventoryAfter[key] = (inventoryAfter[key] ?? 0)+count;
  for (const step of steps.values()) {
   inventoryAfter[step.output] = (inventoryAfter[step.output] ?? 0)+step.quantity;
   inventoryAfter[step.source] = (inventoryAfter[step.source] ?? 0)-step.count*step.quantity;
  }
  for (const [key,count] of demand) inventoryAfter[key] -= count;
  const fees = [...steps.values()];
  return {points,medals,unknownFees,missing:[...missing].map(([key,count]) => ({key,count})),steps:fees,pulled,inventoryAfter,
   order:[Number(missing.size > 0),...costOrder(fees,medals,points)]};
 };
}

function costOrder(steps:Step[],medals:number,points:number) {
 const quantity = (filter:(step:Step)=>boolean) => steps.reduce((sum,step) => sum+(filter(step) ? step.quantity : 0),0);
 return [quantity(step => step.level >= 2),medals,quantity(step => step.level === 1),
  quantity(step => step.fee === null),points,quantity(() => true)];
}

export function comparePlanCost(a:PlanCost,b:PlanCost) {
 for (let i=0;i<a.order.length;i++) if (a.order[i] !== b.order[i]) return a.order[i]-b.order[i];
 return a.missing.reduce((sum,item)=>sum+item.count,0)-b.missing.reduce((sum,item)=>sum+item.count,0);
}
