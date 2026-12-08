import {canFuse, fusionTier, FUSION_RULES} from './card-fusion.ts';
import {RAID_DIFFICULTY_FEES, RAID_FUSION_COUNTS, RAID_PLUS_FEES} from './raid-fusion-preview.ts';
import {raidCardId} from './card-ranking.ts';
import type {LapRules} from './types';
import type {CardOption, FitSlot} from './card-loadout.ts';

export const SOCKET_FEES = [50,100,200,350,500,800] as const;
export const SOCKET_MEDAL_POINT_ESTIMATE = 17000;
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
export type CostInput = {stock:Record<string,number>; recipes:CostRecipe[]; ownedOnly:boolean; prices?:Record<string,number>; estimatedPrices?:Record<string,number>; maxPoints?:number; medalPointEstimate?:number};
type Material = {key:string; count:number};
type Step = CostRecipe & {quantity:number};
type SocketSupply = {stock:number;buy:number;fusion:number};
export type PlanCost = {
 points:number; medals:number; medalPoints:number; unknownFees:number; missing:Material[];
 purchasePoints:number; unpricedCards:number; estimatedCards:number; missingCount:number;
 steps:Step[]; pulled:{id:string;key:string}[]; inventoryAfter:Record<string,number>;
 order:number[];
 supply?:{onHand:Material[];sockets:Map<string,SocketSupply>};
};

export function loadoutCostEstimator(config:CostInput, slots:FitSlot[], strategy:'auto'|'fuse-shortages' = 'auto') {
 const recipeByOutput = new Map(config.recipes.map(recipe => [recipe.output,recipe]));
 const prices = config.prices ?? {};
 const estimatedPrices = config.estimatedPrices ?? {};
 const hasQuote = (key:string) => Object.hasOwn(prices,key);
 const unitPrice = (key:string) => hasQuote(key) ? prices[key]
  : Object.hasOwn(estimatedPrices,key) ? estimatedPrices[key] : undefined;
 const installed = new Map<string,number>();
 for (const slot of slots) if (slot.current) installed.set(slot.current.key,(installed.get(slot.current.key) ?? 0)+1);
 return (cards:(CardOption|null)[],explain=false):PlanCost => {
  const free = new Map(Object.entries(config.stock));
  const demand = new Map<string,number>();
  const missing = new Map<string,number>();
  const used = new Map<string,number>();
  const steps = new Map<string,Step>();
  const opened = new Map<string,{count:number;first:number}>();
  const retained = explain ? new Map<string,number>() : undefined;
  const sockets = explain ? new Map<string,SocketSupply>() : undefined;
  const onHand = explain ? new Map<string,number>() : undefined;
  let points = 0, medals = 0, unknownFees = 0;
  cards.forEach((card,index) => {
   if (!card) return;
   demand.set(card.key,(demand.get(card.key) ?? 0)+1);
   const slot = slots[index];
   if (retained && slot?.current?.key === card.key)
    retained.set(card.key,(retained.get(card.key) ?? 0)+1);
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
   if (sockets && onHand && retained) {
    const stock = have-(retained.get(key) ?? 0);
    sockets.set(key,{stock,buy:0,fusion:0});
    if (stock > 0) onHand.set(key,stock);
   }
   return count === have ? [] : [{key,count:count-have}];
  });
  function quotedPoints(key:string,count:number):number {
   const needed = Math.max(0,count-(free.get(key) ?? 0));
   if (!needed) return 0;
   const recipe = recipeByOutput.get(key);
   const price = unitPrice(key) ?? Infinity;
   const fusion = !recipe || recipe.fee === null ? Infinity
    : recipe.fee*needed+quotedPoints(recipe.source,recipe.count*needed);
   return Math.min(price*needed,fusion);
  }
  function obtain(key:string,count:number,material = false) {
   const have = material ? Math.min(count,free.get(key) ?? 0) : 0;
   if (have) {
    free.set(key,(free.get(key) ?? 0)-have);
    used.set(key,(used.get(key) ?? 0)+have);
    onHand?.set(key,(onHand.get(key) ?? 0)+have);
   }
   const needed = count-have;
   if (!needed) return;
   const recipe = recipeByOutput.get(key);
   const price = config.ownedOnly ? undefined : unitPrice(key);
   const buy = (material || strategy === 'auto') && price !== undefined && recipe &&
    (recipe.fee === null || price*needed <= recipe.fee*needed+quotedPoints(recipe.source,recipe.count*needed));
   if (!recipe || buy) {
    missing.set(key,(missing.get(key) ?? 0)+needed);
    if (!material && sockets) sockets.get(key)!.buy += needed;
    return;
   }
   obtain(recipe.source,recipe.count*needed,true);
   if (!material && sockets) sockets.get(key)!.fusion += needed;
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
  const purchases = [...missing].map(([key,count]) => ({key,count}));
  let purchasePoints = 0, unpricedCards = 0, estimatedCards = 0, missingCount = 0;
  for (const {key,count} of purchases) {
   const price = unitPrice(key);
   missingCount += count;
   if (price === undefined) unpricedCards += count;
   else {
    purchasePoints += price*count;
    if (!hasQuote(key)) estimatedCards += count;
   }
  }
  purchasePoints = Math.round(purchasePoints*10)/10;
  const usedCopies = [...used.values()].reduce((sum,count) => sum+count,0);
  const medalPoints = medals*(config.medalPointEstimate ?? 0);
  // Unknown prices cannot make a plan cheaper by counting its missing cards as free.
  const order = [Number(unpricedCards+unknownFees > 0),unpricedCards,unknownFees,
   points+purchasePoints+medalPoints,medals,estimatedCards,missingCount,usedCopies];
  return {points,medals,medalPoints,unknownFees,missing:purchases,purchasePoints,unpricedCards,estimatedCards,missingCount,
   steps:fees,pulled,inventoryAfter,order,
   ...(onHand && sockets ? {supply:{onHand:[...onHand].map(([key,count]) => ({key,count})),sockets}} : {})};
 };
}

export function compareLoadoutAcquisition(config:CostInput, slots:FitSlot[], cards:(CardOption|null)[]) {
 // Compare the same loadout with the same stock reserved for its final sockets.
 const market = {...config,ownedOnly:false};
 const buy = loadoutCostEstimator({...market,recipes:[]},slots)(cards);
 const fuse = loadoutCostEstimator(market,slots,'fuse-shortages')(cards);
 if (!fuse.steps.length) return null;
 const complete = (plan:PlanCost) => plan.unpricedCards === 0 && plan.unknownFees === 0;
 const savings = complete(buy) && complete(fuse)
  ? Math.round((buy.purchasePoints-fuse.purchasePoints-fuse.points)*10)/10 : null;
 return {buy,fuse,savings};
}

export function fitsCostConditions(cost:PlanCost,input:CostInput) {
 return (!input.ownedOnly || cost.missingCount === 0) &&
  (input.maxPoints === undefined || (cost.unpricedCards === 0 && cost.unknownFees === 0 &&
   cost.points+cost.purchasePoints <= input.maxPoints));
}

export function comparePlanCost(a:PlanCost,b:PlanCost) {
 for (let i=0;i<a.order.length;i++) if (a.order[i] !== b.order[i]) return a.order[i]-b.order[i];
 return 0;
}
