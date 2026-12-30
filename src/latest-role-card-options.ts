import type {Catalog,Card,LapRules} from './types.ts';
import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
import {checkpointCardCoverage} from './checkpoint-card-coverage.ts';
import {catalogCardVariants} from './card-ranking.ts';
import {cardName} from './laps.ts';
import {cardVersionKey,loadoutCardGs,type CardOption,type FitSlot} from './card-loadout.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {RAID_GS_RULES} from './card-gs-rules.ts';
import {displayCardEffects,displayCardMultiplier,displayCardPlusLimit,displayCardScore,displayCardStatValue} from './latest-card-math.ts';
import {latestAbilityDisplay,latestAbilityRank} from './latest-card-ability.ts';
import {OPENING_SKILL,PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT} from './v0220.ts';

const slots=new Set(['headgear','weapon','shield','armor','garment','shoes','accessory']);
const points=new Set(['haste','castHaste']);
const numberSuffix=/([+-]\d+(?:\.\d+)?)(%| HP\/s)?$/;
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

export type PassiveEvidence=
 |{status:'known';percent:number;condition:'unconditional'|'hp-at-most-40-percent'}
 |{status:'not-registered'}
 |{status:'unknown';reason:string};
export type LatestRoleCardOption=CardOption&{
 /** Only card base values + explicitly audited passive registrations.
  * All trigger-dependent effects and interactions remain separate. */
 readonly referenceOnly:true;readonly liveGameVerified:false;
 readonly rank:number|null;
 readonly metricUnknown:readonly string[];
 readonly statInputsKnown:boolean;
 readonly gsStatus:'estimated'|'unknown';
 readonly passiveEvidence:{lifesteal:PassiveEvidence;lowHpDamage:PassiveEvidence};
 readonly effectStatus:'pending-runtime'|'fixed-opening-choice'|'no-registration'|'unknown';
};
export type LatestRoleCardResolution=
 |{status:'empty';key:null}
 |{status:'matched';key:string;option:LatestRoleCardOption;statInputsKnown:boolean}
 |{status:'unknown';key:string;reason:'source-unavailable'|'invalid-key'|'card-unregistered'|'rank-unregistered'|'wrong-slot'|'slot-type-unregistered'|'duplicate-slot'};
export type LatestRoleCardOptionsResult=
 |{status:'ready';options:LatestRoleCardOption[];byKey:ReadonlyMap<string,LatestRoleCardOption>;rules:LapRules;job:string;
  sourceVersion:string;liveGameVerified:false;resolveSaved:(key:string|null|undefined,slotType:string)=>LatestRoleCardResolution}
 |{status:'unknown';reason:string;options:[];liveGameVerified:false;resolveSaved:(key:string|null|undefined,slotType:string)=>LatestRoleCardResolution};
const unavailable=(reason:string):LatestRoleCardOptionsResult=>({status:'unknown',reason,options:[],liveGameVerified:false,
 resolveSaved(key){return !key?{status:'empty',key:null}:{status:'unknown',key,reason:'source-unavailable'}}});
const none:PassiveEvidence={status:'not-registered'};
const unknown=(reason:string):PassiveEvidence=>({status:'unknown',reason});

/** Passive fields correspond to two exact named mechanics. Values are validated
 * simultaneously against the 22-rank text + params + the available 17-row
 * legacy array. Absence in a short array is not silently converted to zero. */
