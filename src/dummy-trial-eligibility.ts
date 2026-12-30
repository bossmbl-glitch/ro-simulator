import type {CardOption} from './card-loadout';
import {dummyCardAbility} from './dummy-v2-engine.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
// Audited compact card descriptions often omit the word 傷害, e.g. 巨鱷
// 每6擊連咬4下、每下數倍. These are exact catalogue IDs, not fuzzy guesses.
const shorthandOffense=new Set([4458,4472,4508,4509,4510,4516,4526,4529,4582,4592,4607,4698,27025,27125,27209,27224,27225,27298,27304,27306,27310,27329,27360,300009,300019,300145,300148,300195,300199,300244,300249,300272]);

/** Trial damage is intentionally narrower than the card catalogue. A regular
 * stat-only card, survival-only effect, opening-skill selection or cooldown
 * modifier alone is not listed. An explicit offensive effect is eligible even
 * if the model is not yet implemented; the report must still mark that gap. */
export function isDamageTrialCard(card:CardOption,cardStep:number):boolean{
 if(!card.special.length||!Number.isSafeInteger(cardStep)||cardStep<=0)return false;
 if(dummyCardAbility(card,cardStep))return true;
 const id=card.card.id%cardStep;if(shorthandOffense.has(id)||shorthandOffense.has(HERO_BASE_CARD[id]??id))return true;
 const text=card.special.join('。').replace(/(?:受到|承受|所受|來襲|敵方)[的]?(?:所有)?傷害(?:降低|減少|減免|上限|不超過)[^。；，、]*/g,'');
 return /傷害|增傷|燃燒|DPS|輸出|雙重施法|額外施放[^。；]*技能|斬殺/.test(text);
}
