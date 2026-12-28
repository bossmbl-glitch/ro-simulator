import {createVersionRegistry,canonicalJson,immutableJson} from './version-core.ts';
import {createInventoryLedger,previewInventory,commitInventory} from './inventory-ledger.ts';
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
function manualRequest(request:InventoryRequest):void {
 if('operations' in request&&request.operations.some(op=>op.kind!=='income'&&op.kind!=='set-bag'))throw Error('Gameplay transfer rules not verified');
}
export function previewManualInventory(journal:ManualInventoryJournal,request:InventoryRequest){
 manualRequest(request);return previewInventory(journal.state,request,registry,MANUAL_CONTRACT);
}
export function commitManualInventory(journal:ManualInventoryJournal,preview:InventoryPreview):ManualInventoryJournal{
 manualRequest(preview.request);
 return immutableJson({...journal,state:commitInventory(journal.state,preview,registry)});
}
const sameBag=(a:Counts,b:Counts)=>canonicalJson(Object.fromEntries(Object.entries(a).filter(([,n])=>n!==0)))===canonicalJson(Object.fromEntries(Object.entries(b).filter(([,n])=>n!==0)));
/** Replays manual requests; stored after-values/undo changes are never trusted on restore. */
export function isManualInventory(value:unknown,bag:Counts):value is ManualInventoryJournal{
 try{
  canonicalJson(value);const journal=value as ManualInventoryJournal;
  if(journal.format!=='ro-manual-inventory-v1'||!Array.isArray(journal.state.history))return false;
  let state=createInventoryLedger(journal.origin.bag,{},true);
  if(canonicalJson(state)!==canonicalJson(journal.origin))return false;
  for(const receipt of journal.state.history){
   const parsed=JSON.parse(receipt.signature) as {versionId:string;request:InventoryRequest};
   if(!Object.hasOwn(registry.snapshots,parsed.versionId))return false;
   manualRequest(parsed.request);
   const preview=previewInventory(state,parsed.request,registry,parsed.versionId);
   if(preview.duplicate)return false;
   state=preview.after;
  }
  return canonicalJson(state)===canonicalJson(journal.state)&&sameBag(state.bag,bag);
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
