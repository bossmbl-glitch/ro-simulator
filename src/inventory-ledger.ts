import {checkSwap,type ObservedSwap} from './observed-swap.ts';
import {checkSocket,type ObservedSocket} from './observed-socket.ts';
import {assertKey,canonicalJson,immutableJson,resolveRule} from './version-core.ts';
import type {VersionRegistry} from './version-core.ts';
import {isObservedCraft,type ObservedCraft} from './observed-craft.ts';
import {checkCraftSocket,type ObservedCraftSocket} from './observed-craft-socket.ts';

export type Counts=Readonly<Record<string,number>>;
export type Occupancy=Readonly<{ownerId:string;cardKey:string}>;
type Occupied=Readonly<Record<string,Occupancy>>;
export type InventoryRule =
 | {kind:'transfer';equip:'bag-to-socket'|'unknown';unequip:'return-to-bag'|'unknown';sharing:'shared'|'unknown'}
 | {kind:'recipe';inputs:Counts;outputs:Counts;fee:number|null;currency:string};
export type InventoryOperation =
 | {kind:'income';counts:Counts}
 | {kind:'set-bag';counts:Counts}
 | {kind:'equip';socketId:string;ownerId:string;cardKey:string}
 | {kind:'unequip';socketId:string;ownerId:string}
 | {kind:'craft';recipeKey:string;quantity:number}
 | {kind:'reconcile';bag:Counts;occupied:Occupied;confirmed?:true}
 | ObservedSwap
 | ObservedSocket
 | ObservedCraft
 | ObservedCraftSocket;
export type InventoryRequest = Readonly<{
 id:string;at:string;operations:readonly InventoryOperation[];acceptUnknownFees?:boolean;
}> | Readonly<{id:string;at:string;undo:string}>;
type Change =
 | {resource:'bag';key:string;before:number;after:number}
 | {resource:'socket';key:string;before:Occupancy|null;after:Occupancy|null}
 | {resource:'reconciliation';key:'required';before:boolean;after:boolean};
type Receipt=Readonly<{
 id:string;at:string;versionId:string;signature:string;changes:readonly Change[];resources:readonly string[];reversedBy?:string;
}>;
export type InventoryLedger=Readonly<{
 schemaVersion:1;revision:number;bag:Counts;occupied:Occupied;history:readonly Receipt[];
 reconciliationRequired:boolean;sync:'pending'|'synced';
}>;
export type InventoryPreview=Readonly<{
 revision:number;versionId:string;request:InventoryRequest;duplicate:boolean;
 changes:readonly Change[];resources:readonly string[];fees:readonly {recipeKey:string;amount:number|null;currency:string}[];
 after:InventoryLedger;
}>;

function count(n:number,positive=false):void {
 if(!Number.isSafeInteger(n)||n<(positive?1:0))throw Error('Count must be a non-negative safe integer');
}
function checkCounts(values:Counts,positive=false):void {
 for(const [key,n] of Object.entries(values)){assertKey(key);count(n,positive);}
}
function checkOccupied(values:Occupied):void {
 for(const [socket,value] of Object.entries(values)){
  assertKey(socket);assertKey(value.ownerId);assertKey(value.cardKey);
 }
}
export function createInventoryLedger(bag:Counts,occupied:Occupied={},reconciliationRequired=false):InventoryLedger {
 checkCounts(bag);checkOccupied(occupied);
 return immutableJson({schemaVersion:1,revision:0,bag,occupied,history:[],reconciliationRequired,sync:'pending'});
}
export function actualCardTotals(state:InventoryLedger):Counts {
 const totals={...state.bag};
 for(const {cardKey} of Object.values(state.occupied)){totals[cardKey]=(totals[cardKey]??0)+1;count(totals[cardKey]);}
 return immutableJson(totals);
}
function changesBetween(before:InventoryLedger,after:InventoryLedger):Change[]{
 const changes:Change[]=[];
 for(const key of new Set([...Object.keys(before.bag),...Object.keys(after.bag)])){
  const a=before.bag[key]??0,b=after.bag[key]??0;
  if(a!==b)changes.push({resource:'bag',key,before:a,after:b});
 }
 for(const key of new Set([...Object.keys(before.occupied),...Object.keys(after.occupied)])){
  const a=before.occupied[key]??null,b=after.occupied[key]??null;
  if(canonicalJson(a)!==canonicalJson(b))changes.push({resource:'socket',key,before:a,after:b});
 }
 if(before.reconciliationRequired!==after.reconciliationRequired)changes.push({resource:'reconciliation',key:'required',before:before.reconciliationRequired,after:after.reconciliationRequired});
 return changes;
}
function knownRule(registry:VersionRegistry<InventoryRule>,versionId:string,key:string):InventoryRule {
 const result=resolveRule(registry,versionId,key);
 if(result.status!=='known'||result.evidence.confidence!=='verified')throw Error('Verified same-version rule required: '+key);
 return result.value;
}
/** Preview is pure. Commit below re-derives it and never trusts caller-supplied after/changes. */
export function previewInventory(state:InventoryLedger,request:InventoryRequest,registry:VersionRegistry<InventoryRule>,versionId:string):InventoryPreview {
 return derivePreview(state,request,registry,versionId,false);
}

