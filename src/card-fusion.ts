import {formatPrice} from './format-price.ts';
import fusion from './data/hans-card-fusion.json' with {type:'json'};
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import {cardEffects,isRaidOnlyCard} from './laps.ts';
import type {Card,LapRules} from './types';
import {BOSS_GROUP,BOSS_GROUP_DEFINITION} from './boss-damage.ts';
import {chapter4CardMultiplier} from './chapter4-live.ts';
export {BOSS_GROUP} from './boss-damage.ts';

export type FusionTier='normal'|'mini'|'mvp'|'hidden';
/** `levels` always has 改⁵ and +1～+5; only indexes up to `max` can actually be fused. */
export interface FusionRow{card:Card;tier:FusionTier;percent:boolean;levels:number[];max:number;note?:string}
export interface FusionStat{stat:string;label:string;count:number}

export const FUSION_SOURCE={source:fusion.source,version:fusion.version,fetchedAt:fusion.fetchedAt};
export const FUSION_LEVELS=['改⁵','+1','+2','+3','+4','+5'] as const;
export const TIER_LABELS:Record<FusionTier,string>={mvp:'王卡',hidden:'隱藏王',mini:'小王',normal:'一般'};
export const FUSION_RULES=fusion;

const miniIds=new Set<number>(fusion.tiers.mini);
const mvpIds=new Set<number>(fusion.tiers.mvp);
const hiddenIds=new Set<number>(fusion.tiers.hidden);
const blockedIds=new Set<number>(fusion.notFusable);
const roundedStats=new Set(['str','agi','vit','int','dex','luk','extraProjectiles','revives']);
const labels=statLabels as Record<string,{label:string}>;
/** 遊戲把「對頭目」增傷分別綁在菁英怪、不死系上，兩個都對頭目生效；這裡合併成一個「頭目增傷」方便比較。 */
const GROUPS:Record<string,{label:string;members:Record<string,string>}>={[BOSS_GROUP]:BOSS_GROUP_DEFINITION};
const STAT_PRIORITY=[BOSS_GROUP,'critMult','critChance','damageMult','haste','castHaste','areaMult','pickupRadius','damageReduction','maxHpPct','doubleChance'];

export function fusionTier(card:Card):FusionTier{
  return hiddenIds.has(card.id)?'hidden':mvpIds.has(card.id)?'mvp':miniIds.has(card.id)?'mini':'normal';
}

/** Highest +N the server allows for this tier or card-specific override (一般／小王 +3，王卡／隱藏王 +5；卡崙 4324 例外 +5). */
export function plusMax(tier:FusionTier,cardId?:number):number{
  if(cardId!==undefined){
    const override=(fusion.plus as {maxId?:Record<string,number>}).maxId?.[String(cardId)];
    if(override!=null&&Number.isFinite(override)&&override>0)return Math.min(fusion.plus.max,override);
  }
  return fusion.plus.maxBy[tier];
}

export function canFuse(card:Card):boolean{
  return !card.raidVariant&&!isRaidOnlyCard(card)&&!blockedIds.has(card.id);
}

export function statLabel(stat:string):string{
  if(GROUPS[stat])return GROUPS[stat].label;
  return labels[stat]?.label??stat;
}

/** Multiplier relative to the card's base values; level 0 is 改⁵. */
export function levelMultiplier(tier:FusionTier,level:number,cardId?:number):number{
  if(cardId===4144)return level<=0?6:6+2*Math.min(level,fusion.plus.max);
  const c4=cardId===undefined?undefined:chapter4CardMultiplier(cardId,level<=0?6:7+Math.min(level,fusion.plus.max));
  return c4??(level<=0?fusion.multipliers.base:fusion.multipliers[tier][Math.min(level,fusion.plus.max)-1]);
}

/** 伺服器手續費倍率（一般 ×0.1；小王 ×0.2 待驗證）。沒有列的分級（隱藏王）或倍率不在 0～1 之間照原價。 */
export function feeMultiplier(tier:FusionTier):number{
  const multiplier=(fusion.feeMul as Record<string,unknown>)[tier];
  return typeof multiplier==='number'&&multiplier>=0&&multiplier<=1?multiplier:1;
}

/** 同伺服器 feeOf：原價 × 倍率，四捨五入、至少 1；原價為 0 維持 0。 */
export function scaleFee(fee:number,tier:FusionTier):number{
  const multiplier=feeMultiplier(tier);
  return fee>0&&multiplier!==1?Math.max(1,Math.round(fee*multiplier)):fee;
}

