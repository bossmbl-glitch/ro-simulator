import auctionUpdate from './data/hans-card-auction-20261208.json' with {type:'json'};
import tradeAverageSnapshot from './data/hans-card-trade-averages.json' with {type:'json'};
import listingSnapshot from './data/hans-card-listings-20261208.json' with {type:'json'};
import approvedReports from './data/hans-card-price-reports.json' with {type:'json'};
import {canFuse, fusionTier, FUSION_RULES} from './card-fusion.ts';
import {cardKey} from './card-loadout.ts';
import type {CardOption} from './card-loadout.ts';
import {loadoutRecipes} from './loadout-cost.ts';
import type {LapRules} from './types';

type ListingSource = {total:number;quantity?:number};
const previousAverages:Readonly<Record<string,number>> = tradeAverageSnapshot;
const auctionEntries = Object.entries(auctionUpdate);
const latestAverages:Readonly<Record<string,number>> = Object.fromEntries(auctionEntries.flatMap(([key,entry]) =>
 'average' in entry ? [[key,entry.average]] : []));
export const TRADE_AVERAGES:Readonly<Record<string,number>> = {...previousAverages,...latestAverages};
export const TRADE_SNAPSHOT_DATE = '2026-12-07';
export const LISTING_SNAPSHOT_DATE = '2026-12-08';
const initialListings:Readonly<Record<string,number>> = {
 '4490:0:6':3500000,
 '4488:0:6':5100000,
 '4487:0:6':9998788,
};
type AuctionListing = {value:number;total:number;quantity:number;date:string};
function listingOn(date:string, {total,quantity=1}:ListingSource):AuctionListing {
 return {value:Math.round(total/quantity*10)/10,total,quantity,date};
}
const previousListings = new Map<string,AuctionListing>([
 ...Object.entries(initialListings).map(([key,total]) => [key,{value:total,total,quantity:1,date:TRADE_SNAPSHOT_DATE}] as const),
 ...Object.entries(listingSnapshot).map(([key,entry]) => [key,listingOn(LISTING_SNAPSHOT_DATE,entry)] as const),
]);
export const LOWEST_VISIBLE_LISTINGS:ReadonlyMap<string,AuctionListing> = new Map([
 ...previousListings,
 ...auctionEntries.map(([key,entry]) => [key,listingOn(LISTING_SNAPSHOT_DATE,entry)] as const),
]);
const reportedPrices:Readonly<Record<string,{value:number;date:string}>> = approvedReports;
export const MARKET_QUOTES:Readonly<Record<string,number>> = {
 ...Object.fromEntries([...LOWEST_VISIBLE_LISTINGS].map(([key,{value}]) => [key,value])),...previousAverages,
 ...Object.fromEntries(Object.entries(reportedPrices).map(([key,{value}]) => [key,value])),...latestAverages,
};
export const UNQUOTED_FIFTH_TIER_POINTS = 450000;

export function observedCardPrice(key:string) {
 const latest = latestAverages[key];
 if (latest !== undefined) return {kind:'average' as const,value:latest,date:LISTING_SNAPSHOT_DATE};
 const reported = reportedPrices[key];
 if (reported) return {kind:'reported' as const,...reported};
 const average = previousAverages[key];
 if (average !== undefined) return {kind:'average' as const,value:average,date:TRADE_SNAPSHOT_DATE};
 const listing = LOWEST_VISIBLE_LISTINGS.get(key);
 if (listing) return {kind:'listing' as const,...listing};
 return undefined;
}

export function cardPriceChangeRate(key:string):number|undefined {
 const quote = observedCardPrice(key);
 if (!quote || quote.kind === 'reported') return undefined;
 const previous = quote.kind === 'average' ? previousAverages[key] : previousListings.get(key)?.value;
 if (previous === undefined || previous <= 0) return undefined;
 return (quote.value-previous)/previous;
}

export function cardPriceTrend(key:string):'up'|'down'|undefined {
 const change = cardPriceChangeRate(key);
 if (!change) return undefined;
 return change > 0 ? 'up' : 'down';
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