// Only validation of existing v1 history may reproduce retired transaction semantics.
function derivePreview(state:InventoryLedger,request:InventoryRequest,registry:VersionRegistry<InventoryRule>,versionId:string,replaying:boolean):InventoryPreview {
 assertKey(request.id);
 if(typeof request.at!=='string'||!Number.isFinite(Date.parse(request.at)))throw Error('Explicit transaction date required');
 // Validate the selected version even for an income; it must not silently switch to a default.
 resolveRule(registry,versionId,'inventory:transfer');
 checkCounts(state.bag);checkOccupied(state.occupied);count(state.revision);
 const signature=canonicalJson({versionId,request});
 const previous=state.history.find(row=>row.id===request.id);
 if(previous){
  if(previous.signature!==signature)throw Error('Transaction ID reused with different content');
  return immutableJson({revision:state.revision,versionId,request,duplicate:true,changes:[],resources:[],fees:[],after:state});
 }
 let bag={...state.bag},occupied={...state.occupied},reconciliationRequired=state.reconciliationRequired;
 const fees:{recipeKey:string;amount:number|null;currency:string}[]=[];
 const resources=new Set<string>();
 const adjust=(key:string,delta:number)=>{
  assertKey(key);
  resources.add('bag:'+key);
  const next=(bag[key]??0)+delta;
  count(next);bag[key]=next;
 };
 const transfer=()=>{
  const rule=knownRule(registry,versionId,'inventory:transfer');
  if(rule.kind!=='transfer')throw Error('Expected transfer rule');
  return rule;
 };
 if('undo' in request){
  const index=state.history.findIndex(row=>row.id===request.undo);
  const original=state.history[index];
  if(!original||original.reversedBy||(!replaying&&(!original.changes.length||isUndoReceipt(original)||state.history.some(row=>row.reversedBy===original.id))))throw Error('Transaction cannot be undone');
  const touched=new Set(original.resources);
  if(state.history.slice(index+1).some(row=>row.resources.some(key=>touched.has(key))))throw Error('Dependent later transaction prevents undo');
  original.resources.forEach(key=>resources.add(key));
  for(const change of original.changes){
   if(change.resource==='bag')bag[change.key]=change.before;
   else if(change.resource==='socket'){
    if(change.before)occupied[change.key]=change.before;else delete occupied[change.key];
   }else reconciliationRequired=change.before;
  }
 }else{
  if(!request.operations.length)throw Error('Empty transaction');
  if(request.operations.some(op=>op.kind==='observe-craft'||op.kind==='observe-craft-socket')&&request.operations.length!==1)throw Error('Observed craft must be a separate transaction');
  for(const op of request.operations){
   if(op.kind==='income'||op.kind==='set-bag'){
    if(!replaying&&op.kind==='income'&&!Object.keys(op.counts).length)throw Error('Empty income');
    checkCounts(op.counts,op.kind==='income');
    for(const [key,n] of Object.entries(op.counts)){
     if(op.kind==='income')adjust(key,n);else {resources.add('bag:'+key);bag[key]=n;}
    }
   }else if(op.kind==='observe-swap'){
    if(request.operations.length!==1)throw Error('A swap observation must be separate');
    checkSwap(state,op);
    resources.add('reconciliation:required');
    for(const row of op.sockets){
     resources.add('socket:'+row.socketId);
     occupied[row.socketId]={ownerId:op.ownerId,cardKey:row.after};
    }
    for(const row of op.counts){
     // Even net-zero counts were read and are dependencies for undo.
     if(row.before===row.after)resources.add('bag:'+row.cardKey);
     else adjust(row.cardKey,row.after-row.before);
    }
   }else if(op.kind==='observe-socket'){
    if(request.operations.length!==1)throw Error('A socket observation must be separate');
    const card=checkSocket(state,op);
    resources.add('socket:'+op.socketId);
    resources.add('reconciliation:required');
    adjust(card,op.bagAfter-op.bagBefore);
    if(op.after===null)delete occupied[op.socketId];
    else occupied[op.socketId]={ownerId:op.ownerId,cardKey:card};
   }else if(op.kind==='observe-craft'){
    if(!isObservedCraft(op))throw Error('Invalid user-observed craft');
    // This is a confirmed observation of bag changes, not an execution of a
    // gameplay craft rule or a reconciliation of physical equipment.
    adjust(op.sourceKey,-op.consumed);adjust(op.outputKey,op.produced);
   }else if(op.kind==='observe-craft-socket'){
    checkCraftSocket(state,op);
    resources.add('socket:'+op.socketId);
    resources.add('reconciliation:required');
    adjust(op.sourceKey,-op.consumed);
    const remaining=op.produced-1;
    if(remaining===0)resources.add('bag:'+op.outputKey); // Read even when the net bag change is zero.
    else adjust(op.outputKey,remaining);
    occupied[op.socketId]={ownerId:op.ownerId,cardKey:op.outputKey};
   }else if(op.kind==='reconcile'){
    if(!reconciliationRequired)throw Error('Already reconciled');
    checkCounts(op.bag);checkOccupied(op.occupied);
    resources.add('ledger:ownership');resources.add('reconciliation:required');
    for(const key of new Set([...Object.keys(bag),...Object.keys(op.bag)]))resources.add('bag:'+key);
    for(const key of new Set([...Object.keys(occupied),...Object.keys(op.occupied)]))resources.add('socket:'+key);
    if(op.confirmed)for(const {cardKey} of Object.values(op.occupied))resources.add('bag:'+cardKey);
    bag={...op.bag};occupied={...op.occupied};reconciliationRequired=false;
   }else{
    if(reconciliationRequired)throw Error('Legacy occupancy requires explicit reconciliation');
    resources.add('reconciliation:required');
    if(op.kind==='craft'){
     count(op.quantity,true);
     const recipe=knownRule(registry,versionId,op.recipeKey);
     if(recipe.kind!=='recipe')throw Error('Expected recipe');
     checkCounts(recipe.inputs,true);checkCounts(recipe.outputs,true);assertKey(recipe.currency);
     if(!Object.keys(recipe.inputs).length||!Object.keys(recipe.outputs).length)throw Error('Empty recipe');
     if(recipe.fee!==null)count(recipe.fee);
     // Inputs are checked before any output is credited, including cyclic/self recipes.
     for(const [key,n] of Object.entries(recipe.inputs)){
      const consumed=n*op.quantity;count(consumed,true);adjust(key,-consumed);
     }
     for(const [key,n] of Object.entries(recipe.outputs)){
      const produced=n*op.quantity;count(produced,true);adjust(key,produced);
     }
     const amount=recipe.fee===null?null:recipe.fee*op.quantity;
     if(amount!==null)count(amount);
     fees.push({recipeKey:op.recipeKey,amount,currency:recipe.currency});
    }else if(op.kind==='equip'||op.kind==='unequip'){
     assertKey(op.socketId);assertKey(op.ownerId);
     resources.add('socket:'+op.socketId);resources.add('ledger:ownership');
     const old=occupied[op.socketId],rule=transfer();
     if(old&&old.ownerId!==op.ownerId)throw Error('Socket belongs to another physical owner');
     if(op.kind==='equip'){
      assertKey(op.cardKey);
      if(old?.cardKey===op.cardKey)continue;
      if(rule.equip!=='bag-to-socket')throw Error('Equip rule unverified');
      if(Object.values(occupied).some(v=>v.ownerId!==op.ownerId)&&rule.sharing!=='shared')throw Error('Cross-character inventory sharing unverified');
      if(old){
       if(rule.unequip!=='return-to-bag')throw Error('Unequip rule unverified');
       adjust(old.cardKey,1);
      }
      adjust(op.cardKey,-1);occupied[op.socketId]={ownerId:op.ownerId,cardKey:op.cardKey};
     }else{
      if(!old)throw Error('Empty socket');
      if(rule.unequip!=='return-to-bag')throw Error('Unequip rule unverified');
      adjust(old.cardKey,1);delete occupied[op.socketId];
     }
    }else throw Error('Unsupported operation');
   }
  }
 }
 const mutable={...state,bag,occupied,reconciliationRequired};
 if(!reconciliationRequired)actualCardTotals(mutable);
 const changes=changesBetween(state,mutable);
 // A priced or unpriced craft still has a fee to acknowledge even if item counts balance.
 if(!replaying&&!changes.length&&!fees.some(f=>f.amount!==0))throw Error('No inventory change');
 const history=state.history.map(row=>'undo' in request&&row.id===request.undo?{...row,reversedBy:request.id}:row);
 const revision=state.revision+1;count(revision);
 const after:InventoryLedger={...mutable,revision,sync:'pending',history:[...history,{
  id:request.id,at:request.at,versionId,signature,changes,resources:[...resources].sort(),
 }]};
 actualCardTotals(after);
 return immutableJson({revision:state.revision,versionId,request,duplicate:false,changes,resources:[...resources].sort(),fees,after});
}
export function isUndoReceipt(row:Receipt):boolean{
 const {request}=JSON.parse(row.signature);
 return Object.hasOwn(request,'undo');
}

