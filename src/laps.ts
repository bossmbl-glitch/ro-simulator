import {abilityGsEffects,cardCombatScore} from './card-combat-score.ts';
import type {Card,LapRules,Stage} from './types';
import {RAID_FUSION_PREVIEW} from './raid-fusion-preview.ts';
import {RAID_GS_RULES,RAID_GS_MIN_COEFFICIENT,RAID_GS_EXTRA_MULTIPLIER,osirisPlusGs,CARD_PER_LAP_IDS,PER_LAP_GS_INCREMENT,PLUS_LEVELS,plusLimit,plusMultiplier} from './card-gs-rules.ts';

import {RAID_DIFFICULTIES,cardAbilityLevel} from './raid-difficulties.ts';
import {chapter4CardMultiplier} from './chapter4-live.ts';
import {isJerryBeelzebub,JERRY_BEELZEBUB} from './jerry-card-observations.ts';

export function clampLap(value:number,max=6):number{
 return Number.isInteger(value)&&value>=1&&value<=max?value:1;
}
export function lapSuffix(rules:LapRules,lap:number):string{
 return rules.suffix[clampLap(lap,rules.max)-1]||'';
}
export function isRaidOnlyCard(card:Card):boolean{
 return !!card.raid&&card.sources.every(source=>source.sourceType==='raid');
}
export function cardName(card:Card,rules:LapRules,lap:number):string{
 if(isRaidOnlyCard(card))return card.name+card.raid!.suffix;
 const suffix=lapSuffix(rules,lap);
 return suffix&&card.name.endsWith('卡片')
  ?card.name.slice(0,-2)+suffix+'卡片':card.name+suffix;
}
export function cardId(card:Card,rules:LapRules,lap:number):number{
 return card.raidVariant?card.id:card.id+(clampLap(lap,rules.max)-1)*rules.cardStep;
}
export type CardScoreModel='jerry-current'|'hans-reference';
export function cardMultiplier(card:Card,rules:LapRules,lap:number,model:CardScoreModel='jerry-current'):number{
 if(card.raidVariant)return model==='jerry-current'&&isJerryBeelzebub(card)?JERRY_BEELZEBUB.multiplier:card.raid!.mult;
 if(CARD_PER_LAP_IDS.has(card.id))return clampLap(lap,rules.max);
 if(rules.noScaleCardIds.includes(card.id))return 1;
 return chapter4CardMultiplier(card.id,clampLap(lap,rules.max))??(rules.multipliers[clampLap(lap,rules.max)-1]||1);
}
const roundedStats=new Set(['str','agi','vit','int','dex','luk','extraProjectiles','revives']);
function appliedValue(stat:string,value:number,multiplier:number):number{
 const scaled=value*multiplier;
 return roundedStats.has(stat)?Math.round(scaled):scaled;
}
function displayValue(value:number):string{
 const v=Math.round((value+Number.EPSILON)*100)/100;
 return String(Object.is(v,-0)?0:v);
}
const pointStats=new Set(['haste','castHaste']);
const effectMultiplier=(card:Card,rules:LapRules,lap:number)=>isRaidOnlyCard(card)&&!card.raidVariant?card.raid!.mult:cardMultiplier(card,rules,lap);
export function cardEffects(card:Card,rules:LapRules,lap:number,mult=effectMultiplier(card,rules,lap)):string[]{
 return card.bonuses.map((original,index)=>{
  const effect=card.effects[index];
  if(!effect||mult===1)return original;
  const signValue=appliedValue(effect.stat,effect.value,mult)*(original.trim().endsWith('%')||pointStats.has(effect.stat)?100:1);
  const scaled=displayValue(Math.abs(signValue));
  return original.replace(/[-+]\d+(?:\.\d+)?(?=%| HP\/s|$)/, (signValue<0?'-':'+')+scaled);
 });
}
export const GS_SCALING_LABELS=[
 {id:'melee',label:'近戰系'},
 {id:'magic',label:'魔法系'},
 {id:'ranged',label:'遠程系'}
] as const;

/** Current HANS scoring looks up weights solely by the registered scaling
 * class. Preserve the original 41-job mapping for old gsjob links. */
