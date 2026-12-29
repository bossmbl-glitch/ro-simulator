import test from 'node:test';
import assert from 'node:assert/strict';
import {actualCardTotals} from '../src/inventory-ledger.ts';
import {physicalObservation} from '../src/physical-inventory.ts';
import {createManualInventory,previewManualInventory,commitManualInventory,isManualInventory} from '../src/manual-inventory.ts';
const a='4678:0:6',b='4678:0:5',known=new Set([a,b]),at='2026-12-29T00:00:00Z';
const j=createManualInventory({[a]:23}),rows='甲,披肩1:1,'+a+'\n乙,披肩2:1,'+a;
const op=physicalObservation(rows,j.state,known,true);
const req={id:'check',at,operations:[op]};
const prepare=(journal,r)=>previewManualInventory(journal,r,known);
const apply=(journal,r)=>commitManualInventory(journal,prepare(journal,r),known);
const undo={id:'undo',at,undo:'check'};
test('confirmed physical observations share the existing bag, replay exactly and undo atomically',()=>{
 const p=prepare(j,req);assert.equal(j.state.reconciliationRequired,true);assert.deepEqual(j.state.occupied,{});
 assert.deepEqual(actualCardTotals(p.after),{[a]:25});
 const next=commitManualInventory(j,p,known);
 assert.deepEqual(next.state.bag,j.state.bag);assert.equal(next.state.reconciliationRequired,false);
 assert.deepEqual(apply(next,req),next);
 assert.ok(isManualInventory(JSON.parse(JSON.stringify(next)),j.state.bag,known));
 assert.ok(!isManualInventory(next,j.state.bag,new Set([b])));
 const bad=structuredClone(next);bad.state.occupied['披肩1:1'].ownerId='丙';
 assert.ok(!isManualInventory(bad,j.state.bag,known));
 assert.throws(()=>prepare(next,{...req,id:'again'}));
 const restored=apply(next,undo);
 assert.ok(restored.state.reconciliationRequired);assert.deepEqual(restored.state.occupied,{});
 assert.ok(isManualInventory(restored,j.state.bag,known));
});
test('no silent corrections, duplicate physical sockets, unknown versions or unverified transfers',()=>{
 for(const line of ['甲,x,'+a+'\n乙,x,'+a,'甲,x,4678:0:7','甲,,更多','甲,x','甲,__proto__,'+a])
  assert.throws(()=>physicalObservation(line,j.state,known,true));
 assert.throws(()=>physicalObservation(rows,j.state,known,false));
 for(const operations of [[{...op,confirmed:false}],[{...op,bag:{[a]:21}}],[op,{kind:'income',counts:{[a]:1}}],[{kind:'unequip',socketId:'x',ownerId:'甲'}]])
  assert.throws(()=>prepare(j,{...req,operations}));
 assert.throws(()=>physicalObservation(rows,createManualInventory({[a]:Number.MAX_SAFE_INTEGER}).state,known,true));
});
test('stale preview and related undo blocked, even for sockets with no loose copies',()=>{
 const income=key=>({id:'later',at,operations:[{kind:'income',counts:{[key]:1}}]});
 assert.throws(()=>commitManualInventory(apply(j,income(b)),prepare(j,req),known));
 const checked=apply(j,{...req,operations:[physicalObservation('甲,x,'+b,j.state,known,true)]});
 assert.throws(()=>apply(apply(checked,income(b)),undo),/Dependent/);
 assert.throws(()=>apply(apply(checked,income(a)),undo),/Dependent/);
});
