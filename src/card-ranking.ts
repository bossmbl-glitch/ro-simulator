import type {Card,LapRules} from './types';
import type {ReleaseBundle} from './game-release-data.ts';
import {displayCardScore} from './latest-card-math.ts';
import {cardName,cardScore,isRaidOnlyCard,type CardScoreModel} from './laps.ts';
import {isJerryBeelzebub} from './jerry-card-observations.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';

export interface RankedCard {card:Card;score:number}

/** Shared audited score for previews, ranking and detail. */
export function cardGsContribution(card:Card,rules:LapRules,lap:number,jobId:string,model:CardScoreModel='jerry-current',latestMechanics?:ReleaseBundle):number|null{
 if(isRaidOnlyCard(card)&&!card.raidVariant)return null;
 const officialScore=latestMechanics?displayCardScore(card,rules,lap,0,jobId,latestMechanics):cardScore(card,rules,lap,jobId,undefined,0,model);
 if(officialScore===null||!Number.isFinite(officialScore))return null;
 return officialScore;
}

/** Filter upstream, score each card once, sort completely, then page in the UI. */
export function rankCardsByGs(cards:readonly Card[],rules:LapRules,lap:number,jobId:string,model:CardScoreModel='jerry-current',latestMechanics?:ReleaseBundle):RankedCard[]{
 const scored:RankedCard[]=[];
 for(const card of cards){
  const score=cardGsContribution(card,rules,lap,jobId,model,latestMechanics);
  if(score!==null)scored.push({card,score});
 }
 return scored.sort((a,b)=>b.score-a.score||
  cardName(a.card,rules,lap).localeCompare(cardName(b.card,rules,lap),'zh-Hant')||
  a.card.id-b.card.id);
}

export function raidCardId(baseId:number,rules:LapRules,difficulty=0):number{
 return baseId+(RAID_DIFFICULTIES[difficulty]?.idOffset??rules.max)*rules.cardStep;
}

/** Build distinct searchable cards while preserving base IDs for existing links. */
export function catalogCardVariants(cards:readonly Card[],rules:LapRules):Card[]{
 return cards.flatMap(card=>{
  if(!card.raid)return [card];
  const sources=card.sources.filter(source=>source.sourceType==='raid');
  const variants=RAID_DIFFICULTIES.map(({id,suffix,cardMultiplier}):Card=>{
   const label=suffix.slice(1);
   const name=card.name+suffix;
   const alias=card.name.replace(/卡片$/,'');
   const variant={...card,id:raidCardId(card.id,rules,id),raidVariant:true as const,raidDifficulty:id,raid:{suffix,mult:cardMultiplier},
    nameAliases:[name,card.name+' '+label,alias+label,label+alias,...(id===6?[alias+' Hell V']:[])],
    sources:id?sources.map(source=>({...source,detail:label+'難度掉落。通關對應副本及難度後，可用遠征勳章兌換。'})):sources};
   return isJerryBeelzebub(variant)?{...variant,nameAliases:[...variant.nameAliases,alias+'改⁵',alias+'改5',alias+'改⁵卡片']}:variant;
  });
  if(isRaidOnlyCard(card))return variants;
  return [{...card,raid:undefined,nameAliases:card.nameAliases?.filter(alias=>alias!==card.name+card.raid?.suffix),
   sources:card.sources.filter(source=>source.sourceType!=='raid')},...variants];
 });
}