/** 這個分級的手續費倍率是否尚未經遊戲視窗核對。 */
export function feeMultiplierPending(tier:FusionTier):boolean{
  return (fusion.feeMul.pending as string[]).includes(tier)&&feeMultiplier(tier)!==1;
}

/** Cards of 改⁵ and fee points needed to reach one card at the given level; every step takes `need[tier]` cards. */
export function levelCost(level:number,tier:FusionTier,cardId?:number):{cards:number;fee:number}{
  const need=fusion.need[tier];
  let cards=1;
  let fee=0;
  for(let step=1;step<=Math.min(level,plusMax(tier,cardId));step++){
    cards*=need;
    fee=fee*need+scaleFee(fusion.plus.fees[step-1],tier);
  }
  return {cards,fee};
}

function round(value:number):number{
  return Math.round((value+Number.EPSILON)*100)/100;
}

function statIndex(card:Card,stat:string):number{
  const group=GROUPS[stat];
  return card.effects.findIndex(effect=>group?effect.stat in group.members:effect.stat===stat);
}

const pointStats=new Set(['haste','castHaste']);
export function fusionRow(card:Card,stat:string):FusionRow|null{
  const index=statIndex(card,stat);
  if(index===-1||!canFuse(card))return null;
  const tier=fusionTier(card);
  const isPoint=pointStats.has(card.effects[index].stat);
  const percent=isPoint?false:(card.bonuses[index]?.trim().endsWith('%')??true);
  const base=card.effects[index].value*(percent||isPoint?100:1);
  const levels=FUSION_LEVELS.map((_,level)=>{
    const scaled=base*levelMultiplier(tier,level,card.id);
    return round(roundedStats.has(stat)?Math.round(scaled):scaled);
  });
  const group=GROUPS[stat];
  return {card,tier,percent,levels,max:plusMax(tier,card.id),note:group?group.members[card.effects[index].stat]:undefined};
}

export function fusionRows(cards:Card[],stat:string):FusionRow[]{
  return cards.flatMap(card=>{const row=fusionRow(card,stat);return row?[row]:[];});
}

/** Attributes carried by at least one fusable card, common ones first. */
export function fusionStats(cards:Card[]):FusionStat[]{
  const counts=new Map<string,number>();
  for(const card of cards){
    if(!canFuse(card))continue;
    const memberOf=(stat:string)=>Object.keys(GROUPS).find(id=>stat in GROUPS[id].members)||stat;
    for(const stat of new Set(card.effects.map(effect=>memberOf(effect.stat))))counts.set(stat,(counts.get(stat)||0)+1);
  }
  const rank=(stat:string)=>{const index=STAT_PRIORITY.indexOf(stat);return index===-1?STAT_PRIORITY.length:index;};
  return [...counts].map(([stat,count])=>({stat,label:statLabel(stat),count}))
    .sort((a,b)=>rank(a.stat)-rank(b.stat)||b.count-a.count||a.label.localeCompare(b.label,'zh-Hant'));
}

/** First level whose value reaches the target, or -1 when the card never does. */
export function catchUpLevel(levels:number[],target:number):number{
  return levels.findIndex(value=>value>=target-0.005);
}

export function bestRow(rows:FusionRow[],tier?:FusionTier|FusionTier[]):FusionRow|undefined{
  const tiers=tier===undefined?null:Array.isArray(tier)?tier:[tier];
  return rows.filter(row=>!tiers||tiers.includes(row.tier)).reduce<FusionRow|undefined>((best,row)=>!best||row.levels[0]>best.levels[0]?row:best,undefined);
}

/** Value of the highest level this card can reach. */
export function topValue(row:FusionRow):number{
  return row.levels[row.max];
}

export function formatValue(value:number,percent:boolean,digits=2):string{
  const text=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:digits}).format(Math.abs(value));
  return (value<0?'-':'+')+text+(percent?'%':'');
}

export function formatFee(value:number):string{
  return value>0?formatPrice(value):'—';
}

/** Effect lines of a fused card other than the chosen attribute. */
export function otherEffects(card:Card,stat:string,rules:LapRules,tier:FusionTier,level:number):string[]{
  const lines=cardEffects(card,rules,1,levelMultiplier(tier,level,card.id));
  const group=GROUPS[stat];
  return lines.filter((_,index)=>{const own=card.effects[index]?.stat;return group?!(own in group.members):own!==stat;});
}

export function fusionCardName(card:Card):string{
  return card.name.replace(/卡片$/,'');
}
