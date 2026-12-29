import type {InventoryLedger,InventoryRequest} from './inventory-ledger.ts';

export type IncomePeriod='day'|'week'|'month';
type Receipt=InventoryLedger['history'][number];
type IncomeRow={key:string;label:string;batches:number;cards:number;versions:Record<string,number>};
const taipeiDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});
const add=(a:number,b:number)=>{
 const total=a+b;
 if(!Number.isSafeInteger(total)||total<0)throw Error('Income exceeds safe count');
 return total;
};
function periodAt(at:string,period:IncomePeriod){
 if(!/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(at))throw Error('Income date lacks explicit timezone');
 const timestamp=new Date(at);
 if(!Number.isFinite(timestamp.getTime()))throw Error('Invalid income date');
 const parts=Object.fromEntries(taipeiDate.formatToParts(timestamp).map(p=>[p.type,p.value]));
 if(!/^\d{4}$/.test(parts.year)||!/^\d{2}$/.test(parts.month)||!/^\d{2}$/.test(parts.day))throw Error('Invalid income period');
 const day=parts.year+'-'+parts.month+'-'+parts.day;
 if(period==='day')return {key:day,label:day};
 if(period==='month')return {key:day.slice(0,7),label:day.slice(0,7)};
 // Taiwan work week: Monday through Sunday. UTC here is only a calendar
 // arithmetic anchor for the already-converted Taiwan local calendar date.
 const start=new Date(day+'T00:00:00Z');
 start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
 const weekStart=start.toISOString().slice(0,10);
 start.setUTCDate(start.getUTCDate()+6);
 return {key:weekStart,label:weekStart+' ～ '+start.toISOString().slice(0,10)};
}
/** Count only explicit confirmed increment transactions from the validated manual journal.
 * Corrections and undo receipts are not income. A reversal removes the original
 * period's batch; historical undo-of-undo chains restore it once, if valid. */
export function summarizeIncome(history:readonly Receipt[],period:IncomePeriod){
 if(!['day','week','month'].includes(period))throw Error('Invalid income period');
 const map=new Map<string,{row:Receipt;request:InventoryRequest;index:number}>();
 history.forEach((row,index)=>{
  const parsed=JSON.parse(row.signature) as {versionId:string;request:InventoryRequest};
  if(map.has(row.id)||parsed.versionId!==row.versionId||parsed.request?.id!==row.id||parsed.request.at!==row.at||
   !('undo' in parsed.request)&&!Array.isArray(parsed.request.operations))throw Error('Invalid receipt identity');
  map.set(row.id,{row,request:parsed.request,index});
 });
 // Walk in reverse ledger order so each chain is evaluated once, including legacy undo-of-undo.
 const active=new Map<string,boolean>();
 for(let index=history.length-1;index>=0;index--){
  const row=history[index],entry=map.get(row.id)!;
  if('undo' in entry.request){
   const original=map.get(entry.request.undo);
   if(!original||original.index>=index||original.row.reversedBy!==row.id)throw Error('Invalid reversal link');
  }
  if(row.reversedBy){
   const reversal=map.get(row.reversedBy);
   if(!reversal||reversal.index<=index||!('undo' in reversal.request)||reversal.request.undo!==row.id||
      !active.has(reversal.row.id))throw Error('Invalid reversal chain');
   active.set(row.id,!active.get(reversal.row.id));
  }else active.set(row.id,true);
 }
 const rows=new Map<string,IncomeRow>();
 let totalBatches=0,totalCards=0,reversedBatches=0,excludedBatches=0;
 for(const row of history){
  const {request}=map.get(row.id)!;
  if('undo' in request)continue;
  if(!request.operations.length||request.operations.some(op=>op.kind!=='income')||!row.changes.length){
   excludedBatches=add(excludedBatches,1);continue;
  }
  if(!active.get(row.id)){reversedBatches=add(reversedBatches,1);continue;}
  const expected=new Map<string,number>();
  for(const op of request.operations){
   if(op.kind!=='income')throw Error('Invalid income operation');
   for(const [key,n] of Object.entries(op.counts)){
    if(!Number.isSafeInteger(n)||n<=0)throw Error('Invalid income amount');
    expected.set(key,add(expected.get(key)??0,n));
   }
  }
  const actual=new Map<string,number>();
  for(const change of row.changes){
   if(change.resource!=='bag'||actual.has(change.key)||!Number.isSafeInteger(change.after)||!Number.isSafeInteger(change.before)||
      change.before<0||change.after<=change.before)throw Error('Invalid income change');
   actual.set(change.key,change.after-change.before);
  }
  if(expected.size!==actual.size||[...expected].some(([key,n])=>actual.get(key)!==n))throw Error('Income receipt mismatch');
  const date=periodAt(row.at,period);
  const group=rows.get(date.key)??{...date,batches:0,cards:0,versions:Object.create(null) as Record<string,number>};
  group.batches=add(group.batches,1);totalBatches=add(totalBatches,1);
  for(const [key,n] of actual){group.cards=add(group.cards,n);group.versions[key]=add(group.versions[key]??0,n);totalCards=add(totalCards,n);}
  rows.set(date.key,group);
 }
 return {totalBatches,totalCards,reversedBatches,excludedBatches,rows:[...rows.values()].sort((a,b)=>b.key.localeCompare(a.key))};
}
