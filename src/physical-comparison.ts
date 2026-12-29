import type {InventoryLedger} from './inventory-ledger.ts';
import {resolveDemandPlan} from './multi-role-demand.ts';
import {unknownPhysical} from './observed-socket.ts';

export function physicalComparison(state:InventoryLedger,owner:string,...args:Parameters<typeof resolveDemandPlan>){
 if(state.reconciliationRequired)throw Error('尚未完成實體對帳');
 const occupied=Object.values(state.occupied).filter(o=>o.ownerId===owner);
 if(!occupied.length)throw Error('未登記此實體角色的占用');
 const {resolved,hidden,byKey}=resolveDemandPlan(...args);
 const unknown=unknownPhysical(state,byKey);
 if(unknown.length)throw Error('卡片版本待核：'+unknown.join('、'));
 const actual=new Map<string,number>(),needed=new Map<string,number>();
 for(const {cardKey} of occupied)actual.set(cardKey,(actual.get(cardKey)??0)+1);
 for(const {current} of resolved.slots)if(current)needed.set(current.key,(needed.get(current.key)??0)+1);
 const rows=[...new Set([...actual.keys(),...needed.keys()])].sort().map(key=>{
  const physical=actual.get(key)??0,demand=needed.get(key)??0,bag=state.bag[key]??0;
  const add=Math.max(0,demand-physical),remove=Math.max(0,physical-demand);
  return {key,name:byKey.get(key)!.name,physical,demand,add,remove,bag,gap:Math.max(0,add-bag)};
 });
 return {rows,hidden};
}
