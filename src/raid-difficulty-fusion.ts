import fusion from './data/hans-card-fusion.json' with {type:'json'};
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {scaleFee} from './card-fusion.ts';

export type DifficultyFusionKind='mvp'|'mini';
const CHAIN=fusion.difficulty.chain;

export function difficultyFusionPlan(kind:DifficultyFusionKind,from:number,to:number) {
 const need=fusion.difficulty.need[kind];
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<=from||to>=CHAIN.length) return null;
 let totalFee=0;
 const steps=[];
 for(let k=from;k<to;k++){
  const fusions=need**(to-1-k);
  const fee=scaleFee(fusion.difficulty.fees[k],kind);
  totalFee+=fee*fusions;
  steps.push({from:CHAIN[k],to:CHAIN[k+1],fee,fusions});
 }
 return {cardsNeeded:need**(to-from),totalFee,steps,multiplier:RAID_DIFFICULTIES[to+1].cardMultiplier};
}
export const DIFFICULTY_CHAIN=CHAIN;
