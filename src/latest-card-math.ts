import type {Card,LapRules,CardEffect} from './types.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import type {CardAbility} from './card-combat-score.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {RAID_GS_RULES,RAID_GS_MIN_COEFFICIENT,RAID_GS_EXTRA_MULTIPLIER,CARD_PER_LAP_IDS,PER_LAP_GS_INCREMENT,osirisPlusGs} from './card-gs-rules.ts';
import {cardEffects,cardMultiplier,cardPlusMultiplier,cardPlusLimit,cardScore,plusCardScore,isRaidOnlyCard,clampLap} from './laps.ts';
import {isJerryBeelzebub,JERRY_BEELZEBUB} from './jerry-card-observations.ts';
import {RAID_FUSION_PREVIEW} from './raid-fusion-preview.ts';
import {latestAbilityRank} from './latest-card-ability.ts';
type CardModel=Omit<typeof import('./data/hans-card-model.json'),'MX'|'MV2'|'CHM'>&{
 MX:Record<string,number[]>; MV2:Record<string,number[]>; CHM:Record<string,number>;
 raidStatFactors?:Record<string,Record<string,number>>
};
type Live={cards:{classes:Record<string,string>;multipliers:Record<string,number[]>}};
type Fusion={notFusable:number[];tiers:Record<'normal'|'mini'|'mvp'|'hidden',number[]>;multipliers:{base:number;normal:number[];mini:number[];mvp:number[];hidden:number[]}};
const isRecord=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
function sources(mechanics:ReleaseBundle){
 const model=mechanics['src/data/hans-card-model.json'],live=mechanics['src/data/hans-chapter4-live.json'],fusion=mechanics['src/data/hans-card-fusion.json'],abilities=mechanics['src/data/hans-card-abilities.json'];
 if(!isRecord(model)||!isRecord(model.MX)||!isRecord(model.MV2)||!isRecord(model.CHM)||!isRecord(model.MC)||!isRecord(model.RF)||
 !isRecord(live)||!isRecord(live.cards)||!isRecord(live.cards.classes)||!isRecord(live.cards.multipliers)||!isRecord(fusion)||!Array.isArray(fusion.notFusable)||!isRecord(fusion.tiers)||!isRecord(fusion.multipliers)||!isRecord(abilities))return null;
 return {model:model as unknown as CardModel,live:live as unknown as Live,fusion:fusion as unknown as Fusion,abilities:abilities as Record<string,CardAbility>};
}
const rounding=new Set(['str','agi','vit','int','dex','luk','extraProjectiles','revives']);
const points=new Set(['haste','castHaste']);
const scaleValue=(stat:string,v:number,m:number)=>rounding.has(stat)?Math.round(v*m):v*m;
const textValue=(v:number)=>String(Math.round((v+Number.EPSILON)*100)/100||0);
type Sources=NonNullable<ReturnType<typeof sources>>;
function chapterMultiplier(s:Sources,id:number,rank:number):number|undefined{
 const cls=s.live.cards.classes[String(id)];
 if(!cls)return undefined;
 const val=s.live.cards.multipliers[cls]?.[rank-1];
 return finite(val)&&val>0?val:NaN;
}
function raidFactor(s:Sources,card:Card,rules:LapRules,stat:string){
 if((!card.raidVariant&&!isRaidOnlyCard(card))||isJerryBeelzebub(card))return 1;
 const value=s.model.raidStatFactors?.[String(card.raidVariant?card.id%rules.cardStep:card.id)]?.[stat];
 return value===undefined?1:finite(value)&&value>0?value:NaN;
}
function baseMultiplier(s:Sources,card:Card,rules:LapRules,lap:number,jerry=true):number{
 if(card.raidVariant)return jerry&&isJerryBeelzebub(card)?JERRY_BEELZEBUB.multiplier:card.raid?.mult??NaN;
 if(CARD_PER_LAP_IDS.has(card.id))return clampLap(lap,rules.max);
 if(rules.noScaleCardIds.includes(card.id))return 1;
 return chapterMultiplier(s,card.id,clampLap(lap,rules.max))??rules.multipliers[clampLap(lap,rules.max)-1]??NaN;
}
function latestPlusLimit(s:Sources,card:Card,rules:LapRules){
 if(card.raidVariant)return card.raidDifficulty?0:RAID_FUSION_PREVIEW[RAID_GS_RULES[card.id%rules.cardStep]?.rank]?.levels.length??0;
 // Jerry's approved +1–5 material path is preserved. Only exact known
 // non-fusable registrations prevent selection, not HANS historical caps.
 return s.fusion.notFusable.includes(card.id)||isRaidOnlyCard(card)?0:5;
}
function plusMultiplier(s:Sources,card:Card,rules:LapRules,plus:number):number{
 if(!Number.isInteger(plus)||plus<1||plus>latestPlusLimit(s,card,rules))return NaN;
 if(card.raidVariant){const rank=RAID_GS_RULES[card.id%rules.cardStep]?.rank;const entry=rank&&RAID_FUSION_PREVIEW[rank];return entry?(entry.levels[plus-1]??NaN)/entry.base*baseMultiplier(s,card,rules,rules.max):NaN;}
 if(card.id===4144)return 6+2*plus;
 const tiers=s.fusion.tiers,tier=tiers.hidden.includes(card.id)?'hidden':tiers.mvp.includes(card.id)?'mvp':tiers.mini.includes(card.id)?'mini':'normal';
 return chapterMultiplier(s,card.id,7+plus)??s.fusion.multipliers[tier]?.[plus-1]??NaN;
}
/** Combat value with the reference stats for the card's origin and modification. */
function modeledCardGs(model:CardModel,effects:CardEffect[],scaling:string,chapter:number,level:number,raid:boolean):number {
 const section=model.MC.SH;
 const attributes:Record<string,Partial<Record<string,number>>>=model.MC.STATW;
 const reference = raid||chapter>=3||chapter===2&&level>=4 ? model.RF.ch3
  : chapter===2||level>=4 ? model.RF.ch2 : model.RF.ch1;
 const values = new Map<string,number>();
 for(const {stat,value} of effects)values.set(stat,(values.get(stat)||0)+value);
 const growth=(x:number)=>x>0?1+x/(1+x/2):1+x;
 const reduction=(x:number)=>x>0?.85*x/(x+40):x/100;
 const logRatio=(after:number,before:number)=>Math.log(after/before);
 const r=reference;
 let offense=0, survival=0, flat=0;
 for(const [stat,value] of values){
  switch(stat){
   case 'damageMult': offense+=logRatio(r.D+value,r.D); break;
   case 'haste': offense+=section.haste*logRatio(1+r.H+value,1+r.H); break;
   case 'castHaste': offense+=(scaling==='magic'?section.castMagic:section.castOther)*logRatio(1+r.C+value,1+r.C); break;
   case 'critChance': {
    const chance=Math.min(1,r.c+value);
    const overflow=Math.max(0,r.c+value-1)*5;
    offense+=logRatio(1+chance*(r.m+overflow-1),1+r.c*(r.m-1)); break;
   }
   case 'critMult': offense+=logRatio(1+r.c*(r.m+value-1),1+r.c*(r.m-1)); break;
   case 'bossEliteMult': offense+=section.boss*logRatio(r.B+value,r.B); break;
   case 'bossUndeadMult': offense+=section.bossUndead*logRatio(r.B+value,r.B); break;
   case 'areaMult': offense+=section.area*logRatio(growth(r.A+value),growth(r.A)); break;
   case 'speedMult': {
    const gain=section.speed*logRatio(growth(r.V+value),growth(r.V));
    offense+=gain/2; survival+=gain/2; break;
   }
   case 'doubleChance': offense+=logRatio(1+section.double*(r.dc+value),1+section.double*r.dc); break;
   case 'dotDmg': offense+=logRatio(1+section.dot*(r.dot+value),1+section.dot*r.dot); break;
   case 'pierceChance': offense+=(scaling==='ranged'?section.pierceR:section.pierceO)*value; break;
   case 'stunChance': survival+=section.stun*value; break;
   case 'damageReduction': survival+=logRatio(1-reduction(r.R),1-reduction(r.R+100*value)); break;
   case 'flee': survival+=logRatio(1-Math.min(.5,r.f),1-Math.min(.5,r.f+value)); break;
   case 'armor': survival+=r.hit>value?logRatio(r.hit,r.hit-value):.5; break;
   case 'maxHp': survival+=logRatio(r.HP+value,r.HP); break;
   case 'maxHpPct': survival+=logRatio(r.P+value,r.P); break;
   case 'regen': case 'regenMoving': case 'regenStill':
    survival+=Math.log(Math.max(.01,1+(stat==='regen'?1:.5)*value*section.regenSec/(r.HP*r.P))); break;
   case 'revives': survival+=section.revive*Math.log(1+value); break;
   case 'str': case 'agi': case 'vit': case 'int': case 'dex': case 'luk':
    flat+=((attributes[scaling]||attributes.melee)[stat]||1)*value; break;
  }
 }
 return Math.max(0,Math.round(250*(offense+survival)+flat));
}

