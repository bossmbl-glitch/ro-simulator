import type {Counts} from './inventory-ledger.ts';
export type ExactQuote={kind:'average'|'reported';value:number;date:string}|{kind:'listing';value:number;quantity:number;date:string};
type Source='manual'|'average'|'reported'|'listing'|'unknown';
type ValuationLine={key:string;count:number;covered:number;unknown:number;source:Source;unit:number|null;amount:number|null;date:string|null;reason?:'version'|'unpriced'|'listing-limit'};
function integer(n:number){if(!Number.isSafeInteger(n)||n<0)throw Error('Valuation exceeds safe bounds');return n;}
function tenths(n:number){const value=integer(Math.round(n*10));if(!Number.isFinite(n)||n<0||value/10!==n)throw Error('Invalid exact unit price');return value;}
/** Reference valuation only, never claim liquidation or use unrelated tiers.
 * A lowest visible listing cannot cover more than its recorded quantity. */
export function cardbookValuation(bag:Counts,knownKeys:ReadonlySet<string>,manual:Readonly<Record<string,number>>,lookup:(key:string)=>ExactQuote|undefined){
 let totalCards=0,coveredCards=0,knownTenths=0;
 const rows:ValuationLine[]=[];
 for(const [key,count] of Object.entries(bag)){
  integer(count);if(!count)continue;
  totalCards=integer(totalCards+count);
  const known=knownKeys.has(key);
  const custom=known&&Object.hasOwn(manual,key);
  const quote=known&&!custom?lookup(key):undefined;
  const unit=custom?manual[key]:quote?.value;
  if(unit===undefined){
   rows.push({key,count,covered:0,unknown:count,source:'unknown',unit:null,amount:null,date:null,reason:known?'unpriced':'version'});
   continue;
  }
  const unitTenths=tenths(unit);
  let covered=count;
  if(quote?.kind==='listing')covered=Math.min(count,integer(quote.quantity));
  const amountTenths=integer(unitTenths*covered);
  coveredCards=integer(coveredCards+covered);knownTenths=integer(knownTenths+amountTenths);
  const unknown=count-covered;
  rows.push({key,count,covered,unknown,source:custom?'manual':quote!.kind,unit,amount:covered?amountTenths/10:null,date:quote?.date??null,...(unknown?{reason:'listing-limit' as const}:{})});
 }
 return {totalCards,coveredCards,unknownCards:totalCards-coveredCards,knownAmount:coveredCards?knownTenths/10:null,
  rows:rows.sort((a,b)=>(b.amount??-1)-(a.amount??-1)||a.key.localeCompare(b.key))};
}
