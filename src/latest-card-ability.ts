import type {Card} from './types.ts';
import {releaseCardEvidence,type ReleaseBundle} from './game-release-data.ts';
import {cardSets,abilityTags,abilityTriggers,type AbilityTrigger} from './card-abilities.ts';
import triggerData from './data/jerry-reference-card-triggers.json' with {type:'json'};
import {OPENING_SKILL,PORING_ABILITY_TEXT} from './v0220.ts';

/** Display-only rank mapping from the exact 22-row HANS 0.38 card data.
 * The pinned wiki maps Hell IV and V to the same special ability row, not
 * the same base-card multiplier. Higher-difficulty +N is not established. */
export function latestAbilityRank(card:Pick<Card,'raidVariant'|'raidDifficulty'>,lap:number,plus:number):number|null{
 if(!Number.isInteger(plus)||plus<0||plus>5)return null;
 if(card.raidVariant){
  const difficulty=card.raidDifficulty??0;
  if(!Number.isInteger(difficulty)||difficulty<0||difficulty>6||difficulty>0&&plus>0)return null;
  return difficulty>0?12+Math.min(difficulty,5):plus>0?17+plus:7;
 }
 if(!Number.isInteger(lap)||lap<1||lap>6||plus>0&&lap!==6)return null;
 return plus>0?7+plus:lap;
}
export function latestAbilityRankLabel(rank:number,difficulty?:number){
 if(rank===17&&difficulty===6)return '地獄Ⅴ';
 return rank===1?'未改造':rank<=6?'改 '+(rank-1):rank===7?'副本版':rank<=12?'改⁵＋'+(rank-7):rank<=17?['惡夢','地獄','地獄Ⅱ','地獄Ⅲ','地獄Ⅳ'][rank-13]:'副本＋'+(rank-17);
}
const plain=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
export function latestAbilityDisplay(mechanics:ReleaseBundle,baseId:number,rank:number|null){
 const e=releaseCardEvidence(mechanics,String(baseId));
 if(!e.levels.length&&!e.special.length&&!e.descriptions.length)return {status:'absent' as const};
 const descriptions=e.special.length?e.special:e.descriptions;
 if(rank===null||!Number.isInteger(rank)||rank<1||rank>22||e.levels.length!==22||descriptions.length!==22||!!e.special.length===!!e.descriptions.length||!plain(e.levels[rank-1])||!descriptions[rank-1]?.trim())return {status:'unknown' as const};
 const discovery=typeof e.discovery==='number'&&Number.isFinite(e.discovery)&&e.discovery>0?e.discovery:null;
 return {status:'known' as const,rank,description:descriptions[rank-1],discovery};
}

/** Existing two-card effects have the same ten membership recipes in the
 * pinned wiki. Use only the selected exact latest parameters for the values. */
export function latestPairEffect(mechanics:ReleaseBundle,sealed:number,rank:number|null):string|undefined{
 if(rank===null||rank<1||rank>22||!Number.isInteger(rank))return undefined;
 const row=releaseCardEvidence(mechanics,String(sealed)).levels[rank-1];
 if(!plain(row)||Object.values(row).some(v=>typeof v!=='number'||!Number.isFinite(v)))return undefined;
 const set=cardSets.find(s=>s.sealed===sealed);if(!set)return undefined;
 try{const value=set.effect(row as Record<string,number>);return /NaN|undefined|Infinity/.test(value)?undefined:value}catch{return undefined}
}

/** Pinned exact card trigger classifications from the upstream wiki's
 * card-abilities.ts. Used for UI display and filtering only. */
export const latestAbilityTriggers={...abilityTriggers,passive:'常駐'} as const;
const triggerTable=triggerData.cards as Record<string,{trigger:AbilityTrigger|'passive';tags?:string[]}>;
export function latestAbilityMeta(id:number){
 const meta=triggerTable[String(id)];
 if(!meta||!Object.hasOwn(latestAbilityTriggers,meta.trigger))return null;
 return {trigger:meta.trigger,label:latestAbilityTriggers[meta.trigger],tags:(meta.tags??[]).flatMap(tag=>Object.hasOwn(abilityTags,tag)?[abilityTags[tag as keyof typeof abilityTags]]:[])};
}
export function latestAbilitySearchLines(mechanics:ReleaseBundle,id:number):string[]{
 const meta=latestAbilityMeta(id);
 if(id===OPENING_SKILL.cardId)return [...(meta?[meta.label,...meta.tags]:[]),PORING_ABILITY_TEXT];
 const entry=latestAbilityDisplay(mechanics,id,1);
 if(entry.status!=='known')return [];
 return [...(entry.discovery?['發現率（尋寶率）']:[]),...(meta?[meta.label,...meta.tags]:[]),entry.description];
}