export function gsScalingForJob(rules:LapRules,jobId:string):string|null{
 const job=rules.jobs.find(item=>item.id===jobId);
 return job&&Object.hasOwn(rules.scoring.classes,job.scaling)?job.scaling:null;
}
export function gsRepresentativeJob(rules:LapRules,scaling:string):string|null{
 const candidates=rules.jobs.filter(job=>job.scaling===scaling);
 return (candidates.find(job=>job.rank===1)||candidates[0])?.id||null;
}
/** 依合成級別、對照參數和角色類型計算卡片貢獻。 */
export function plusCardScore(card:Card,rules:LapRules,plus:number,jobId:string,model:CardScoreModel='jerry-current'):number|null{
 if(card.raidVariant)return raidPlusScore(card,rules,plus,jobId,model);
 if(!Number.isInteger(plus)||plus<1||plus>PLUS_LEVELS||plus>plusLimit(card.id))return null;
 if(card.id===4144)return osirisPlusGs(plus);
 if(isRaidOnlyCard(card)||rules.noScaleCardIds.includes(card.id))return null;
 const score=cardScore(card,rules,rules.max,jobId,plusMultiplier(card.id,plus),plus,model);
 if(score===null)return null;
 const previous=plus===1?cardScore(card,rules,rules.max,jobId,undefined,0,model):plusCardScore(card,rules,plus-1,jobId,model);
 return Math.max(score,previous??0);
}
/** 普通副本卡＋N。惡夢以上能否合成＋N 未證實，不給分。 */
function raidPlusScore(card:Card,rules:LapRules,plus:number,jobId:string,model:CardScoreModel):number|null{
 if(card.raidDifficulty||!Number.isInteger(plus)||plus<1||plus>cardPlusLimit(card,rules))return null;
 const score=cardScore(card,rules,rules.max,jobId,cardPlusMultiplier(card,rules,plus,model),plus,model);
 if(score===null)return null;
 const previous=plus===1?cardScore(card,rules,rules.max,jobId,undefined,0,model):raidPlusScore(card,rules,plus-1,jobId,model);
 return Math.max(score,previous??0);
}
/** HANS low-score lift (RO_CARDFLOOR, in the client since 2026-11-30): a card under 20 × its tier
 * multiplier gets a quarter of the gap back. Applied after boss floors; Osiris is exempt. */
function liftLowScore(score:number,k:number):number{
 return score>0&&score<20*k?score+Math.round((20*k-score)*.25):score;
}
export function cardScore(card:Card,rules:LapRules,lap:number,jobId:string,multiplierOverride?:number,plus=0,model:CardScoreModel='jerry-current'):number|null{
 const score=unliftedCardScore(card,rules,lap,jobId,multiplierOverride,plus,model);
 if(score==null||CARD_PER_LAP_IDS.has(card.id))return score;
 const lifted=liftLowScore(score,multiplierOverride??cardMultiplier(card,rules,lap,model));
 const difficulty=card.raidDifficulty??0;
 if(!difficulty){
  // Ti applies a monotonic lower bound to successive card modifications.
  if(!card.raidVariant&&!plus&&lap>1&&chapter4CardMultiplier(card.id,1)!==undefined)return Math.max(lifted,cardScore(card,rules,lap-1,jobId,undefined,0,model)??0);
  return lifted;
 }
 const previous=RAID_DIFFICULTIES[difficulty-1];
 const priorCard={...card,id:card.id%rules.cardStep+previous.idOffset*rules.cardStep,raidDifficulty:previous.id,
  raid:{mult:previous.cardMultiplier,suffix:previous.suffix}};
 // Higher raid difficulties still use the independent HANS monotonic floor chain,
 // not the single observed Jerry ordinary card.
 return Math.max(lifted,cardScore(priorCard,rules,lap,jobId,undefined,0,'hans-reference')??0);
}
function unliftedCardScore(card:Card,rules:LapRules,lap:number,jobId:string,multiplierOverride:number|undefined,plus:number,model:CardScoreModel):number|null{
 const job=rules.jobs.find(j=>j.id===jobId);
 if(!job)return null;
 const base=rules.scoring.base,extra=rules.scoring.classes[job.scaling];
 if(!extra)return null;
 const level=clampLap(lap,rules.max);
 const perLap=!card.raidVariant&&CARD_PER_LAP_IDS.has(card.id)&&level>1;
 // The special GS path uses base raw score, not the scaled revival effect.
 const multiplier=perLap?1:multiplierOverride??cardMultiplier(card,rules,lap,model);
 const baseId=card.raidVariant?card.id%rules.cardStep:card.id;
 const upgrade=cardAbilityLevel(card.raidVariant?7:level,card.raidDifficulty,plus,!!card.raidVariant);
 const scaled=card.effects.map(effect=>{
  const value=appliedValue(effect.stat,effect.value,multiplier);
  // HANS measures damageMult against its initial value of 1 after applying the
  // modifier. Keeping the same subtraction matters at half-point GS boundaries.
  return {...effect,value:effect.stat==='damageMult'?(1+value)-1:value};
 });
 if(!perLap)scaled.push(...abilityGsEffects(baseId,upgrade));
 let raw=0;
 for(const {stat,value} of scaled){
  if(!Number.isFinite(value))return null;
  const weight=stat in rules.scoring.relative?rules.scoring.relative[stat]:extra[stat]??base[stat]??0;
  raw+=weight*value;
 }
 const rawScore=Math.max(0,Math.round(raw));
 if(perLap)return Math.round(rawScore*(1+PER_LAP_GS_INCREMENT*(level-1)));
 const scored=cardCombatScore(baseId,card.monsterId,scaled,rawScore,job.scaling,upgrade,!!card.raidVariant);
 if(card.raidVariant){
  // Jerry melee observation matches the existing recalculated combat branch (127),
  // not the historical HANS 4.9 raid floor. For this exact identity only, use
  // that branch at each ascension instead of multiplying the observed total GS.
  if(model==='jerry-current'&&isJerryBeelzebub(card))return scored;
  const raid=RAID_GS_RULES[baseId];
  if(!raid)return null; // Unknown future raid card: require a source audit.
  const floor=rules.bossFloors[raid.rank]*Math.max(raid.coefficient,RAID_GS_MIN_COEFFICIENT)*RAID_GS_EXTRA_MULTIPLIER*multiplier/RAID_DIFFICULTIES[0].cardMultiplier;
  return Math.max(scored,Math.round(floor));
 }
 const floorRank=card.gsFloorRank??card.bossRank;
 if(floorRank==='mvp'||floorRank==='mini'){
  return Math.max(scored,Math.round(rules.bossFloors[floorRank]*multiplier));
 }
 return scored;
}
export function stageLapInfo(stage:Stage,lap:number):{tier:number;gs:number}|null{
 const index=clampLap(lap)-1;
 const tier=stage.lapTiers[index],gs=stage.lapGS[index];
 return tier==null||gs==null?null:{tier,gs};
}
export function stageTierLabel(stage:Stage,lap:number):string{
 const info=stageLapInfo(stage,lap);
 return info?stage.chapter===1?'T'+info.tier:(stage.chapter===5?'五章 T':stage.chapter===4?'四章 T':stage.chapter===3?'三章 T':'二章 T')+info.tier:'此關不適用該週目';
}

