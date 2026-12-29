import type {InventoryLedger} from './inventory-ledger.ts';
import {checkId,exactVersion} from './observed-socket.ts';

export type ObservedSwap=Readonly<{
 kind:'observe-swap';ownerId:string;confirmed:true;
 sockets:readonly {socketId:string;before:string;after:string}[];
 counts:readonly {cardKey:string;before:number;after:number}[];
}>;

function rows(text:string){
 return text.trim().split(/\r?\n/).map(line=>{
  const parts=line.split(/[,，\t]/).map(s=>s.trim());
  if(parts.length!==3||parts.some(s=>!s))throw Error('每行須填滿三欄，以逗號分隔。');
  return parts;
 });
}
export function parseSwap(owner:string,slots:string,bag:string):ObservedSwap{
 return {kind:'observe-swap',ownerId:owner.trim(),confirmed:true,
  sockets:rows(slots).map(([socketId,before,after])=>({socketId,before,after})),
  counts:rows(bag).map(([cardKey,before,after])=>{
   if(!/^\d+$/.test(before)||!/^\d+$/.test(after))throw Error('張數須為非負整數。');
   return {cardKey,before:Number(before),after:Number(after)};
  })};
}

// Compare the whole batch with the original ledger. A permutation needs no intermediate loose cards.
export function checkSwap(state:InventoryLedger,op:ObservedSwap){
 if(state.reconciliationRequired||op.confirmed!==true||Object.keys(op).length!==5||
  !Array.isArray(op.sockets)||!op.sockets.length||!Array.isArray(op.counts))throw Error('請先對帳並核對換卡清單。');
 checkId(op.ownerId);
 const seen=new Set<string>(),delta=new Map<string,number>();
 for(const row of op.sockets){
  const {socketId,before,after}=row;
  checkId(socketId);
  const old=state.occupied[socketId];
  if(Object.keys(row).length!==3||seen.has(socketId)||old?.ownerId!==op.ownerId||old.cardKey!==before)
   throw Error('孔位重複、角色或原卡不符：'+socketId);
  if(!exactVersion(before)||!exactVersion(after)||before===after)throw Error('請填不同的精確版本：'+socketId);
  seen.add(socketId);
  delta.set(before,(delta.get(before)??0)+1);
  delta.set(after,(delta.get(after)??0)-1);
 }
 for(const row of op.counts){
  const {cardKey,before,after}=row;
  if(Object.keys(row).length!==3||!delta.has(cardKey))throw Error('卡冊版本重複或不在本批換卡內。');
  if(![before,after].every(n=>Number.isSafeInteger(n)&&n>=0)||before!==(state.bag[cardKey]??0)||after-before!==delta.get(cardKey))
   throw Error('未插前值不符、數量不足或持有不守恆：'+cardKey);
  delta.delete(cardKey);
 }
 if(delta.size)throw Error('缺少未插張數：'+[...delta.keys()].join('、'));
}
