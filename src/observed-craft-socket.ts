import type {InventoryLedger} from './inventory-ledger.ts';
import {isObservedCraft} from './observed-craft.ts';
import {checkSocket} from './observed-socket.ts';

/** A witnessed bag craft followed by placing one of its products into an empty
 * physical socket. Not an in-socket upgrade, replacement or inferred game rule. */
export type ObservedCraftSocket=Readonly<{
 kind:'observe-craft-socket';sourceKey:string;outputKey:string;consumed:number;produced:number;
 fee:number|null;confirmed:true;ownerId:string;socketId:string;
 sourceBefore:number;sourceAfter:number;outputBefore:number;outputAfter:number;
}>;
export function isObservedCraftSocket(value:unknown):value is ObservedCraftSocket{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as ObservedCraftSocket;
 return Object.keys(v).length===13&&v.kind==='observe-craft-socket'&&typeof v.ownerId==='string'&&typeof v.socketId==='string'&&
  isObservedCraft({kind:'observe-craft',sourceKey:v.sourceKey,outputKey:v.outputKey,consumed:v.consumed,produced:v.produced,fee:v.fee,confirmed:v.confirmed})&&
  [v.sourceBefore,v.sourceAfter,v.outputBefore,v.outputAfter].every(n=>Number.isSafeInteger(n)&&n>=0)&&
  v.sourceBefore-v.consumed===v.sourceAfter&&Number.isSafeInteger(v.outputBefore+v.produced)&&v.outputBefore+v.produced-1===v.outputAfter;
}
/** Compare both observed before-values with the one original ledger. The normal
 * socket validator also enforces empty socket and historical owner identity. */
export function checkCraftSocket(state:InventoryLedger,op:ObservedCraftSocket){
 if(!isObservedCraftSocket(op)||state.reconciliationRequired)throw Error('請先完成實體對帳，並核對實際合成及插入空孔的前後張數。');
 if(op.sourceBefore!==(state.bag[op.sourceKey]??0)||op.outputBefore!==(state.bag[op.outputKey]??0))
  throw Error('未插卡冊前值不符，或材料不足。請重新核對遊戲結果。');
 const afterCraft={...state,bag:{...state.bag,[op.sourceKey]:op.sourceAfter,[op.outputKey]:op.outputBefore+op.produced}};
 checkSocket(afterCraft,{kind:'observe-socket',ownerId:op.ownerId,socketId:op.socketId,before:null,after:op.outputKey,
  bagBefore:op.outputBefore+op.produced,bagAfter:op.outputAfter,confirmed:true});
}
