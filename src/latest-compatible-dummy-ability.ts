import type {CardOption} from './card-loadout.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {releaseCardEvidence} from './game-release-data.ts';
import {latestAbilityRank,latestAbilityDisplay} from './latest-card-ability.ts';
import {dummyCardAbility as legacyV2} from './dummy-v2-engine.ts';
/** Opt in to existing approximate runtime only when exact pinned rank and
 * every current ability parameter matches the previous modeled parameter.
 * This does not assert live parity. Unknown or changed entries stay excluded. */
export function latestCompatibleDummyAbility(card:CardOption,cardStep:number,mechanics:ReleaseBundle|undefined){
 if(!mechanics)return undefined;
 const legacy=legacyV2(card,cardStep);
 if(!legacy)return undefined;
 const id=card.card.id%cardStep,rank=latestAbilityRank(card.card,card.lap??6,card.plus);
 if(rank!==legacy.level||latestAbilityDisplay(mechanics,id,rank).status!=='known')return undefined;
 const row=releaseCardEvidence(mechanics,String(id)).levels[rank-1];
 if(!row||typeof row!=='object'||Array.isArray(row))return undefined;
 const latest=row as Record<string,unknown>,keys=Object.keys(legacy.params);
 if(keys.length!==Object.keys(latest).length||keys.some(k=>!Object.hasOwn(latest,k)||typeof latest[k]!=='number'||!Number.isFinite(latest[k])||latest[k]!==legacy.params[k]))return undefined;
 return legacy;
}