function passiveFor(bundle:ReleaseBundle,id:number,rank:number|null,description:string|null,field:'lifesteal'|'lowHpDamage'):PassiveEvidence{
 const abilities=bundle['src/data/hans-card-abilities.json'];
 if(!record(abilities))return unknown('卡片能力資料未確認');
 const entry=abilities[String(id)];
 const isKnown=(field==='lifesteal'&&id===4134)||(field==='lowHpDamage'&&id===4441);
 if(!isKnown)return record(entry)&&Object.hasOwn(entry,field)?unknown('尚無可核對的被動能力規則'):none;
 if(!record(entry)||rank===null||!description||!Array.isArray(entry.levels)||entry.levels.length!==22)return unknown('此階被動資料未確認');
 const table=entry[field],params=entry.levels[rank-1];
 const param=record(params)?params[field==='lifesteal'?'ls':'low']:undefined;
 const match=description.match(field==='lifesteal'?/吸血\s*\+([\d.]+)%/:/低 HP（40% 以下）時傷害\s*\+([\d.]+)%/);
 if(!finite(param)||param<0||!match||Math.abs(Number(match[1])-param*100)>0.005||!Array.isArray(table)||table.length!==17||
  (rank<=table.length&&(!finite(table[rank-1])||Math.abs(table[rank-1]-param)>1e-10)))return unknown('被動文字與精確數值未能核對');
 return {status:'known',percent:param*100,condition:field==='lifesteal'?'unconditional':'hp-at-most-40-percent'};
}
const unknownValue=(x:PassiveEvidence)=>x.status==='unknown';
const percent=(x:PassiveEvidence)=>x.status==='known'?x.percent:0;

/** The game panel shows scaled values rounded to two decimals, but a latest
 * role's input uses the exact registered value (including per-stat raid
 * correction, integer-stat rounding, and point/percent unit conversion).
 * A missing/nonmatching bonus is explicitly tracked, not assumed 0. */
function metricValues(card:Card,rules:LapRules,lap:number,plus:number,bundle:ReleaseBundle){
 const metrics=new Map<string,number>(),metricUnknown:string[]=[];
 const lines=displayCardEffects(card,rules,lap,plus,bundle);
 if(lines.length!==card.bonuses.length||card.effects.length!==card.bonuses.length)return {lines,metrics,metricUnknown:['卡片基礎能力未確認']};
 if(new Set(card.effects.map(e=>e.stat)).size!==card.effects.length)return {lines,metrics,metricUnknown:['卡片重複屬性未確認']};
 for(const [index,e] of card.effects.entries()){
  const name=card.bonuses[index],match=name.match(numberSuffix);
  const rendered=lines[index].match(numberSuffix);
  const value=displayCardStatValue(card,rules,lap,plus,[e.stat],bundle);
  if(!match||!rendered||value===null||match[2]!==rendered[2]){metricUnknown.push(name);continue;}
  const n=value*(match[2]==='%'||points.has(e.stat)?100:1);
  // The visible text comes from the same exact independently tested formula.
  if(!finite(n)||Math.abs(Number(rendered[1])-n)>0.005000001){metricUnknown.push(name);continue;}
  metrics.set(e.stat+(match[2]??''),n);
 }
 return {lines,metrics,metricUnknown};
}

