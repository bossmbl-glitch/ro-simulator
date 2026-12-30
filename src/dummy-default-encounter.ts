// A disclosed baseline training-dummy encounter, not a live combat observation.
// No incoming hit, full health, no unverified Jerry multiplier. Gear/Card flee
// must be an exact registered sum; total character flee is not a substitute.
export function defaultDummyEncounter(maxHp:number|undefined,rawGearCardFlee:number|undefined){
 const knownHp=typeof maxHp==='number'&&Number.isFinite(maxHp)&&maxHp>0;
 const knownFlee=typeof rawGearCardFlee==='number'&&Number.isFinite(rawGearCardFlee);
 return {playerHp:'100',primaryHp:'100',playerMaxHp:knownHp?String(maxHp):'',rawGearCardFlee:knownFlee?String(rawGearCardFlee):'',hurtGap:'0',incomingDamage:'0',jerrySignature:'1'};
}
