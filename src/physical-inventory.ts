import {assertKey,canonicalJson} from './version-core.ts';
import {actualCardTotals,type InventoryLedger,type InventoryOperation,type Occupancy} from './inventory-ledger.ts';

type Reconcile=Extract<InventoryOperation,{kind:'reconcile'}>;
function checkId(id:string){
 assertKey(id);
 if(Object.hasOwn(Object.prototype,id)||!/^[\p{L}\p{N}_:.\-]{1,80}$/u.test(id)||id!==id.normalize('NFKC'))throw Error('角色與實體孔位請使用 1–80 字的固定 ID，不含空白或全形代碼。');
}

// The equipment instance + socket ID is global across owners. Never infer it from a simulated loadout.
export function checkPhysical(op:Reconcile,state:InventoryLedger,known?:ReadonlySet<string>){
 if(!known||op.confirmed!==true||!op.occupied||typeof op.occupied!=='object'||Array.isArray(op.occupied)||
  canonicalJson(op.bag)!==canonicalJson(state.bag))throw Error('卡冊未核對或已變動，請重新預覽。');
 for(const key of Object.keys(op.bag))if(!known.has(key))throw Error('卡冊版本無法核對：'+key);
 for(const [socket,entry] of Object.entries(op.occupied)){
  checkId(socket);checkId(entry.ownerId);
  if(Object.keys(entry).length!==2||!known.has(entry.cardKey))throw Error('未知卡片版本：'+entry.cardKey);
 }
 actualCardTotals({...state,occupied:op.occupied});
}

export function physicalObservation(text:string,state:InventoryLedger,known:ReadonlySet<string>,confirmed:boolean){
 if(!confirmed||!state.reconciliationRequired)throw Error('請先核對未插卡冊與全部實體孔位。');
 const occupied:Record<string,Occupancy>={};
 for(const line of text.split(/\r?\n/)){
  if(!line.trim())continue;
  const fields=line.split(/[,，\t]/).map(x=>x.trim());
  const [ownerId,socket,cardKey]=fields;
  if(fields.length!==3||!ownerId||!socket||!cardKey)throw Error('每行需有角色 ID、實體孔位 ID、卡片版本 ID。');
  checkId(socket);
  if(Object.hasOwn(occupied,socket))throw Error('實體孔位重複：'+socket);
  occupied[socket]={ownerId,cardKey};
 }
 const op:Reconcile={kind:'reconcile',confirmed:true,bag:state.bag,occupied};
 checkPhysical(op,state,known);
 return op;
}
