import tradeAverageSnapshot from './data/hans-card-trade-averages.json' with {type:'json'};
import {canFuse, fusionTier, FUSION_RULES} from './card-fusion.ts';
import {cardKey} from './card-loadout.ts';
import type {CardOption} from './card-loadout.ts';
import {loadoutRecipes} from './loadout-cost.ts';
import type {LapRules} from './types';

export const TRADE_AVERAGES:Readonly<Record<string,number>> = tradeAverageSnapshot;
// Lowest visible per-card listings for versions whose transaction average was cropped.
export const LOWEST_VISIBLE_LISTINGS:Readonly<Record<string,number>> = {
 '4490:0:6':3500000,
 '4488:0:6':5100000,
 '4487:0:6':9998788,
};
const reportedPrices:Readonly<Record<string,{value:number;date:string}>> = {
 '4399:0:6':{value:1500000,date:'2026-12-08'},
};
export const MARKET_QUOTES:Readonly<Record<string,number>> = {
 ...LOWEST_VISIBLE_LISTINGS,...TRADE_AVERAGES,
 ...Object.fromEntries(Object.entries(reportedPrices).map(([key,{value}]) => [key,value])),
};
export const TRADE_SNAPSHOT_DATE = '2026-12-07';
export const UNQUOTED_FIFTH_TIER_POINTS = 450000;

export function observedCardPrice(key:string) {
 const reported = reportedPrices[key];
 if (reported) return {kind:'reported' as const,...reported};
 const average = TRADE_AVERAGES[key];
 if (average !== undefined) return {kind:'average' as const,value:average};
 const listing = LOWEST_VISIBLE_LISTINGS[key];
 if (listing !== undefined) return {kind:'listing' as const,value:listing};
 return undefined;
}

function tradeRecipes(options:CardOption[],rules:LapRules) {
 const recipes = new Map(loadoutRecipes(options,rules).map(recipe => [recipe.output,recipe]));
 for (const {card,key,lap} of options) {
  if (lap === null || lap <= 1 || !canFuse(card)) continue;
  const fee = FUSION_RULES.fees[lap-2];
  if (fee === undefined) continue;
  recipes.set(key,{output:key,source:cardKey(card.id,0,lap-1),count:FUSION_RULES.need[fusionTier(card)],fee,level:0});
 }
 return recipes;
}

export function estimateEarlierCardPrices(options:CardOption[],rules:LapRules,averages = TRADE_AVERAGES) {
 const recipes = tradeRecipes(options,rules);
 const estimates = new Map<string,{value:number;reference:string;steps:number}>();
 for (const [reference,average] of Object.entries(averages)) {
  let value = average;
  let recipe = recipes.get(reference);
  let steps = 0;
  while (recipe && !Object.hasOwn(averages,recipe.source) && recipe.fee !== null && value >= recipe.fee) {
   value = (value-recipe.fee)/recipe.count;
   steps++;
   const existing = estimates.get(recipe.source);
   if (!existing || steps < existing.steps) estimates.set(recipe.source,{value,reference,steps});
   recipe = recipes.get(recipe.source);
  }
 }
 return estimates;
}


export function estimateLaterCardPrices(options:CardOption[],rules:LapRules,averages = TRADE_AVERAGES) {
 const recipes = new Map([...tradeRecipes(options,rules).values()].map(recipe=>[recipe.source,recipe]));
 const estimates = new Map<string,{value:number;reference:string;steps:number}>();
 for (const [reference,average] of Object.entries(averages)) {
  let value = average;
  let recipe = recipes.get(reference);
  let steps = 0;
  while (recipe && !Object.hasOwn(averages,recipe.output) && recipe.fee !== null) {
   value = value*recipe.count+recipe.fee;
   steps++;
   const existing = estimates.get(recipe.output);
   if (!existing || steps < existing.steps) estimates.set(recipe.output,{value,reference,steps});
   recipe = recipes.get(recipe.output);
  }
 }
 return estimates;
}