function makeOption(card:Card,rules:LapRules,job:string,lap:number,plus:number,bundle:ReleaseBundle):LatestRoleCardOption{
 const baseId=card.raidVariant?card.id%rules.cardStep:card.id,rank=latestAbilityRank(card,lap,plus);
 const {lines,metrics,metricUnknown}=metricValues(card,rules,lap,plus,bundle);
 const exact=latestAbilityDisplay(bundle,baseId,rank);
 const desc=exact.status==='known'?exact.description:null;
 const lifesteal=passiveFor(bundle,baseId,rank,desc,'lifesteal'),lowHpDamage=passiveFor(bundle,baseId,rank,desc,'lowHpDamage');
 const effectStatus:LatestRoleCardOption['effectStatus']=baseId===OPENING_SKILL.cardId?'fixed-opening-choice':
  exact.status==='known'?'pending-runtime':exact.status==='unknown'?'unknown':'no-registration';
 const gs=displayCardScore(card,rules,lap,plus,job,bundle);
 const special=baseId===OPENING_SKILL.cardId?[PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT]:desc?[desc]:[];
 const version=card.raidVariant?plus?'副本＋'+plus:(RAID_DIFFICULTIES.find(d=>d.id===card.raidDifficulty)?.name??'副本')+'副本':plus?'改⁵＋'+plus:rules.labels[lap-1];
 return {key:cardVersionKey(card,lap,plus),card,raidTier:card.raidVariant?RAID_GS_RULES[baseId]?.rank:undefined,plus,lap:card.raidVariant||plus?null:lap,version,
  lines,metrics,special,
  // Unconditional and conditional passive fields above are explicit;
  // never route a latest trigger to a legacy ability damage formula.
  abilityDamage:new Map<string,number>(),passiveLifesteal:percent(lifesteal),conditionalLowHpBonus:percent(lowHpDamage),
  name:cardName(card,rules,plus?rules.max:lap)+(plus?'＋'+plus:''),gs,
  referenceOnly:true,liveGameVerified:false,rank,metricUnknown,
  statInputsKnown:metricUnknown.length===0&&!unknownValue(lifesteal)&&!unknownValue(lowHpDamage)&&rank!==null&&displayCardMultiplier(card,rules,lap,plus,bundle)!==null,
  gsStatus:gs===null?'unknown':'estimated',passiveEvidence:{lifesteal,lowHpDamage},effectStatus};
}

/** Pass the exact snapshot + combined bundle returned by hash-verified
 * loadReleasePack/frozenJerryCatalogBundle; never use a mutable current
 * upstream or fallback to the old public catalog. This is a read-only role
 * option registry. It does not read/write saves, snapshots, or inventory. */
export function createLatestRoleCardOptions(snapshot:GameReleaseSnapshot|null,bundle:ReleaseBundle|null|undefined,job:string):LatestRoleCardOptionsResult{
 if(!snapshot||!bundle||!isJerryReferenceCheckpoint(snapshot)||!checkpointCardCoverage(snapshot,bundle,bundle))return unavailable('遊戲卡片資料未完整確認');
 const c=bundle['public/data/catalog.json'];
 if(!record(c))return unavailable('卡片圖鑑無法讀取');
 const catalog=c as unknown as Catalog,rules=catalog.lapRules;
 if(!rules||rules.max!==6||rules.cardStep!==1000000||!rules.jobs?.some(j=>j.id===job)||!rules.scoring)return unavailable('角色職業或卡片階級規則未確認');
 if(!Array.isArray(catalog.cards)||catalog.cards.length!==482||catalog.cards.some(card=>!slots.has(card.equipSlot??'')||
  !Array.isArray(card.effects)||!Array.isArray(card.bonuses)||!card.effects.every(e=>record(e)&&typeof e.stat==='string'&&finite(e.value))))return unavailable('卡片部位或能力資料不符');
 try{
  const variants=catalogCardVariants(catalog.cards,rules);
  if(new Set(variants.map(c=>c.id)).size!==variants.length)return unavailable('卡片版本身分重複');
  const options:LatestRoleCardOption[]=[],byKey=new Map<string,LatestRoleCardOption>(),allIds=new Set(variants.map(c=>c.id));
  for(const card of variants){
   const versions=card.raidVariant?[{lap:rules.max,plus:0}]:rules.labels.map((_,i)=>({lap:i+1,plus:0}));
   for(let plus=1;plus<=displayCardPlusLimit(card,rules,bundle);plus++)versions.push({lap:rules.max,plus});
   for(const {lap,plus} of versions){
    const option=makeOption(card,rules,job,lap,plus,bundle);
    if(byKey.has(option.key))return unavailable('卡片版本代號重複');
    options.push(option);byKey.set(option.key,option);
   }
  }
  if(!options.length)return unavailable('無可用的卡片版本');
  const resolveSaved=(key:string|null|undefined,slotType:string):LatestRoleCardResolution=>{
   if(!key)return {status:'empty',key:null};
   if(!slots.has(slotType))return {status:'unknown',key,reason:'slot-type-unregistered'};
   if(!/^[1-9]\d*:(?:0|[1-9]\d*)(?::[1-9]\d*)?$/.test(key))return {status:'unknown',key,reason:'invalid-key'};
   const option=byKey.get(key);
   if(!option){const id=Number(key.split(':')[0]);return {status:'unknown',key,reason:allIds.has(id)?'rank-unregistered':'card-unregistered'};}
   if(option.card.equipSlot!==slotType)return {status:'unknown',key,reason:'wrong-slot'};
   return {status:'matched',key,option,statInputsKnown:option.statInputsKnown};
  };
  return {status:'ready',options,byKey,rules,job,sourceVersion:snapshot.version,liveGameVerified:false,resolveSaved};
 }catch{return unavailable('卡片版本資料未能核對');}
}

