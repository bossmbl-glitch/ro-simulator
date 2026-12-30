import type {CardOption} from './card-loadout';
import {dummyCardAbility} from './dummy-v2-engine.ts';

/** Trial damage is intentionally narrower than the card catalogue. A regular
 * stat-only card, survival-only effect, opening-skill selection or cooldown
 * modifier alone is not listed. An explicit offensive effect is eligible even
 * if the model is not yet implemented; the report must still mark that gap. */
export function isDamageTrialCard(card:CardOption,cardStep:number):boolean{
 if(!card.special.length||!Number.isSafeInteger(cardStep)||cardStep<=0)return false;
 if(dummyCardAbility(card,cardStep))return true;
 const text=card.special.join('。').replace(/(?:受到|承受|所受|來襲|敵方)[的]?(?:所有)?傷害(?:降低|減少|減免|上限|不超過)[^。；，、]*/g,'');
 return /傷害|增傷|燃燒|雙重施法|額外施放[^。；]*技能|斬殺/.test(text);
}