/** 最大 HP 減幅放大後超過 100%：遊戲實測放大負面效果（賽依連改⁵＋1 = −34.6%，與正面同倍率），但超過 100% 時遊戲怎麼顯示、怎麼算 GS 沒有實測。 */
export function hpPenaltyOverflow(card:Card,multiplier:number):boolean{
 return card.effects.some(e=>e.stat==='maxHpPct'&&e.value*multiplier<=-1);
}

function raidFusionRank(card:Card,rules:LapRules):'mvp'|'mini'|null{
 return RAID_GS_RULES[card.id%rules.cardStep]?.rank??null;
}
/** 該卡能查到的最高合成等級：一般卡依分級、副本卡依副本合成設定（首領 ＋5、精英 ＋3）。 */
/** 卡片在該週目／合成等級的某項數值（與卡片列顯示的效果同一倍率）；多項取最大，沒有回傳 null。 */
export function cardStatValue(card:Card,rules:LapRules,lap:number,plus:number,stats:readonly string[]):number|null{
 const mult=plus?cardPlusMultiplier(card,rules,plus):effectMultiplier(card,rules,lap);
 let best:number|null=null;
 for(const effect of card.effects)if(stats.includes(effect.stat)){const value=appliedValue(effect.stat,effect.value,mult);if(best===null||value>best)best=value;}
 return best;
}
/** 「改⁵＋N 以下」：取這張卡能合到的最高等級（不超過 N）。GS 模式下該級分數未確認就往下取。 */
export function cappedPlus(card:Card,rules:LapRules,plus:number,jobId:string,needScore:boolean):number{
 let p=Math.min(plus,cardPlusLimit(card,rules));
 if(needScore)while(p>0&&plusCardScore(card,rules,p,jobId)===null)p--;
 return Math.max(0,p);
}
export function cardPlusLimit(card:Card,rules:LapRules):number{
 if(card.raidVariant){const rank=raidFusionRank(card,rules);return rank?RAID_FUSION_PREVIEW[rank].levels.length:0}
 return plusLimit(card.id);
}
/** 合成後效果倍率。副本卡＝該難度倍率 × 副本合成倍率相對基礎 4.2 的比例（試算）。 */
export function cardPlusMultiplier(card:Card,rules:LapRules,plus:number,model:CardScoreModel='jerry-current'):number{
 if(card.raidVariant){
  const rank=raidFusionRank(card,rules);
  if(!rank)return card.raid!.mult;
  const preview=RAID_FUSION_PREVIEW[rank];
  return (preview.levels[plus-1]??preview.base)/preview.base*cardMultiplier(card,rules,rules.max,model);
 }
 return plusMultiplier(card.id,plus);
}
