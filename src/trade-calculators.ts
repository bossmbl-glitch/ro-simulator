/** Frontend estimate with a caller-supplied fee, not an authoritative HANS server fee table. */
export function tradeFeeEstimate(amount:number,rate:number){
 if(!Number.isSafeInteger(amount)||amount<0||amount>30000000)throw new RangeError('amount must be 0..30m integer');
 if(!Number.isFinite(rate)||rate<0||rate>1)throw new RangeError('rate must be 0..1');
 const fee=Math.ceil(amount*rate);
 return {fee,received:amount-fee};
}
