import {cardVersionKey,type CardOption,type FitSlot} from './card-loadout.ts';
import {cardAbilityLevel} from './raid-difficulties.ts';
import {immutableJson} from './version-core.ts';
import type {EffectV3CardInput} from './effect-v3-event-contract.ts';

/** Binding is made only inside the live current-preview capture. V2's scene
 * stores modulo IDs for unmodeled cards, so independently recovering exact
 * levels/slots from a historical scene is deliberately not supported. */
export type AutomaticPreviewCard=Readonly<EffectV3CardInput&{
 key:string;name:string;version:string;hasSpecial:boolean;
}>;
export function bindAutomaticPreviewCards(cards:readonly CardOption[],slots:readonly FitSlot[],selected:Readonly<Record<string,string>>,cardStep:number):readonly AutomaticPreviewCard[]{
 if(cardStep!==1_000_000||new Set(slots.map(s=>s.id)).size!==slots.length)throw Error('精確插槽無法核對');
 const equipped:AutomaticPreviewCard[]=[];
 for(const slot of slots){
  const c=slot.current,chosen=selected[slot.id];
  if(!c){if(chosen)throw Error('目前插槽有卡片版本無法核對');continue;}
  const expected=cardVersionKey(c.card,c.lap??6,c.plus);
  if(slot.unopened||!slot.id||chosen!==c.key||c.key!==expected)throw Error('目前插槽或卡片精確版本無法核對');
  const at=cards[equipped.length];
  if(!at||at.key!==c.key||at.card.id!==c.card.id||at.lap!==c.lap||at.plus!==c.plus||at.card.raidDifficulty!==c.card.raidDifficulty||!!at.card.raidVariant!==!!c.card.raidVariant)
   throw Error('模型卡片與目前插槽順序或版本不一致');
  const level=cardAbilityLevel(c.card.raidVariant?7:c.lap??6,c.card.raidDifficulty,c.plus,!!c.card.raidVariant);
  if(!Number.isSafeInteger(level)||level<1||level>22)throw Error('卡片登記階級無法核對');
  equipped.push({slotId:slot.id,catalogId:c.card.id,level,key:c.key,name:c.card.name,version:c.version,hasSpecial:!!c.special.length});
 }
 if(equipped.length!==cards.length)throw Error('模型卡片數和目前插槽不一致');
 return immutableJson(equipped);
}
