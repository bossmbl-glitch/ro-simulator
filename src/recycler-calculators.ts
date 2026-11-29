export function recyclerSummary(lap:number){
 if(!Number.isInteger(lap)||lap<1||lap>6)throw new RangeError('lap must be 1 to 6');
 return {dailyLimit:lap<=4?20:lap===5?15:10};
}
export function expectedDraws(rate:number){
 if(!Number.isFinite(rate)||rate<=0||rate>1)throw new RangeError('rate must be in (0,1]');
 return 1/rate;
}
/** Independent trials; optional pity models a GUARANTEED target at draw N, not guaranteed rarity. */
export function probabilityAtLeastOne(rate:number,draws:number,pity?:number){
 if(!Number.isFinite(rate)||rate<=0||rate>1)throw new RangeError('rate must be in (0,1]');
 if(!Number.isSafeInteger(draws)||draws<1)throw new RangeError('draws must be positive');
 if(pity!==undefined&&(!Number.isSafeInteger(pity)||pity<1))throw new RangeError('pity must be positive');
 if(pity!==undefined&&draws>=pity)return 1;
 return -Math.expm1(draws*Math.log1p(-rate));
}
