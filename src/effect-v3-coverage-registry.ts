// The registry is about coverage in the current project only, not live-game accuracy.
// Each canonical card must be accounted for exactly once, excluding hero aliases.
import {HERO_BASE_CARD,cardAbilityDetails} from './card-abilities.ts';
import {isV2EffectCard} from './dummy-v2-scene.ts';
import {EFFECT_V3_IMPLEMENTED} from './effect-v3-event-contract.ts';
import {EFFECT_HIT_IDS} from './effect-v3-hit-batch.ts';
import {EFFECT_V3_TIMED_IDS} from './effect-v3-timed.ts';
import {EFFECT_V3_EXTRA_TIMED_IDS} from './effect-v3-extra-timed.ts';
import {EFFECT_V3_CAST_IMPLEMENTED} from './effect-v3-cast-batch.ts';
import {EFFECT_DODGE_IDS} from './effect-v3-dodge-batch.ts';
import {EFFECT_V3_KILL_IMPLEMENTED} from './effect-v3-kill-batch.ts';
import {EFFECT_HIT_EXTRA_IDS} from './effect-v3-hit-extra.ts';
import {EFFECT_V3_SURVIVAL_IMPLEMENTED} from './effect-v3-survival-batch.ts';
import {EFFECT_REACTIVE_IDS} from './effect-v3-reactive-batch.ts';
import {EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED} from './effect-v3-boundless-status-batch.ts';
import {EFFECT_V3_INSANITY_IMPLEMENTED} from './effect-v3-insanity-batch.ts';
import {EFFECT_V3_BOUNDLESS_SECONDARY_IDS} from './effect-v3-boundless-secondary.ts';
import {EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED,EFFECT_V3_BOUNDLESS_THIRD_KNOWN_UNSUPPORTED} from './effect-v3-boundless-third.ts';
import {EFFECT_FINAL_REACTIVE_IDS} from './effect-v3-final-reactive.ts';
import {EFFECT_V3_FINAL_IMPLEMENTED} from './effect-v3-final-batch.ts';

export const EVENT_REFERENCE_BATCHES=Object.freeze({
 core:EFFECT_V3_IMPLEMENTED,hit:EFFECT_HIT_IDS,timed:EFFECT_V3_TIMED_IDS,timedExtra:EFFECT_V3_EXTRA_TIMED_IDS,
 cast:EFFECT_V3_CAST_IMPLEMENTED,dodge:EFFECT_DODGE_IDS,kill:EFFECT_V3_KILL_IMPLEMENTED,hitExtra:EFFECT_HIT_EXTRA_IDS,
 survival:EFFECT_V3_SURVIVAL_IMPLEMENTED,reactive:EFFECT_REACTIVE_IDS,boundlessStatus:EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED,
 insanity:EFFECT_V3_INSANITY_IMPLEMENTED,boundlessSecondary:EFFECT_V3_BOUNDLESS_SECONDARY_IDS,
 boundlessThird:EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED,finalReactive:EFFECT_FINAL_REACTIVE_IDS,final:EFFECT_V3_FINAL_IMPLEMENTED,
});
export const EVENT_REFERENCE_IDS:readonly number[]=Object.freeze(Object.values(EVENT_REFERENCE_BATCHES).flat());
export const DOCUMENTED_ONLY_IDS:readonly number[]=EFFECT_V3_BOUNDLESS_THIRD_KNOWN_UNSUPPORTED;
export type CoverageKind='shared-dps-partial'|'event-reference'|'documented-only'|'missing';
export function effectRegistryStatus(registrationId:number):CoverageKind{
 const id=HERO_BASE_CARD[registrationId]??registrationId;
 if(isV2EffectCard(id))return 'shared-dps-partial';
 if(EVENT_REFERENCE_IDS.includes(id))return 'event-reference';
 if(DOCUMENTED_ONLY_IDS.includes(id))return 'documented-only';
 return 'missing';
}
export function effectRegistryCatalog(){
 return [...new Set(Object.keys(cardAbilityDetails).map(Number).map(id=>HERO_BASE_CARD[id]??id))]
  .sort((a,b)=>a-b).map(id=>({id,status:effectRegistryStatus(id),liveGameVerified:false as const}));
}
