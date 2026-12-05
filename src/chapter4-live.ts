import live from './data/hans-chapter4-live.json' with {type:'json'};
export const CHAPTER4_LIVE=live;
type Chapter4CardClass=keyof typeof live.cards.multipliers;
export function chapter4CardClass(id:number):Chapter4CardClass|undefined{
 return (live.cards.classes as Record<string,Chapter4CardClass>)[String(id)];
}
/** Multipliers are relative to the original registration, NOT to the strengthened original card. */
export function chapter4CardMultiplier(id:number,level:number):number|undefined{
 const cls=chapter4CardClass(id);
 return cls&&live.cards.multipliers[cls][level-1];
}
