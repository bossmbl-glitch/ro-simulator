import {unknownPhysical} from './observed-socket.ts';
import {checkPhysical} from './physical-inventory.ts';
import {createVersionRegistry,canonicalJson,immutableJson} from './version-core.ts';
import {createInventoryLedger,previewInventory,commitInventory,matchesInventoryHistory} from './inventory-ledger.ts';
import type {Counts,InventoryLedger,InventoryRequest,InventoryRule,InventoryPreview} from './inventory-ledger.ts';
/** Manual count semantics are frozen independently from gameplay snapshots. */
export const MANUAL_CONTRACT='manual:counts-v1';
const LEGACY_MANUAL_CONTRACT='jerry:legacy-baseline-d744708';
export type ManualInventoryJournal=Readonly<{format:'ro-manual-inventory-v1';origin:InventoryLedger;state:InventoryLedger}>;
const evidence={reference:'user-confirmed cardbook input',sourceVersion:'manual-v1',confidence:'unverified' as const,scope:'Manual quantities only; no gameplay transfer rule asserted'};
const registry=createVersionRegistry<InventoryRule>([
 {id:MANUAL_CONTRACT,channel:'jerry-current',evidence,entries:{}},
 {id:LEGACY_MANUAL_CONTRACT,channel:'history',evidence,entries:{}},
],MANUAL_CONTRACT);
export function createManualInventory(bag:Counts):ManualInventoryJournal{
 const state=createInventoryLedger(bag,{},true);
 return immutableJson({format:'ro-manual-inventory-v1',origin:state,state});
}
function manualRequest(request:InventoryRequest,versionId:string,state:InventoryLedger,known?:ReadonlySet<string>,replay=false):void {
 if(!replay&&state.history.some(r=>r.id===request.id))return; // ledger checks the complete signature before any preconditions
 if('operations' in request&&request.operations.length===1){
  const op=request.operations[0];
  if(op.kind==='observe-craft-socket'){
   if(versionId!==MANUAL_CONTRACT||(!replay&&!known))throw Error('Invalid physical craft contract');
   if(known&&(unknownPhysical(state,known).length||!known.has(op.sourceKey)||!known.has(op.outputKey)))throw Error('卡片版本待查，無法登記合成與插卡。');
   return;
  }
  if(op.kind==='reconcile'||op.kind==='observe-socket'||op.kind==='observe-swap'){
   if(versionId!==MANUAL_CONTRACT||'undo' in request||(!replay&&!known))throw Error('Invalid physical contract');
   if(op.kind==='reconcile')checkPhysical(op,state,known);
   else if(op.kind==='observe-swap'){
    if(known&&(unknownPhysical(state,known).length||op.counts.some(row=>!known.has(row.cardKey))))throw Error('卡片版本待查，無法換卡登記。');
   }else if(known&&(unknownPhysical(state,known).length||!known.has(op.before??op.after??'')))throw Error('卡片版本待查，無法登記。');
   return;
  }
 }
 if('operations' in request&&request.operations.some(op=>op.kind!=='income'&&op.kind!=='set-bag'&&(op.kind!=='observe-craft'||versionId!==MANUAL_CONTRACT)))throw Error('Gameplay transfer rules not verified');
}
export function previewManualInventory(journal:ManualInventoryJournal,request:InventoryRequest,known?:ReadonlySet<string>){
 manualRequest(request,MANUAL_CONTRACT,journal.state,known);return previewInventory(journal.state,request,registry,MANUAL_CONTRACT);
}
export function commitManualInventory(journal:ManualInventoryJournal,preview:InventoryPreview,known?:ReadonlySet<string>):ManualInventoryJournal{
 manualRequest(preview.request,preview.versionId,journal.state,known);
 return immutableJson({...journal,state:commitInventory(journal.state,preview,registry)});
}
const sameBag=(a:Counts,b:Counts)=>canonicalJson(Object.fromEntries(Object.entries(a).filter(([,n])=>n!==0)))===canonicalJson(Object.fromEntries(Object.entries(b).filter(([,n])=>n!==0)));
/** Replays manual requests; stored after-values/undo changes are never trusted on restore. */
export function isManualInventory(value:unknown,bag:Counts,known?:ReadonlySet<string>):value is ManualInventoryJournal{
 try{
  canonicalJson(value);const journal=value as ManualInventoryJournal;
  if(journal.format!=='ro-manual-inventory-v1'||!Array.isArray(journal.state.history))return false;
  const state=createInventoryLedger(journal.origin.bag,{},true);
  if(canonicalJson(state)!==canonicalJson(journal.origin))return false;
  return matchesInventoryHistory(state,journal.state,registry,(request,version,current)=>manualRequest(request,version,current,known,true))&&sameBag(journal.state.bag,bag);
 }catch{return false;}
}
export type IncomeOption=Readonly<{key:string;name:string;baseName:string;version:string}>;
export function changedManualCounts(previous:Counts,next:Counts):Record<string,number>{
 return Object.fromEntries([...new Set([...Object.keys(previous),...Object.keys(next)])]
  .filter(key=>(previous[key]??0)!==(next[key]??0)).map(key=>[key,next[key]??0]));
}
export function parseIncome(text:string,options:readonly IncomeOption[]){
 const counts:Record<string,number>={};
 const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase();
 const rows=text.normalize('NFKC').replace(/^\uFEFF/,'').split(/\r?\n/).flatMap((raw,index)=>{
  if(!raw.trim())return [];
  const columns=raw.split(/[,|\t]/).map(s=>s.trim());
  const hasVersion=columns.length===3,quantity=columns.at(-1)??'';
  const count=(columns.length===2||hasVersion)&&/^\+?\d+$/.test(quantity)?Number(quantity):NaN;
  const token=columns[0],version=hasVersion?norm(columns[1]):null;
  const candidates=options.filter(o=>[o.key,o.name,o.baseName,o.baseName+'・'+o.version].some(name=>norm(name)===norm(token))&&
   (version===null||version===norm(o.version)));
  const unique=[...new Map(candidates.map(o=>[o.key,o])).values()];
  let status:'matched'|'ambiguous'|'unknown'|'invalid'=!Number.isSafeInteger(count)||count<=0?'invalid':unique.length===1?'matched':unique.length?'ambiguous':'unknown';
  const key=unique.length===1?unique[0].key:null;
  if(status==='matched'&&key){
   const total=(counts[key]??0)+count;
   if(!Number.isSafeInteger(total))status='invalid';else counts[key]=total;
  }
  return [{line:index+1,token,count:Number.isFinite(count)?count:null,key,status,candidates:unique.map(o=>({key:o.key,name:o.name}))}];
 });
 return immutableJson({rows,counts,valid:rows.length>0&&rows.every(r=>r.status==='matched')});
}
