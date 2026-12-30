/** Presentation only. Never feed display strings back into calculation or storage. */
const units = [[1e20,'垓'],[1e16,'京'],[1e12,'兆'],[1e8,'億'],[1e4,'萬']] as const;
export type CompactNumberOptions={digits?:number;smallScientific?:number;sign?:boolean};
export function formatCompactNumber(value:number,opts:CompactNumberOptions={}):string {
 if(!Number.isFinite(value))return '—';
 const digits=Math.max(0,Math.min(10,opts.digits??2));
 const n=Object.is(value,-0)?0:value;
 const lead=opts.sign&&n>0?'+':'';
 if(n!==0&&Math.abs(n)<(opts.smallScientific??0))return lead+n.toExponential(3);
 const fmt=(v:number,d=digits)=>new Intl.NumberFormat('zh-TW',{maximumFractionDigits:d}).format(v);
 const rounded=(v:number,d:number)=>Number(new Intl.NumberFormat('en-US',{maximumFractionDigits:d,useGrouping:false}).format(v));
 const abs=Math.abs(n);
 if(abs>=1e24)return lead+n.toExponential(3);
 for(const [threshold,unit] of units){
  const places=2;
  if(abs>=threshold||rounded(abs/(threshold/1e4),threshold===1e4?digits:places)>=1e4)
   return lead+fmt(n/threshold,places)+' '+unit;
 }
 return lead+fmt(n);
}
/** String() is the shortest round-trip representation of the exact JS number. */
export function fullNumber(value:number):string{return Number.isFinite(value)?String(Object.is(value,-0)?0:value):'—';}
