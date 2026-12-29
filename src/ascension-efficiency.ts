import {cardbookValuation,type ExactQuote} from './cardbook-valuation.ts';
import type {previewLoadoutAscension} from './loadout-ascension.ts';
import type {FitSlot} from './card-loadout.ts';

type Preview=ReturnType<typeof previewLoadoutAscension>;

/** The same plan and material gaps as the existing ascension preview. Reference
 * purchase expenditure only: excludes opportunity cost of owned copies. Never
 * extend a finite historical listing, insert an estimated floor or assume free fees. */
export function ascensionEfficiency(preview:Preview,slots:readonly FitSlot[],knownKeys:ReadonlySet<string>,
 manualPrices:Readonly<Record<string,number>>,lookup:(key:string)=>ExactQuote|undefined){
 const limited=preview.rows.reduce((n,row)=>n+row.limited,0);
 const changed=slots.filter((slot,index)=>(slot.current?.key??null)!==(preview.proposed[index]?.key??null)).length;
 const missing=Object.fromEntries(preview.materials.missing.map(row=>[row.key,row.count]));
 const valuation=cardbookValuation(missing,knownKeys,manualPrices,lookup);
 const materialPoints=valuation.totalCards===0?0:valuation.knownAmount;
 const fee=preview.materials.points;
 const total=limited||preview.materials.unknownFees||valuation.unknownCards||materialPoints===null?null:fee+materialPoints;
 const gs=slots.some(slot=>slot.current?.gs===null)||preview.proposed.some(card=>card?.gs===null)?null:preview.delta;
 return {changed,limited,gs,fee,unknownFees:preview.materials.unknownFees,materialPoints,missing:valuation.totalCards,
  unpriced:valuation.unknownCards,total:total!==null&&Number.isFinite(total)?total:null};
}
export function efficiencyPerMillion(delta:number|null,points:number|null){
 if(delta===null||points===null||points<=0||!Number.isFinite(delta)||!Number.isFinite(points))return null;
 const result=delta/(points/1_000_000);
 return Number.isFinite(result)?result:null;
}