/** The caller supplies each actual slot type (off-hand weapon vs shield).
 * Complete GS is null, not a partial total, if any selected key/score is
 * unsupported. Known contributions remain visible separately for review. */
export function summarizeLatestRoleCards(table:LatestRoleCardOptionsResult,slots:readonly (Pick<FitSlot,'id'|'type'|'partKey'|'gsRule'>&{key:string|null|undefined})[]){
 const slotCounts=new Map<string,number>();for(const slot of slots)slotCounts.set(slot.id,(slotCounts.get(slot.id)??0)+1);
 const rows=slots.map(slot=>({slot,result:(slotCounts.get(slot.id)!>1?{status:'unknown',key:slot.key??'',reason:'duplicate-slot'}:table.resolveSaved(slot.key,slot.type)) as LatestRoleCardResolution}));
 const metrics=new Map<string,number>(),unresolved=rows.filter(row=>row.result.status==='unknown');
 const lifestealValues:number[]=[],lowHpValues:number[]=[];let pickupFactor=1;
 for(const row of rows){
  if(row.result.status!=='matched')continue;
  const c=row.result.option;
  for(const [key,value] of c.metrics)metrics.set(key,(metrics.get(key)??0)+value);
  if(c.passiveEvidence.lifesteal.status==='known')lifestealValues.push(c.passiveEvidence.lifesteal.percent);
  if(c.passiveEvidence.lowHpDamage.status==='known')lowHpValues.push(c.passiveEvidence.lowHpDamage.percent);
  pickupFactor*=1+(c.metrics.get('pickupRadius%')??0)/100;
 }
 // Multiple copies of a passive ability require current game evidence.
 // The direct base effects still add as known; never guess passive stacking.
 const passiveAggregateKnown=lifestealValues.length<=1&&lowHpValues.length<=1;
 if(lifestealValues.length===1)metrics.set('lifesteal%',(metrics.get('lifesteal%')??0)+lifestealValues[0]);
 if(lowHpValues.length===1)metrics.set('conditionalCardLowHp%',lowHpValues[0]);
 metrics.set('pickupRadiusFactor',pickupFactor-1);
 const knownCards=rows.map(row=>row.result.status==='matched'?row.result.option:null);
 const gsKnown=table.status==='ready'&&!unresolved.length&&knownCards.every(c=>c===null||c.gs!==null);
 const knownGs=loadoutCardGs(slots.map((slot,i)=>({...slot,current:knownCards[i],locked:false})),knownCards);
 const statInputsKnown=table.status==='ready'&&!unresolved.length&&knownCards.every(c=>c===null||c.statInputsKnown);
 return {rows,metrics,knownGs,totalGs:gsKnown?knownGs:null,statInputsKnown:statInputsKnown&&passiveAggregateKnown,passiveAggregateKnown,passiveValues:{lifesteal:lifestealValues,conditionalLowHp:lowHpValues},unresolvedCount:unresolved.length,
  pendingEffectCount:knownCards.filter(c=>c?.effectStatus==='pending-runtime'||c?.effectStatus==='unknown').length,
  referenceOnly:true as const,liveGameVerified:false as const,damage:null};
}