function modeledScore(model:CardModel,id:number,monster:string|null,effects:CardEffect[],raw:number,scaling:string,level:number,raid:boolean):number {
 const legacy=raw+Math.round(model.MX[String(id)]?.[level-1]||0);
 if(id===4144)return legacy;
 const score=modeledCardGs(model,effects,scaling,model.CHM[monster||'']||1,level,raid)
  +Math.round(model.MV2[String(id)]?.[level-1]||0);
 return Math.max(legacy,score);
}


function exactMultiplier(s:Sources,card:Card,rules:LapRules,lap:number,plus:number,jerry=true){
 return plus?plusMultiplier(s,card,rules,plus):baseMultiplier(s,card,rules,lap,jerry);
}
function exactScore(s:Sources,card:Card,rules:LapRules,lap:number,jobId:string,plus:number,jerry=true):number|null{
 if(plus&&(!Number.isInteger(plus)||plus<1||plus>latestPlusLimit(s,card,rules)))return null;
 if(plus&&!card.raidVariant&&card.id===4144)return osirisPlusGs(plus);
 if(plus&&rules.noScaleCardIds.includes(card.id)||isRaidOnlyCard(card)&&!card.raidVariant)return null;
 const job=rules.jobs.find(j=>j.id===jobId),extra=job?rules.scoring.classes[job.scaling]:undefined;
 if(!job||!extra)return null;
 const level=clampLap(lap,rules.max),perLap=!card.raidVariant&&CARD_PER_LAP_IDS.has(card.id)&&level>1;
 const mult=exactMultiplier(s,card,rules,level,plus,jerry);
 if(!finite(mult)||mult<=0)return null;
 const id=card.raidVariant?card.id%rules.cardStep:card.id,rank=latestAbilityRank(card,level,plus);
 if(rank===null)return null;
 const scaled=card.effects.map(e=>{
  const value=scaleValue(e.stat,e.value,(perLap?1:mult)*raidFactor(s,card,rules,e.stat));
  return {...e,value:e.stat==='damageMult'?(1+value)-1:value};});
 if(!perLap){
  const ability=s.abilities[String(id)];
  for(const [stat,v] of [['lifesteal',ability?.lifesteal?.[rank-1]],['lowHpDamage',ability?.lowHpDamage?.[rank-1]]] as const)if(v!==undefined&&v!==0)scaled.push({stat,value:v});
 }
 let raw=0;
 for(const e of scaled){if(!finite(e.value))return null;raw+=(e.stat in rules.scoring.relative?rules.scoring.relative[e.stat]:extra[e.stat]??rules.scoring.base[e.stat]??0)*e.value;}
 if(!finite(raw))return null;
 let score=Math.max(0,Math.round(raw));
 if(perLap)return Math.round(score*(1+PER_LAP_GS_INCREMENT*(level-1)));
 try{score=modeledScore(s.model,id,card.monsterId??null,scaled,score,job.scaling,rank,!!card.raidVariant)}catch{return null;}
 if(!finite(score))return null;
 if(card.raidVariant){
  const raid=RAID_GS_RULES[id];if(!raid)return null;
  if(!jerry||!isJerryBeelzebub(card))score=Math.max(score,Math.round(rules.bossFloors[raid.rank]*Math.max(raid.coefficient,RAID_GS_MIN_COEFFICIENT)*RAID_GS_EXTRA_MULTIPLIER*mult/RAID_DIFFICULTIES[0].cardMultiplier));
 }else{
  const floor=card.gsFloorRank??card.bossRank;
  if(floor==='mini'||floor==='mvp')score=Math.max(score,Math.round(rules.bossFloors[floor]*mult));
 }
 if(!finite(score))return null;
 if(!CARD_PER_LAP_IDS.has(card.id)&&score>0&&score<20*mult)score+=Math.round((20*mult-score)*.25);
 if(card.raidVariant&&card.raidDifficulty){
  const prev=RAID_DIFFICULTIES[card.raidDifficulty-1];
  if(!prev)return null;
  const prior={...card,id:id+prev.idOffset*rules.cardStep,raidDifficulty:prev.id,raid:{mult:prev.cardMultiplier,suffix:prev.suffix}};
  // The lower-difficulty HANS reference chain must not use the single
  // observed Jerry ordinary Beelzebub override.
  const priorScore=exactScore(s,prior,rules,level,jobId,0,false);
  if(priorScore!==null)score=Math.max(score,priorScore);
 }else if(plus){
  const prior=exactScore(s,card,rules,rules.max,jobId,plus-1,jerry);if(prior!==null)score=Math.max(score,prior);
 }else if(!card.raidVariant&&level>1&&chapterMultiplier(s,card.id,1)!==undefined){
  const prior=exactScore(s,card,rules,level-1,jobId,0,jerry);if(prior!==null)score=Math.max(score,prior);
 }
 return score;
}
/** The legacy public/role paths never pass latestMechanics. The visible
 * graph uses an exact verified mechanics bundle and cannot modify saves. */
