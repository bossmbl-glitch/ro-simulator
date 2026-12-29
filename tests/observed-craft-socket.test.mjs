import test from 'node:test';
import assert from 'node:assert/strict';
import {actualCardTotals} from '../src/inventory-ledger.ts';
import {physicalObservation} from '../src/physical-inventory.ts';
import {createManualInventory,previewManualInventory,commitManualInventory,isManualInventory,MANUAL_CONTRACT} from '../src/manual-inventory.ts';
import {summarizeIncome} from '../src/income-statistics.ts';

const source='4678:0:6',product='4678:1',other='4997:0:6',at='2026-12-29T00:00:00Z';
const known=new Set([source,product,other]);
const initial=createManualInventory({[source]:23,[product]:2,[other]:3});
const apply=(journal,request)=>commitManualInventory(journal,previewManualInventory(journal,request,known),known);
const reconciled=apply(initial,{id:'reconcile',at,operations:[physicalObservation('乙,已占孔:1,'+other,initial.state,known,true)]});
const op={kind:'observe-craft-socket',sourceKey:source,outputKey:product,consumed:5,produced:2,fee:1500000,confirmed:true,
 ownerId:'甲',socketId:'披肩001:1',sourceBefore:23,sourceAfter:18,outputBefore:2,outputAfter:3};
const request={id:'crafted-and-equipped',at,operations:[op]};
const undo={id:'undo',at,undo:request.id};

test('witnessed craft / one empty physical socket changes exactly two bag versions and one socket, idempotently and with replay',()=>{
 const original=JSON.stringify(reconciled);
 const preview=previewManualInventory(reconciled,request,known);
 assert.equal(JSON.stringify(reconciled),original);
 assert.deepEqual(preview.changes,[
  {resource:'bag',key:source,before:23,after:18},
  {resource:'bag',key:product,before:2,after:3},
  {resource:'socket',key:op.socketId,before:null,after:{ownerId:op.ownerId,cardKey:product}},
 ]);
 assert.deepEqual(preview.resources,['bag:'+source,'bag:'+product,'reconciliation:required','socket:'+op.socketId]);
 const next=commitManualInventory(reconciled,preview,known);
 assert.equal(next.state.bag[source],18);
 assert.equal(next.state.bag[product],3);
 assert.deepEqual(actualCardTotals(next.state),{[source]:18,[product]:4,[other]:4});
 assert.equal(next.state.history.at(-1).versionId,MANUAL_CONTRACT);
 assert.equal(next.state.sync,'pending');
 assert.deepEqual(commitManualInventory(next,preview,known),next);
 assert.equal(summarizeIncome(next.state.history,'day').totalCards,0);
 assert.ok(isManualInventory(JSON.parse(JSON.stringify(next)),next.state.bag));
 assert.ok(isManualInventory(next,next.state.bag,known));
 const tampered=structuredClone(next);tampered.state.occupied[op.socketId].ownerId='丙';
 assert.equal(isManualInventory(tampered,tampered.state.bag),false);
 assert.throws(()=>apply(next,{...request,operations:[{...op,fee:null}]}),/reused/);
 const unrelated=apply(next,{id:'unrelated',at,operations:[{kind:'income',counts:{[other]:1}}]});
 const restored=apply(unrelated,undo);
 assert.deepEqual(restored.state.bag,{...reconciled.state.bag,[other]:4});
 assert.deepEqual(restored.state.occupied,reconciled.state.occupied);assert.ok(isManualInventory(restored,restored.state.bag));
 for(const key of [source,product]){
  const related=apply(next,{id:'related-'+key,at,operations:[{kind:'income',counts:{[key]:1}}]});
  assert.throws(()=>apply(related,undo),/Dependent/);
 }
 const removed=apply(next,{id:'removed',at,operations:[{kind:'observe-socket',ownerId:op.ownerId,socketId:op.socketId,
  before:product,after:null,bagBefore:3,bagAfter:4,confirmed:true}]});
 assert.throws(()=>apply(removed,undo),/Dependent/);
 assert.equal(JSON.stringify(reconciled),original);
});

test('one produced card creates no loose output and keeps the zero-delta output dependency',()=>{
 const single={...request,operations:[{...op,produced:1,outputAfter:2}]};
 const next=apply(reconciled,single);
 assert.equal(next.state.bag[product],2);
 assert.equal(actualCardTotals(next.state)[product],3);
 assert.ok(next.state.history.at(-1).resources.includes('bag:'+product));
 assert.equal(next.state.history.at(-1).changes.some(c=>c.resource==='bag'&&c.key===product),false);
 assert.throws(()=>apply(apply(next,{id:'output',at,operations:[{kind:'income',counts:{[product]:1}}]}),undo),/Dependent/);
 const restored=apply(next,undo);
 assert.deepEqual(restored.state.bag,reconciled.state.bag);assert.deepEqual(restored.state.occupied,reconciled.state.occupied);
 // No previously recorded output key: the crafted card is entirely in an observed socket.
 const emptyProduct=createManualInventory({[source]:23});
 const checked=apply(emptyProduct,{id:'check-empty',at,operations:[physicalObservation('',emptyProduct.state,known,true)]});
 const p=apply(checked,{...single,operations:[{...single.operations[0],outputBefore:0,outputAfter:0}]});
 assert.equal(Object.hasOwn(p.state.bag,product),false);
 assert.equal(actualCardTotals(p.state)[product],1);
 assert.deepEqual(apply(p,undo).state.bag,checked.state.bag);
});

test('reject incomplete reconciliation, material shortage, wrong version, wrong owner, occupied socket, mixed operations, stale or unknown catalog atomically',()=>{
 assert.throws(()=>apply(initial,request));
 const raw=JSON.stringify(reconciled);
 for(const patch of [
  {confirmed:false},{sourceBefore:24,sourceAfter:19},{consumed:24,sourceAfter:-1},
  {sourceAfter:19},{outputBefore:3,outputAfter:4},{outputAfter:4},{outputAfter:-1},
  {produced:0},{produced:6},{outputKey:'4678:2'},{sourceKey:'4678:0:5',outputKey:'4678:1'},
  {fee:-1},{ownerId:''},{socketId:'__proto__'},{socketId:'已占孔:1'},{extra:true}
 ])assert.throws(()=>apply(reconciled,{...request,operations:[{...op,...patch}]}),undefined,JSON.stringify(patch));
 assert.throws(()=>previewManualInventory(reconciled,request));
 assert.throws(()=>previewManualInventory(reconciled,request,new Set([source,other])));
 assert.throws(()=>apply(reconciled,{...request,operations:[op,{kind:'income',counts:{[source]:1}}]}));
 const before=previewManualInventory(reconciled,request,known),changed=apply(reconciled,{id:'changed',at,operations:[{kind:'income',counts:{[other]:1}}]});
 assert.throws(()=>commitManualInventory(changed,before,known),/Stale/);
 // The original owner of an emptied physical socket cannot silently change.
 const filled=apply(reconciled,{id:'existing-insert',at,operations:[{kind:'observe-socket',ownerId:'乙',socketId:op.socketId,
  before:null,after:other,bagBefore:3,bagAfter:2,confirmed:true}]});
 const empty=apply(filled,{id:'existing-remove',at,operations:[{kind:'observe-socket',ownerId:'乙',socketId:op.socketId,
  before:other,after:null,bagBefore:2,bagAfter:3,confirmed:true}]});
 assert.throws(()=>apply(empty,request),/跨角色/);
 assert.equal(JSON.stringify(reconciled),raw);
});
