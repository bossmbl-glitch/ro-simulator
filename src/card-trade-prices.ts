import december8 from './data/hans-card-auction-20261208.json' with {type:'json'};
import december9 from './data/hans-card-auction-20261209.json' with {type:'json'};
import tradeAverageSnapshot from './data/hans-card-trade-averages.json' with {type:'json'};
import listingSnapshot from './data/hans-card-listings-20261208.json' with {type:'json'};
import approvedReports from './data/hans-card-price-reports.json' with {type:'json'};
import {canFuse, fusionTier, scaleFee, FUSION_RULES} from './card-fusion.ts';
import {cardKey} from './card-loadout.ts';
import type {CardOption} from './card-loadout.ts';
import {loadoutRecipes} from './loadout-cost.ts';
import type {LapRules,Stage} from './types';

type ListingSource = {total:number;quantity?:number};
type AuctionSnapshot = Readonly<Record<string,ListingSource & {average?:number}>>;
type AuctionListing = {value:number;total:number;quantity:number;date:string};
type AverageQuote = {value:number;date:string};

export const TRADE_SNAPSHOT_DATE = '2026-12-07';
const snapshots:readonly (readonly [string,AuctionSnapshot])[] = [
 ['2026-12-08',december8],
 ['2026-12-09',december9],
];
export const LISTING_SNAPSHOT_DATE = snapshots.at(-1)![0];

const initialListings:Readonly<Record<string,number>> = {
 '4490:0:6':3500000,
 '4488:0:6':5100000,
 '4487:0:6':9998788,
};
function listingOn(date:string, {total,quantity=1}:ListingSource):AuctionListing {
 return {value:Math.round(total/quantity*10)/10,total,quantity,date};
}
const listings = new Map<string,AuctionListing>([
 ...Object.entries(initialListings).map(([key,total]) => [key,listingOn(TRADE_SNAPSHOT_DATE,{total})] as const),
 ...Object.entries(listingSnapshot).map(([key,entry]) => [key,listingOn(snapshots[0][0],entry)] as const),
]);
const originalAverages:Readonly<Record<string,number>> = tradeAverageSnapshot;
const latestAverages = new Map<string,AverageQuote>();
const previousAverages = new Map<string,number>();
const previousListings = new Map<string,number>();
for (const [date,snapshot] of snapshots) {
 for (const [key,entry] of Object.entries(snapshot)) {
  const oldListing = listings.get(key);
  if (oldListing) previousListings.set(key,oldListing.value);
  listings.set(key,listingOn(date,entry));
  if (entry.average !== undefined) {
   const oldAverage = latestAverages.get(key)?.value ?? originalAverages[key];
   if (oldAverage !== undefined) previousAverages.set(key,oldAverage);
   latestAverages.set(key,{value:entry.average,date});
  }
 }
}
export const LOWEST_VISIBLE_LISTINGS:ReadonlyMap<string,AuctionListing> = listings;
const recentAverages = Object.fromEntries([...latestAverages].map(([key,{value}]) => [key,value]));
export const TRADE_AVERAGES:Readonly<Record<string,number>> = {...originalAverages,...recentAverages};
const reportedPrices:Readonly<Record<string,AverageQuote>> = approvedReports;
export const MARKET_QUOTES:Readonly<Record<string,number>> = {
 ...Object.fromEntries([...listings].map(([key,{value}]) => [key,value])),...originalAverages,
 ...Object.fromEntries(Object.entries(reportedPrices).map(([key,{value}]) => [key,value])),...recentAverages,
};
export const UNQUOTED_FIFTH_TIER_POINTS = 450000;

export function observedCardPrice(key:string) {
 const latest = latestAverages.get(key);
 if (latest) return {kind:'average' as const,...latest};
 const reported = reportedPrices[key];
 if (reported) return {kind:'reported' as const,...reported};
 const average = originalAverages[key];
 if (average !== undefined) return {kind:'average' as const,value:average,date:TRADE_SNAPSHOT_DATE};
 const listing = LOWEST_VISIBLE_LISTINGS.get(key);
 if (listing) return {kind:'listing' as const,...listing};
 return undefined;
}

export function cardPriceChangeRate(key:string):number|undefined {
 const quote = observedCardPrice(key);
 if (!quote || quote.kind === 'reported') return undefined;
 const previous = quote.kind === 'average' ? previousAverages.get(key) : previousListings.get(key);
 if (previous === undefined || previous <= 0) return undefined;
 return (quote.value-previous)/previous;
}

export function cardPriceTrend(key:string):'up'|'down'|undefined {
 const change = cardPriceChangeRate(key);
 if (!change) return undefined;
 return change > 0 ? 'up' : 'down';
}

function tradeRecipes(options:CardOption[],rules:LapRules,stages?:ReadonlyMap<string,Stage>) {
 const recipes = new Map(loadoutRecipes(options,rules,stages).map(recipe => [recipe.output,recipe]));
 for (const {card,key,lap} of options) {
  if (lap === null || lap <= 1 || !canFuse(card)) continue;
  const fee = FUSION_RULES.fees[lap-2];
  if (fee === undefined) continue;
  const tier = fusionTier(card);
  recipes.set(key,{output:key,source:cardKey(card.id,0,lap-1),count:FUSION_RULES.need[tier],fee:scaleFee(fee,tier),level:0});
 }
 return recipes;
}

export function estimateEarlierCardPrices(options:CardOption[],rules:LapRules,averages = TRADE_AVERAGES,stages?:ReadonlyMap<string,Stage>) {
 const recipes = tradeRecipes(options,rules,stages);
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


export function estimateLaterCardPrices(options:CardOption[],rules:LapRules,averages = TRADE_AVERAGES,stages?:ReadonlyMap<string,Stage>) {
 const recipes = new Map([...tradeRecipes(options,rules,stages).values()].map(recipe=>[recipe.source,recipe]));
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