/** Read-only compatibility check. Never return a replay preview or accept it for commit. */
export function matchesInventoryHistory(origin:InventoryLedger,stored:InventoryLedger,registry:VersionRegistry<InventoryRule>,validate:(request:InventoryRequest,versionId:string,state:InventoryLedger)=>void):boolean{
 try{
  let state=origin;
  for(const receipt of stored.history){
   const {versionId,request}=JSON.parse(receipt.signature) as {versionId:string;request:InventoryRequest};
   if(!Object.hasOwn(registry.snapshots,versionId))return false;
   validate(request,versionId,state);
   const preview=derivePreview(state,request,registry,versionId,true);
   if(preview.duplicate)return false;
   state=preview.after;
  }
  return canonicalJson(state)===canonicalJson(stored);
 }catch{return false;}
}
export function commitInventory(state:InventoryLedger,preview:InventoryPreview,registry:VersionRegistry<InventoryRule>):InventoryLedger {
 if(preview.versionId!==registry.currentJerryVersionId)throw Error('Actual inventory commits require the current Jerry version');
 const verified=previewInventory(state,preview.request,registry,preview.versionId);
 if(verified.duplicate)return state;
 if(preview.revision!==state.revision)throw Error('Stale inventory preview');
 // Same ID with changed snapshot contents must not turn an old preview into a different purchase.
 if(canonicalJson(verified.changes)!==canonicalJson(preview.changes)||canonicalJson(verified.fees)!==canonicalJson(preview.fees)||canonicalJson(verified.resources)!==canonicalJson(preview.resources))throw Error('Preview rules or changes no longer match');
 if(verified.fees.some(f=>f.amount===null)&&(!('operations' in verified.request)||!verified.request.acceptUnknownFees))throw Error('Explicit acknowledgement of unknown fees required');
 return verified.after;
}
export type LegacyMigration=Readonly<{format:'ro-inventory-migration-v1';backupBeforeMigration:Record<string,unknown>;ledger:InventoryLedger}>;
/** Existing v1 backup remains byte-equivalent as JSON data; no save is treated as a physical character. */
export function migrateLegacyInventory(backup:unknown):LegacyMigration {
 canonicalJson(backup);
 const old=backup as {format?:unknown;data?:{owned?:unknown}};
 if(old?.format!=='ro-card-loadout-v1'||!old.data||!old.data.owned||typeof old.data.owned!=='object'||Array.isArray(old.data.owned))throw Error('Expected validated legacy v1 backup');
 return immutableJson({format:'ro-inventory-migration-v1',backupBeforeMigration:backup as Record<string,unknown>,
  ledger:createInventoryLedger(old.data.owned as Counts,{},true)});
}
export function rollbackLegacyInventory(migration:LegacyMigration,discardConfirmed=false):Record<string,unknown> {
 if(migration.ledger.history.length&&!discardConfirmed)throw Error('Rollback would discard ledger transactions');
 return immutableJson(migration.backupBeforeMigration);
}