export const displayCardPlusLimit=(card:Card,rules:LapRules,m?:ReleaseBundle):number=>{
 if(!m)return cardPlusLimit(card,rules);const s=sources(m);return s?latestPlusLimit(s,card,rules):0;
};
export function displayCardMultiplier(card:Card,rules:LapRules,lap:number,plus=0,m?:ReleaseBundle):number|null{
 if(!m)return plus?cardPlusMultiplier(card,rules,plus):isRaidOnlyCard(card)&&!card.raidVariant?card.raid!.mult:cardMultiplier(card,rules,lap);
 const s=sources(m);if(!s)return null;
 const v=exactMultiplier(s,card,rules,lap,plus);return finite(v)&&v>0?v:null;
}
export function displayCardEffects(card:Card,rules:LapRules,lap:number,plus=0,m?:ReleaseBundle):string[]{
 if(!m)return cardEffects(card,rules,lap,plus?cardPlusMultiplier(card,rules,plus):undefined);
 const s=sources(m),mult=displayCardMultiplier(card,rules,lap,plus,m);
 if(!s||mult===null)return ['此等級能力尚未確認'];
 return card.bonuses.map((original,i)=>{
  const e=card.effects[i];if(!e)return original;
  const effective=mult*raidFactor(s,card,rules,e.stat);
  if(!finite(effective))return '此項能力尚未確認';if(effective===1)return original;
  const n=scaleValue(e.stat,e.value,effective)*(original.trim().endsWith('%')||points.has(e.stat)?100:1);
  if(!finite(n))return '此項能力尚未確認';
  return original.replace(/[-+]\d+(?:\.\d+)?(?=%| HP\/s|$)/,(n<0?'-':'+')+textValue(Math.abs(n)));
 });
}
export function displayCardScore(card:Card,rules:LapRules,lap:number,plus:number,jobId:string,m?:ReleaseBundle):number|null{
 if(!m)return plus?plusCardScore(card,rules,plus,jobId):isRaidOnlyCard(card)&&!card.raidVariant?null:cardScore(card,rules,lap,jobId);
 const s=sources(m);return s?exactScore(s,card,rules,lap,jobId,plus):null;
}
export function displayCappedPlus(card:Card,rules:LapRules,plus:number,jobId:string,needScore:boolean,m?:ReleaseBundle){
 let p=Math.min(plus,displayCardPlusLimit(card,rules,m));
 if(needScore)while(p>0&&displayCardScore(card,rules,rules.max,p,jobId,m)===null)p--;
 return Math.max(0,p);
}
export function displayCardStatValue(card:Card,rules:LapRules,lap:number,plus:number,stats:readonly string[],m:ReleaseBundle):number|null{
 const s=sources(m),mult=displayCardMultiplier(card,rules,lap,plus,m);if(!s||mult===null)return null;
 let max:number|null=null;
 for(const e of card.effects)if(stats.includes(e.stat)){const n=scaleValue(e.stat,e.value,mult*raidFactor(s,card,rules,e.stat));if(!finite(n))return null;if(max===null||n>max)max=n;}
 return max;
}

export function latestCardRank(card:Card,m:ReleaseBundle):'normal'|'mini'|'mvp'|null{
 const s=sources(m);if(!s)return null;
 const id=card.id%1000000,t=s.fusion.tiers;
 return t.hidden.includes(id)||t.mvp.includes(id)?'mvp':t.mini.includes(id)?'mini':card.bossRank==='mini'||card.bossRank==='mvp'?card.bossRank:'normal';
}
export function latestIsHero(id:number,m:ReleaseBundle){
 const s=sources(m);return !!s&&/^c[45]h_/.test(s.live.cards.classes[String(id)]??'');
}
