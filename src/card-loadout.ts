import {damageStats,damageAbilityStats,damageAbilityValues,isDamageAbilityStat,loadoutDamage,type LoadoutDamage} from './loadout-damage.ts';
import {comparePlanCost, fitsCostConditions, loadoutCostEstimator} from './loadout-cost.ts';
import type {CostInput, PlanCost} from './loadout-cost.ts';
import {cardAbilities} from './card-combat-score.ts';
import {cardAbilityText} from './card-abilities.ts';
import {plusLimit, plusMultiplier, RAID_GS_RULES} from './card-gs-rules.ts';
import {chapter4CardClass} from './chapter4-live.ts';
import {cardGsContribution} from './card-ranking.ts';
import {cardEffects, cardName, cardScore, cardPlusMultiplier, plusCardScore} from './laps.ts';
import {cardAbilityLevel, RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {getRaidFusionPreview, RAID_FUSION_PREVIEW} from './raid-fusion-preview.ts';
import {isJerryBeelzebub} from './jerry-card-observations.ts';
import {equipmentCardGs,equipmentCardGsBounds,type EquipmentGsRule} from './equipment-gs.ts';
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import type {Card, LapRules, Stage} from './types';

export const parts = [
 ['head-top','頭飾（上）','headgear'], ['head-low','頭飾（下）','headgear'],
 ['head-mid','頭飾（中）','headgear'], ['main','主手武器','weapon'],
 ['armor','護甲','armor'], ['off','副手','shield'],
 ['garment','披肩','garment'], ['shoes','鞋子','shoes'],
 ['accessory-left','左飾品','accessory'], ['accessory-right','右飾品','accessory']
] as const;

export const cardKey = (id:number, plus:number, lap:number|null = null) =>
 id + ':' + plus + (lap === null ? '' : ':' + lap);
export const cardVersionKey = (card:Card,lap:number,plus:number) =>
 cardKey(card.id,plus,card.raidVariant || plus ? null : lap);
export const formatValue = (value:number) => Number(value.toFixed(2)).toString();

export function cardOptions(cards:Card[], rules:LapRules, job:string) {
 return cards.flatMap(card => {
  const raidTier = card.raidVariant ? RAID_GS_RULES[card.id % rules.cardStep]?.rank : undefined;
  const levels = card.raidVariant ? (raidTier && card.raidDifficulty === 0 ? RAID_FUSION_PREVIEW[raidTier].levels.length : 0) : plusLimit(card.id);
  const versions = [
   ...(card.raidVariant ? [{lap:rules.max, plus:0}] :
    rules.labels.map((_,index) => ({lap:index+1, plus:0}))),
   ...Array.from({length:levels},(_,index) => ({lap:rules.max, plus:index+1})),
  ];
  return versions.map(({lap,plus}) => {
   const versionLap = card.raidVariant || plus ? null : lap;
   const raidUpgrade = raidTier && plus ? getRaidFusionPreview(raidTier,plus) : null;
   const multiplier = raidUpgrade?(isJerryBeelzebub(card)?cardPlusMultiplier(card,rules,plus):raidUpgrade.baseMultiplier):(plus ? plusMultiplier(card.id,plus) : undefined);
   const lines = cardEffects(card,rules,lap,multiplier);
   const metrics = new Map<string,number>();
   const special:string[] = [];
   lines.forEach((line,index) => {
    const effect = card.effects[index];
    const number = line.match(/([+-]\d+(?:\.\d+)?)(%| HP\/s)?$/);
    if (!effect || !number) {
     special.push(line);
     return;
    }
    const key = effect.stat + (number[2] ?? '');
    metrics.set(key, (metrics.get(key) ?? 0) + Number(number[1]));
   });
   const baseId = card.id % rules.cardStep;
   const level = cardAbilityLevel(card.raidVariant ? 7 : lap,card.raidDifficulty,plus,!!card.raidVariant);
   const ability = cardAbilityText(baseId,level);
   const passiveLifesteal = (cardAbilities[baseId]?.lifesteal?.[level-1] ?? 0)*100;
   const abilityDamage = damageAbilityValues(baseId,cardAbilities[baseId]?.levels[level-1]);
   if (ability) special.push(ability);
   const version = card.raidVariant ? plus ? '副本＋'+plus : (RAID_DIFFICULTIES.find(d => d.id === card.raidDifficulty)?.name ?? '副本') + '副本' : plus ? '改⁵＋' + plus : rules.labels[lap-1];
   return {
    key:cardVersionKey(card,lap,plus), card, raidTier, plus, lap:versionLap, version, lines, metrics, special, abilityDamage, passiveLifesteal, conditionalLowHpBonus:(cardAbilities[baseId]?.lowHpDamage?.[level-1]??0)*100,
    name:cardName(card,rules,plus ? rules.max : lap) + (plus ? '＋' + plus : ''),
    gs:raidUpgrade ? isJerryBeelzebub(card)?plusCardScore(card,rules,plus,job):cardScore(card,rules,lap,job,raidUpgrade.baseMultiplier,plus) : plus ? plusCardScore(card,rules,plus,job) : cardGsContribution(card,rules,lap,job)
   };
  });
 });
}

export type CardOption = ReturnType<typeof cardOptions>[number];

export function cardWithinChapter(card:Card, stages:ReadonlyMap<string,Stage>, maxChapter:number) {
 if (maxChapter === 0 || card.raidVariant) return true;
 const cardClass = chapter4CardClass(card.id);
 if (cardClass?.startsWith('c4h_')) return maxChapter>=4;
 if (cardClass?.startsWith('c5h_')) return maxChapter>=5;
 return card.sources.some(source => source.stageRefs.some(ref => {
  const stage = stages.get(ref.stageId);
  return ref.verified && stage?.open && stage.chapter <= maxChapter;
 }));
}
export function metricLabel(key:string) {
 const stat = key.replace(/%$| HP\/s$/,'');
 return (statLabels as Record<string,{label:string}>)[stat]?.label ?? stat;
}
export function metricUnit(key:string) {
 return key.match(/%$| HP\/s$/)?.[0] ?? '';
}
export function totalMetrics(cards:(CardOption|null)[]) {
 const totals = new Map<string,number>();
 for (const card of cards) {
  for (const [key,value] of card?.metrics ?? []) totals.set(key,(totals.get(key) ?? 0) + value);
 }
 return totals;
}

export function characterCardMetrics(cards:(CardOption|null)[]) {
 const totals = totalMetrics(cards);
 const pickup = cards.reduce((factor,card)=>factor*(1+(card?.metrics.get('pickupRadius%') ?? 0)/100),1);
 const lifesteal = cards.reduce((sum,card)=>sum+(card?.passiveLifesteal ?? 0),0);
 totals.set('pickupRadiusFactor',pickup-1);
 totals.set('lifesteal%',lifesteal+(totals.get('lifesteal%') ?? 0));
 const conditionalLowHpBonus=Math.max(0,...cards.map(card=>card?.conditionalLowHpBonus??0));
 if(conditionalLowHpBonus)totals.set('conditionalCardLowHp%',conditionalLowHpBonus);
 return totals;
}

export function loadoutDamageStats(cards:(CardOption|null)[]) {
 const totals = characterCardMetrics(cards);
 for (const card of cards) {
  for (const [key,value] of card?.abilityDamage ?? []) totals.set(key,Math.max(totals.get(key) ?? 0,value));
 }
 return totals;
}

export type FitSlot = {id:string; type:string; current:CardOption|null; locked:boolean; partKey?:string; socketIndex?:number; unopened?:boolean; required?:CardOption; copyLimitExempt?:boolean; gsRule?:EquipmentGsRule};
export function loadoutCardGs(slots:readonly FitSlot[],cards:readonly (CardOption|null)[]){
 const grouped=new Map<string,{rule:EquipmentGsRule;raw:number}>();
 let total=0;
 slots.forEach((slot,index)=>{
  const gs=cards[index]?.gs ?? 0;
  if(!slot.gsRule){total+=gs;return;}
  const key=slot.partKey ?? slot.id;
  const group=grouped.get(key);
  if(group)group.raw+=gs;
  else grouped.set(key,{rule:slot.gsRule,raw:gs});
 });
 for(const {rule,raw} of grouped.values())total+=equipmentCardGs(rule,raw);
 return total;
}
export type Minimum = {key:string; value:number};
export type FitInput = {
 slots:FitSlot[]; candidates:CardOption[]; inventory:Record<string,number>|null;
 minimums:Minimum[]; mode:'max'|'attribute'|'target'|'damage'; priority:string; damage?:LoadoutDamage; copyLimit?:{count:number;cardStep:number};
 target:number; base:number; cost?:CostInput; maxOpenings?:number; requiredOnly?:string[];
 ranking?:'damage'|'gs'|'attribute'; banned?:{ids:number[];cardStep:number};
};

type Solution = {cards:(CardOption|null)[]; gs:number; changes:number; attribute:number; opened:number; damage?:number; cost?:PlanCost};

export type SocketPhase = 'existing'|'openings';
type SearchOptions = {timeLimitMs?:number;onRound?:(changes:number,phase:SocketPhase)=>void};

type FitResult = {
 best:Solution|undefined; alternate?:Solution; closestGs?:number; complete:boolean; excludedChanges:number;
 phase:SocketPhase; preserved:boolean; modest:boolean;
};

export function optimizeCards(input:FitInput, options:SearchOptions = {}):FitResult {
 if (input.mode === 'target' && input.cost) return searchCostPlans(input,options);
 const existingSlots = input.slots.filter(slot => !slot.unopened);
 const canOpen = existingSlots.length < input.slots.length;
 const effective = existingSlots.map(slot => slot.required ?? slot.current);
 const totals = totalMetrics(effective);
 const satisfied = input.mode === 'target' ? input.minimums.filter(({key,value}) =>
  value > 0 && (totals.get(key) ?? 0) + 1e-8 >= value) : [];
 const protectedParts = new Set(existingSlots.flatMap((slot,index) =>
  satisfied.some(({key}) => (effective[index]?.metrics.get(key) ?? 0) > 0) ? [slot.partKey ?? slot.id] : []));
 const unmet = input.mode === 'target' ? input.minimums.filter(({key,value}) =>
  value > 0 && (totals.get(key) ?? 0) + 1e-8 < value) : [];
 const suppliesUnmet = (card:CardOption) => unmet.some(({key}) => (card.metrics.get(key) ?? 0) > 0);
 const requiredKeys = new Set(existingSlots.flatMap(slot => slot.required ? [slot.required.key] : []));
 const modest = input.candidates.filter(card => card.plus <= 1 || requiredKeys.has(card.key) || !suppliesUnmet(card));
 const preferModest = modest.length < input.candidates.length &&
  modest.some(card => card.plus === 1 && suppliesUnmet(card));
 const search = (slots:FitSlot[],phase:SocketPhase,seed?:Solution) => {
  const protect = (slot:FitSlot) => protectedParts.has(slot.partKey ?? slot.id) && !slot.locked && !slot.required;
  const run = (stageSlots:FitSlot[],preserved:boolean) => {
   if (preferModest) {
    const preferred = searchCards({...input,slots:stageSlots,candidates:modest},options,phase);
    if (preferred.best || !preferred.complete) return {...preferred,phase,preserved,modest:true};
   }
   const stage = {...input,slots:stageSlots};
   const needsTargetSeed = input.mode==='damage' && (input.ranking ?? 'damage')==='damage' &&
    input.target>input.base && !seed;
   const targetSeed = needsTargetSeed
    ? searchCards({...stage,ranking:'gs'},{...options,timeLimitMs:Math.min(250,options.timeLimitMs ?? 250)},phase).best
    : seed;
   return {...searchCards(stage,options,phase,targetSeed),phase,preserved,modest:false};
  };
  if (slots.some(protect)) {
   const preferred = run(slots.map(slot => protect(slot) ? {...slot,locked:true,copyLimitExempt:slot.copyLimitExempt ?? slot.locked} : slot),true);
   if (preferred.best || !preferred.complete) return preferred;
  }
  return run(slots,false);
 };
 const existing = search(existingSlots,'existing');
 if (!canOpen || (input.mode === 'target' && !existing.complete && !existing.best)) return existing;
 if (!existing.best) return search(input.slots,'openings');
 const {best} = existing;
 let index = 0;
 const cards = input.slots.map(slot => slot.unopened ? null : best.cards[index++]);
 const plan = {...best,cards};
 return input.mode === 'target' ? {...existing,best:plan} : search(input.slots,'openings',plan);
}

function searchCostPlans(input:FitInput, options:SearchOptions):FitResult {
 const cost = input.cost!;
 const estimator = loadoutCostEstimator(cost,[]);
 const candidates = cost.ownedOnly ? input.candidates.filter(card =>
  (cost.stock[card.key] ?? 0) > 0 || estimator([card]).missing.length === 0) : input.candidates;
 const existingSlots = input.slots.filter(slot => !slot.unopened);
 const run = (slots:FitSlot[],phase:SocketPhase) => {
  const fit = {...input,slots,candidates,inventory:null};
  const estimate = loadoutCostEstimator(cost,slots);
  const quickOptions = {timeLimitMs:500};
  const ready = searchCards({...fit,cost:undefined,inventory:cost.stock},quickOptions,phase,undefined,phase === 'openings').best;
  const quick = ready ?? searchCards({...fit,cost:undefined},quickOptions,phase,undefined,phase === 'openings').best;
  const quickCost = quick && estimate(quick.cards);
  const seed = quick && quickCost && fitsCostConditions(quickCost,cost) ? {...quick,cost:quickCost} : undefined;
  return searchCards(fit,options,phase,seed,phase === 'openings');
 };
 const existing = run(existingSlots,'existing');
 const existingPlan = existing.best;
 let index = 0;
 const noOpening = existingPlan && {...existingPlan,
  cards:input.slots.map(slot => slot.unopened ? null : existingPlan.cards[index++])};
 const canOpen = input.slots.length !== existingSlots.length;
 const opening = canOpen ? run(input.slots,'openings') : undefined;
 const withOpening = opening?.best;
 const chooseOpening = !!withOpening && (!noOpening ||
  comparePlanCost(withOpening.cost!,noOpening.cost!) < 0 ||
  (comparePlanCost(withOpening.cost!,noOpening.cost!) === 0 && withOpening.changes < noOpening.changes));
 const selected = chooseOpening ? opening! : existing;
 const best = chooseOpening ? withOpening : noOpening;
 const alternate = chooseOpening ? noOpening : withOpening?.opened ? withOpening : undefined;
 return {...selected,best,alternate,complete:existing.complete && (!opening || opening.complete),
  phase:chooseOpening ? 'openings' : 'existing',preserved:false,modest:false};
}

type LiveSearch = {accept:(solution:Solution)=>void; floorGs:()=>number; pulse:()=>void; preferGs?:boolean};

export function searchLiveTarget(input:FitInput,onUpdate:(result:FitResult)=>void):FitResult {
 const cost = input.cost!;
 const estimate = loadoutCostEstimator(cost,[]);
 let existing:Solution|undefined;
 let opened:Solution|undefined;
 let closestGs:number|undefined;
 let lastUpdate = -Infinity;
 let pending = false;
 const compare = (a:Solution,b:Solution) => comparePlanCost(a.cost!,b.cost!) || a.changes-b.changes || a.gs-b.gs;
 const snapshot = (complete:boolean):FitResult => {
  const opens = !!opened && (!existing || compare(opened,existing)<0);
  return {best:opens ? opened : existing,alternate:opens ? existing : opened,closestGs,complete,
   excludedChanges:0,phase:opens ? 'openings' : 'existing',preserved:false,modest:false};
 };
 const publish = (force = false) => {
  const now = performance.now();
  if (!force && (!pending || now-lastUpdate < 200)) return;
  lastUpdate = now;
  pending = false;
  onUpdate(snapshot(false));
 };
 const live:LiveSearch = {
  pulse:publish,
  floorGs:() => existing || opened ? input.target-input.base : closestGs ?? -Infinity,
  accept(solution) {
   const firstGoal = !existing && !opened && input.base+solution.gs >= input.target;
   if (input.base+solution.gs < input.target) {
    if (existing || opened || solution.cost!.unpricedCards || solution.cost!.unknownFees ||
     (closestGs !== undefined && solution.gs <= closestGs)) return;
    closestGs = solution.gs;
   } else if (solution.opened) {
    if (opened && compare(solution,opened)>=0) return;
    opened = {...solution,cards:solution.cards.slice()};
   } else {
    if (existing && compare(solution,existing)>=0) return;
    existing = {...solution,cards:solution.cards.slice()};
   }
   pending = true;
   publish(firstGoal);
  },
 };
 // Try a small mix of affordable, high-GS and attribute cards before the full search.
 const preview = new Map<string,CardOption>();
 const costs = new Map(input.candidates.map(card => [card.key,estimate([card])]));
 for (const type of new Set(input.slots.map(slot => slot.type))) {
  const options = input.candidates.filter(card => card.card.equipSlot === type && card.gs !== null);
  const add = (cards:CardOption[]) => cards.forEach(card => preview.set(card.key,card));
  add(options.slice().sort((a,b) => comparePlanCost(costs.get(a.key)!,costs.get(b.key)!) || b.gs!-a.gs!).slice(0,8));
  add(options.slice().sort((a,b) => b.gs!-a.gs!).slice(0,5));
  for (const {key} of input.minimums) {
   const value = (card:CardOption) => key.startsWith('effect:') ? Number(key === 'effect:'+card.key) : card.metrics.get(key) ?? 0;
   add(options.filter(card=>value(card)>0).sort((a,b)=>value(b)-value(a)).slice(0,4));
  }
 }
 for (const slot of input.slots) if (slot.required) {
  const match = input.candidates.find(card=>card.key === slot.required?.key);
  if (match) preview.set(match.key,match);
 }
 const phase = input.slots.some(slot=>slot.unopened) ? 'openings' : 'existing';
 searchCards({...input,candidates:[...preview.values()]},{timeLimitMs:1600},phase,undefined,false,{...live,preferGs:true});
 publish(true);
 const result = searchCards(input,{timeLimitMs:Infinity},phase,undefined,false,live);
 return snapshot(result.complete);
}

function searchCards(input:FitInput, options:SearchOptions, phase:SocketPhase, startingPlan?:Solution, requireOpening = false, live?:LiveSearch):{best:Solution|undefined;complete:boolean;excludedChanges:number} {
 const {slots,candidates,inventory,minimums,mode,priority,target,base} = input;
 const estimate = input.cost ? loadoutCostEstimator(input.cost,slots) : undefined;
 const copyLimit = input.copyLimit;
 const copies = new Map<number,number>();
 const copyLimitExempt = slots.map(slot=>slot.copyLimitExempt ?? slot.locked);
 const damage = mode === 'damage' ? input.damage : undefined;
 const ranking = input.ranking ?? 'damage';
 const prioritizeAttribute = mode === 'attribute' || !!damage && ranking === 'attribute';
 const bannedIds = new Set(input.banned?.ids);
 const isBanned = (card:CardOption|null|undefined) =>
  !!card && !!input.banned && bannedIds.has(card.card.id % input.banned.cardStep);
 const dimensions = [...new Set([...minimums.map(floor => floor.key),...(prioritizeAttribute ? [priority] : []),...(damage ? [...damageStats,...damageAbilityStats] : [])])];
 const maxStat = dimensions.map(isDamageAbilityStat);
 const mergeStat = (a:number,b:number,dim:number)=>maxStat[dim] ? Math.max(a,b) : a+b;
 const scoreDamage = damage && ((stats:number[],bound?:number[])=>loadoutDamage(damage,key=>{
  const dim = dimensions.indexOf(key);
  return bound ? mergeStat(stats[dim],bound[dim+1],dim) : stats[dim];
 }));
 const floors = dimensions.map(key => Math.max(-Infinity,...minimums.filter(floor => floor.key === key).map(floor => floor.value)));
 const priorityIndex = dimensions.indexOf(priority);
 const remaining = new Map(Object.entries(inventory ?? {}));
 const eligible = candidates.filter(card => card.gs !== null && !isBanned(card) && (!inventory || (remaining.get(card.key) ?? 0) > 0));
 const eligibleKeys = new Set(eligible.map(card => card.key));
 const requiredOnly = new Set(input.requiredOnly);
 if (slots.some(({id,required,current,locked,type}) => {
  if (isBanned(required ?? (locked ? current : null))) return true;
  if (!required) return false;
  if (required.card.equipSlot !== type) return true;
  if (required.key === current?.key) return false;
  const canUseRequired = requiredOnly.has(id) && required.gs !== null &&
   (!inventory || (remaining.get(required.key) ?? 0) > 0);
  return locked || (!eligibleKeys.has(required.key) && !canUseRequired);
 })) return {best:undefined,complete:true,excludedChanges:0};
 // Visit affordable single-card changes first. The complete loadout is still priced
 // against shared stock, so this ordering never eliminates a candidate.
 const isolatedEstimate = input.cost && loadoutCostEstimator(input.cost,[]);
 const isolatedCosts = new Map<string,PlanCost>();
 function visitCost(card:CardOption|null) {
  const key = card?.key ?? '';
  const cached = isolatedCosts.get(key);
  if (cached) return cached;
  const cost = isolatedEstimate!([card]);
  isolatedCosts.set(key,cost);
  return cost;
 }
 const affordable = damage && input.cost && ((card:CardOption|null)=>
  Number(fitsCostConditions(visitCost(card),input.cost!)));
 const gsGroups = new Map<string,{rule:EquipmentGsRule;raw:number}>();
 const socketGsGroups = slots.map(slot=>{
  if(!slot.gsRule)return undefined;
  const key=slot.partKey ?? slot.id;
  const group=gsGroups.get(key) ?? {rule:slot.gsRule,raw:0};
  gsGroups.set(key,group);
  return group;
 });
 const pool = slots.map(slot => {
  const protectsAttribute = dimensions.some(key => key.startsWith('effect:')
   ? key === 'effect:'+slot.current?.key : (slot.current?.metrics.get(key) ?? 0)>0);
  const favorChanges = mode === 'target' && (!live?.preferGs || protectsAttribute);
  const options = slot.required ? [slot.required] : slot.locked ? [slot.current] :
   [isBanned(slot.current) ? null : slot.current,...eligible.filter(card => card.card.equipSlot === slot.type && card.key !== slot.current?.key),...(slot.current ? [null] : [])];
  const seen = new Set<string>();
  return options.map(card => {
   const change = Number(card?.key !== slot.current?.key);
   const rawGs = card?.gs ?? 0;
   const [minGs,gs] = slot.gsRule ? equipmentCardGsBounds(slot.gsRule,rawGs) : [rawGs,rawGs];
   const stats = dimensions.map(key => key.startsWith('effect:') ? Number('effect:'+card?.key === key) : (isDamageAbilityStat(key) ? card?.abilityDamage : card?.metrics)?.get(key) ?? 0);
   return {card,change,gs,minGs,rawGs,stats,damage:scoreDamage?.(stats) ?? 0};
  }).sort((a,b) => (favorChanges ? a.change - b.change : 0) ||
    (live?.preferGs && !protectsAttribute && input.cost
     ? Number(fitsCostConditions(visitCost(b.card),input.cost))-Number(fitsCostConditions(visitCost(a.card),input.cost)) ||
      Number(!!b.card && (input.cost.stock[b.card.key] ?? 0)>0)-Number(!!a.card && (input.cost.stock[a.card.key] ?? 0)>0) || b.gs-a.gs
     : 0) ||
    (affordable ? affordable(b.card)-affordable(a.card) : 0) ||
    (damage && ranking==='gs' ? b.gs-a.gs : 0) ||
    (damage && prioritizeAttribute ? b.stats[priorityIndex]-a.stats[priorityIndex] : 0) || b.damage-a.damage ||
    (isolatedEstimate ? comparePlanCost(visitCost(a.card),visitCost(b.card)) : 0) ||
    (mode==='attribute' ? b.stats[priorityIndex]-a.stats[priorityIndex] : 0) || b.gs-a.gs)
   .filter(option => {
    const signature = inventory || estimate || copyLimit ? option.card?.key ?? '' : JSON.stringify([option.change,option.rawGs,option.stats]);
    if (seen.has(signature)) return false;
    seen.add(signature);
    return true;
   });
 });
 // Consecutive sockets with the same choices are interchangeable for scoring and constraints.
 const interchangeable = slots.map((slot,index) => {
  const previous = slots[index-1];
  return (mode === 'target' || mode === 'damage') && previous && slot.type === previous.type &&
   slot.current?.key === previous.current?.key && slot.required?.key === previous.required?.key && slot.locked === previous.locked &&
   socketGsGroups[index]===socketGsGroups[index-1]&&copyLimitExempt[index]===copyLimitExempt[index-1] && !!slot.unopened === !!previous.unopened;
 });
 const upper = Array.from({length:slots.length + 1},() =>
  Array.from({length:slots.length + 1},() => Array(dimensions.length + 1).fill(0) as number[]));
 const lowerGs = Array(slots.length + 1).fill(0) as number[];
 const extendBound = (suffix:number,value:number,dim:number) =>
  value===-Infinity || suffix===-Infinity ? -Infinity : dim===0 ? suffix+value : mergeStat(suffix,value,dim-1);
 for (let index = slots.length - 1; index >= 0; index--) {
  lowerGs[index] = lowerGs[index+1] + Math.min(...pool[index].map(option => option.minGs));
  const bestByChange = [0,1].map(changed => {
   const eligible = pool[index].filter(option => option.change === changed);
   return [Math.max(...eligible.map(option => option.gs)),
    ...dimensions.map((_,dim) => Math.max(...eligible.map(option => option.stats[dim])))];
  });
  for (let budget = 0; budget <= slots.length; budget++) {
   upper[index][budget] = upper[index+1][budget].map((limit,dim) => Math.max(
    extendBound(limit,bestByChange[0][dim],dim),
    budget ? extendBound(upper[index+1][budget-1][dim],bestByChange[1][dim],dim) : -Infinity
   ));
  }
 }
 let best = startingPlan;
 const path:(CardOption|null)[] = [];
 const lastOpening = slots.reduce((last,slot,index) => slot.unopened ? index : last,-1);
 let visits = 0;
 let cachedStates = 0;
 let complete = true;
 let excludedChanges = 0;
 const deadline = performance.now() + (options.timeLimitMs ?? (mode === 'target' ? 1100 : 700));
 const visited = Array.from({length:slots.length},() => new Map<string,number>());
 const reaches = (gs:number) => base + gs >= target;
 const exactTargetFound = (maxChanges:number) => !estimate && mode === 'target' && best !== undefined &&
  best.changes <= maxChanges && base + best.gs === target && best.opened === 0;
 const better = (gs:number,changes:number,attribute:number,opened:number,cost?:PlanCost,hit?:number) => {
  if (!best) return true;
  if (hit !== undefined && best.damage !== undefined) {
   if (ranking==='gs' && gs!==best.gs) return gs>best.gs;
   if (ranking==='attribute' && Math.abs(attribute-best.attribute)>1e-8) return attribute>best.attribute;
   if (hit !== best.damage) return hit > best.damage;
   if (changes !== best.changes) return changes < best.changes;
   if (opened !== best.opened) return opened < best.opened;
   return !!(cost && best.cost && comparePlanCost(cost,best.cost)<0);
  }
  if (cost && best.cost) {
   const delta = comparePlanCost(cost,best.cost);
   if (delta) return delta < 0;
  }
  if (mode === 'target') return changes < best.changes ||
   (changes === best.changes && (gs < best.gs || (gs === best.gs && opened < best.opened)));
  if (mode === 'attribute' && Math.abs(attribute-best.attribute) > 1e-8) return attribute > best.attribute;
  return gs > best.gs || (gs === best.gs && (changes < best.changes || (changes === best.changes && opened < best.opened)));
 };
 function search(index:number, gs:number, changes:number, stats:number[], maxChanges:number, opened:number, previousChoice:number) {
  if (opened > (input.maxOpenings ?? Infinity) || !complete || exactTargetFound(maxChanges)) return;
  if ((++visits & 255) === 0) {
   live?.pulse();
   if (performance.now() > deadline) {
    complete = false;
    return;
   }
  }
  if (requireOpening && !opened && index > lastOpening) return;
  const budget = maxChanges - changes;
  if (budget < 0) return;
  const bound = upper[index][budget];
  if (floors.some((floor,dim) => stats[dim] + bound[dim+1] + 1e-8 < floor)) return;
  const max = gs + bound[0];
  if (live) {
   if (max < live.floorGs()) return;
  } else if (mode === 'target') {
   const min = gs + lowerGs[index];
   if (!reaches(max) || (!estimate && best && maxChanges === best.changes && (min > best.gs || (min === best.gs && opened >= best.opened)))) return;
  } else if (mode === 'damage' && scoreDamage) {
   if (!reaches(max)) return;
   if (best?.damage !== undefined) {
    const maxAttribute = (stats[priorityIndex] ?? 0)+(bound[priorityIndex+1] ?? 0);
    const primaryGap = ranking==='gs' ? max-best.gs : ranking==='attribute' ? maxAttribute-best.attribute : 0;
    if (primaryGap < -1e-8 || (primaryGap<=1e-8 && scoreDamage(stats,bound)<best.damage-1e-8)) return;
   }
  } else if (best) {
   if (mode === 'attribute') {
    const maxAttribute = stats[priorityIndex] + bound[priorityIndex+1];
    if (maxAttribute < best.attribute - 1e-8 || (maxAttribute <= best.attribute + 1e-8 && max < best.gs)) return;
   } else if (max < best.gs || (max === best.gs && (changes > best.changes || (changes === best.changes && opened >= best.opened)))) return;
  }
  if (index === slots.length) {
   const attribute = stats[priorityIndex] ?? 0;
   if (!live && mode === 'target' && estimate && changes !== maxChanges) return;
   const cost = estimate?.(path);
   if (cost && input.cost && !fitsCostConditions(cost,input.cost)) return;
   if (mode === 'damage' && cost && input.cost?.maxPoints !== undefined &&
    cost.points+cost.purchasePoints+cost.medalPoints > input.cost.maxPoints) return;
   if (live) {live.accept({cards:path,gs,changes,attribute,opened,cost});return;}
   const hit = scoreDamage?.(stats);
   if (better(gs,changes,attribute,opened,cost,hit)) best = {cards:path.slice(),gs,changes,attribute,opened,damage:hit,cost};
   return;
  }
  const firstChoice = interchangeable[index] ? previousChoice : 0;
  if (!inventory && !estimate && !copyLimit) {
   const signature = [gs,opened,firstChoice,...stats,...Array.from(gsGroups.values(),group=>group.raw)].join(':');
   const previousChanges = visited[index].get(signature);
   if (previousChanges !== undefined && previousChanges <= changes) return;
   if (previousChanges !== undefined || cachedStates < 200000) {
    visited[index].set(signature,changes);
    if (previousChanges === undefined) cachedStates++;
   }
  }
  for (let choice = firstChoice; choice < pool[index].length; choice++) {
   const option = pool[index][choice];
   if (mode === 'target' && option.change > budget) break;
   const key = option.card?.key;
   const available = key ? remaining.get(key) ?? 0 : 0;
   if (inventory && key && available <= 0) continue;
   const baseId = copyLimit && !copyLimitExempt[index] && option.card ? option.card.card.id%copyLimit.cardStep : undefined;
   const used = baseId === undefined ? 0 : copies.get(baseId) ?? 0;
   if (copyLimit && baseId !== undefined && used >= copyLimit.count) continue;
   if (inventory && key) remaining.set(key,available-1);
   if (baseId !== undefined) copies.set(baseId,used+1);
   const group=socketGsGroups[index];
   const addedGs=group ? equipmentCardGs(group.rule,group.raw+option.rawGs)-equipmentCardGs(group.rule,group.raw) : option.rawGs;
   if(group)group.raw+=option.rawGs;
   path.push(option.card);
   search(index+1,gs+addedGs,changes+option.change,stats.map((value,dim) => mergeStat(value,option.stats[dim],dim)),maxChanges,
    opened + Number(!!slots[index].unopened && option.card !== null),choice);
   path.pop();
   if(group)group.raw-=option.rawGs;
   if (baseId !== undefined) copies.set(baseId,used);
   if (inventory && key) remaining.set(key,available);
   if (!complete || exactTargetFound(maxChanges)) break;
  }
 }
 const zeroStats = dimensions.map(() => 0);
 if (live) {
  search(0,0,0,zeroStats,slots.length,0,0);
 } else if (mode === 'target') {
  const maxEditable = pool.filter(options => options.some(option => option.change > 0)).length;
  // Exhaust every smaller change budget before considering a larger one.
  for (let budget = 0; budget <= maxEditable; budget++) {
   for (const states of visited) states.clear();
   cachedStates = 0;
   options.onRound?.(budget,phase);
   search(0,0,0,zeroStats,budget,0,0);
   const minimumCost = !estimate || best?.cost?.order.every(value => value === 0);
   if (!complete || (best && best.changes <= budget && minimumCost)) break;
   if (!best) excludedChanges++;
  }
 } else {
  search(0,0,0,zeroStats,slots.length,0,0);
 }
 return {best,complete,excludedChanges};
}
