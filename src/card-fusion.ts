import fusion from './data/hans-card-fusion.json' with {type:'json'};
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import {cardEffects,isRaidOnlyCard} from './laps.ts';
import type {Card,LapRules} from './types';

export type FusionTier='normal'|'mini'|'mvp';
export interface FusionRow{card:Card;tier:FusionTier;percent:boolean;levels:number[]}
export interface FusionStat{stat:string;label:string;count:number}

export const FUSION_SOURCE={source:fusion.source,version:fusion.version,fetchedAt:fusion.fetchedAt};
export const FUSION_LEVELS=['改⁵','+1','+2','+3','+4','+5'] as const;
export const TIER_LABELS:Record<FusionTier,string>={mvp:'王卡',mini:'小王',normal:'一般'};
export const FUSION_RULES=fusion;

const miniIds=new Set<number>(fusion.tiers.mini);
const mvpIds=new Set<number>(fusion.tiers.mvp);
const blockedIds=new Set<number>(fusion.notFusable);
const roundedStats=new Set(['str','agi','vit','int','dex','luk','extraProjectiles','revives']);
const labels=statLabels as Record<string,{label:string}>;
const STAT_PRIORITY=['bossEliteMult','bossUndeadMult','critMult','critChance','damageMult','haste','castHaste','areaMult','pickupRadius','damageReduction','maxHpPct','doubleChance'];

export function fusionTier(card:Card):FusionTier{
  return mvpIds.has(card.id)?'mvp':miniIds.has(card.id)?'mini':'normal';
}

export function canFuse(card:Card):boolean{
  return !card.raidVariant&&!isRaidOnlyCard(card)&&!blockedIds.has(card.id);
}

export function statLabel(stat:string):string{
  return labels[stat]?.label??stat;
}

/** Multiplier relative to the card's base values; level 0 is 改⁵. */
export function levelMultiplier(tier:FusionTier,level:number):number{
  return level<=0?fusion.multipliers.base:fusion.multipliers[tier][Math.min(level,fusion.plus.max)-1];
}

/** Cards of 改⁵ and fee points needed to reach one card at the given level. */
export function levelCost(level:number):{cards:number;fee:number}{
  let cards=1;
  let fee=0;
  for(let step=1;step<=Math.min(level,fusion.plus.max);step++){
    const need=step===1?fusion.plus.first:fusion.plus.next;
    cards*=need;
    fee=fee*need+fusion.plus.fees[step-1];
  }
  return {cards,fee};
}

function round(value:number):number{
  return Math.round((value+Number.EPSILON)*100)/100;
}

function statIndex(card:Card,stat:string):number{
  return card.effects.findIndex(effect=>effect.stat===stat);
}

export function fusionRow(card:Card,stat:string):FusionRow|null{
  const index=statIndex(card,stat);
  if(index===-1||!canFuse(card))return null;
  const tier=fusionTier(card);
  const percent=card.bonuses[index]?.trim().endsWith('%')??true;
  const base=card.effects[index].value*(percent?100:1);
  const levels=FUSION_LEVELS.map((_,level)=>{
    const scaled=base*levelMultiplier(tier,level);
    return round(roundedStats.has(stat)?Math.round(scaled):scaled);
  });
  return {card,tier,percent,levels};
}

export function fusionRows(cards:Card[],stat:string):FusionRow[]{
  return cards.flatMap(card=>{const row=fusionRow(card,stat);return row?[row]:[];});
}

/** Attributes carried by at least one fusable card, common ones first. */
export function fusionStats(cards:Card[]):FusionStat[]{
  const counts=new Map<string,number>();
  for(const card of cards){
    if(!canFuse(card))continue;
    for(const stat of new Set(card.effects.map(effect=>effect.stat)))counts.set(stat,(counts.get(stat)||0)+1);
  }
  const rank=(stat:string)=>{const index=STAT_PRIORITY.indexOf(stat);return index===-1?STAT_PRIORITY.length:index;};
  return [...counts].map(([stat,count])=>({stat,label:statLabel(stat),count}))
    .sort((a,b)=>rank(a.stat)-rank(b.stat)||b.count-a.count||a.label.localeCompare(b.label,'zh-Hant'));
}

/** First level whose value reaches the target, or -1 when the card never does. */
export function catchUpLevel(levels:number[],target:number):number{
  return levels.findIndex(value=>value>=target-0.005);
}

export function bestRow(rows:FusionRow[],tier?:FusionTier):FusionRow|undefined{
  return rows.filter(row=>!tier||row.tier===tier).reduce<FusionRow|undefined>((best,row)=>!best||row.levels[0]>best.levels[0]?row:best,undefined);
}

export function formatValue(value:number,percent:boolean,digits=2):string{
  const text=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:digits}).format(Math.abs(value));
  return (value<0?'-':'+')+text+(percent?'%':'');
}

function trim(value:number,digits:number):string{
  return String(Number(value.toFixed(digits)));
}

/** 2,500,000 → 250萬；360,500,000 → 3.605億 */
export function formatFee(value:number):string{
  if(value<=0)return '—';
  if(value>=1e8)return trim(value/1e8,4)+'億';
  if(value>=1e4)return trim(value/1e4,2)+'萬';
  return String(value);
}

/** Effect lines of a fused card other than the chosen attribute. */
export function otherEffects(card:Card,stat:string,rules:LapRules,tier:FusionTier,level:number):string[]{
  const lines=cardEffects(card,rules,1,levelMultiplier(tier,level));
  return lines.filter((_,index)=>card.effects[index]?.stat!==stat);
}

export function fusionCardName(card:Card):string{
  return card.name.replace(/卡片$/,'');
}
