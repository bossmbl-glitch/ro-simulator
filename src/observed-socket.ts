import type {InventoryLedger} from './inventory-ledger.ts';
import {assertKey} from './version-core.ts';

export function checkId(id:string){
 assertKey(id);
 if(Object.hasOwn(Object.prototype,id)||!/^[\p{L}\p{N}_:.\-]{1,80}$/u.test(id)||id!==id.normalize('NFKC'))throw Error('角色與實體孔位請使用 1–80 字的固定 ID，不含空白或全形代碼。');
}

// Historical keys retain their spelling even when a later catalog no longer has the card.
export function exactVersion(key:string){
 return typeof key==='string'&&/^[1-9]\d*:(?:0(?::[1-9]\d*)?|[1-9]\d*)$/.test(key)&&key.split(':').every(n=>Number.isSafeInteger(Number(n)));
}
export function unknownPhysical(state:InventoryLedger,known:{has:(key:string)=>boolean}){
 return [...new Set([...Object.keys(state.bag),...Object.values(state.occupied).map(v=>v.cardKey)])].filter(key=>!known.has(key));
}

export type ObservedSocket=Readonly<{kind:'observe-socket';socketId:string;ownerId:string;before:string|null;after:string|null;
 bagBefore:number;bagAfter:number;confirmed:true}>;

// Only a single witnessed move with conserved ownership. No game transfer rule or inferred return.
export function checkSocket(state:InventoryLedger,op:ObservedSocket){
 if(state.reconciliationRequired||op.confirmed!==true||Object.keys(op).length!==8)throw Error('請先完成實體對帳並核對本次插卸。');
 checkId(op.socketId);checkId(op.ownerId);
 const old=state.occupied[op.socketId];
 if((old?.cardKey??null)!==op.before||(op.before===null)===(op.after===null))throw Error('孔位前值不符或已占用，不能直接換卡。');
 const card=op.before??op.after;
 if(!card||!exactVersion(card))throw Error('卡片版本 ID 無效。');
 if(old&&old.ownerId!==op.ownerId)throw Error('實體孔位角色不符。');
 // An emptied socket cannot silently change owners on reinsertion.
 if(!old)for(let i=state.history.length-1;i>=0;i--){
  const row=state.history[i];
  if(row.reversedBy)continue;
  const change=row.changes.find(c=>c.resource==='socket'&&c.key===op.socketId);
  if(change?.resource!=='socket'||'undo' in JSON.parse(row.signature).request)continue;
  if((change.after??change.before)?.ownerId!==op.ownerId)throw Error('不支援跨角色轉移同一孔位。');
  break;
 }
 if(![op.bagBefore,op.bagAfter].every(n=>Number.isSafeInteger(n)&&n>=0)||op.bagBefore!==(state.bag[card]??0)||
  op.bagAfter-op.bagBefore!==(op.after===null?1:-1))throw Error('未插卡冊前值不符、數量不足或總持有不守恆。');
 return card;
}
