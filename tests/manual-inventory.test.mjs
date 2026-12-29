import test from 'node:test';
import assert from 'node:assert/strict';
import {createManualInventory,previewManualInventory,commitManualInventory,isManualInventory,parseIncome,changedManualCounts,MANUAL_CONTRACT} from '../src/manual-inventory.ts';
import {createVersionRegistry} from '../src/version-core.ts';
import {createInventoryLedger,previewInventory} from '../src/inventory-ledger.ts';
const request={id:'batch-1',at:'2026-12-28T00:00:00Z',operations:[{kind:'income',counts:{'4678:0:6':19}}]};
test('frozen legacy receipts replay, accept new manual contract and undo without gameplay-version dependency',()=>{
 const legacy='jerry:legacy-baseline-d744708',evidence={reference:'synthetic',sourceVersion:'fixture',confidence:'unverified',scope:'manual counts'};
 const registry=createVersionRegistry([{id:legacy,channel:'jerry-current',evidence,entries:{}}],legacy),origin=createInventoryLedger({'4678:0:6':23},{},true);
 const journal={format:'ro-manual-inventory-v1',origin,state:previewInventory(origin,request,registry,legacy).after};
 assert.ok(isManualInventory(journal,journal.state.bag));
 const second=commitManualInventory(journal,previewManualInventory(journal,{...request,id:'batch-2'}));
 assert.equal(second.state.bag['4678:0:6'],61);assert.equal(second.state.history[1].versionId,MANUAL_CONTRACT);assert.ok(isManualInventory(second,second.state.bag));
 const undone=commitManualInventory(journal,previewManualInventory(journal,{id:'undo-legacy',at:request.at,undo:request.id}));
 assert.equal(undone.state.bag['4678:0:6'],23);assert.ok(isManualInventory(undone,undone.state.bag));
 const invalid=structuredClone(journal);invalid.state.history[0].signature=JSON.stringify({versionId:'unknown-future-game-version',request});assert.equal(isManualInventory(invalid,invalid.state.bag),false);
});
test('only changed keys enter set-bag dependencies, independent corrections remain undoable',()=>{
 const initial=createManualInventory({A:1,B:2});assert.deepEqual(changedManualCounts({A:1,B:2},{A:1,B:3}),{B:3});
 assert.deepEqual(changedManualCounts({A:1,B:2},{A:1}),{B:0});
 let journal=commitManualInventory(initial,previewManualInventory(initial,{id:'A',at:request.at,operations:[{kind:'set-bag',counts:{A:3}}]}));
 journal=commitManualInventory(journal,previewManualInventory(journal,{id:'B',at:request.at,operations:[{kind:'set-bag',counts:changedManualCounts(journal.state.bag,{A:3,B:4})}]}));
 assert.deepEqual(journal.state.history[1].resources,['bag:B']);
 const undone=commitManualInventory(journal,previewManualInventory(journal,{id:'undoA',at:request.at,undo:'A'}));assert.deepEqual(undone.state.bag,{A:1,B:4});
});
test('manual journal income/replay/undo preserves 23+19=42 and rejects forged restored history',()=>{
 const original=createManualInventory({'4678:0:6':23});
 const preview=previewManualInventory(original,request);assert.equal(original.state.bag['4678:0:6'],23);
 const next=commitManualInventory(original,preview);assert.equal(next.state.bag['4678:0:6'],42);
 assert.ok(isManualInventory(JSON.parse(JSON.stringify(next)),next.state.bag));
 assert.equal(commitManualInventory(next,preview).state.bag['4678:0:6'],42);
 assert.equal(isManualInventory({...next,state:{...next.state,bag:{'4678:0:6':999}}},{'4678:0:6':999}),false);
 const undo=commitManualInventory(next,previewManualInventory(next,{id:'undo',at:request.at,undo:request.id}));
 assert.equal(undo.state.bag['4678:0:6'],23);assert.ok(isManualInventory(undo,undo.state.bag));
 assert.throws(()=>previewManualInventory(original,{...request,operations:[{kind:'craft',recipeKey:'x',quantity:1}]}),/not verified/);
});
test('income matching rejects ambiguous names, invalid quantities and unknown versions instead of guessing',()=>{
 const options=[{key:'4678:0:6',name:'傘蜥王卡片・改5',baseName:'傘蜥王卡片',version:'改5'},
  {key:'4678:0:1',name:'傘蜥王卡片',baseName:'傘蜥王卡片',version:'原卡'}];
 assert.equal(parseIncome('傘蜥王卡片,19',options).rows[0].status,'ambiguous');
 assert.equal(parseIncome('missing,19',options).valid,false);
 assert.equal(parseIncome('4678:0:6,-1',options).valid,false);
 assert.equal(parseIncome('4678:0:6,1.5',options).valid,false);
 assert.deepEqual(parseIncome('4678:0:6,19\n4678:0:6,2',options).counts,{'4678:0:6':21});
 assert.equal(parseIncome('傘蜥王卡片・改5,19',options).rows[0].key,'4678:0:6');
 assert.deepEqual(parseIncome('\uFEFF 傘蜥王卡片，改５，１９\r\n4678:0:6，２',options).counts,{'4678:0:6':21});
 assert.equal(parseIncome('傘蜥王卡片,missing,19',options).valid,false);
 assert.equal(parseIncome('4678:0:6,9007199254740992',options).valid,false);
});

test('pre-fix v1 empty, same-count and undo-of-undo receipts replay only as frozen history',()=>{
 // Synthetic journal emitted by dd288571, preserving its canonical signatures and reverse links.
 const journal={
  "format": "ro-manual-inventory-v1",
  "origin": {
   "bag": {
    "A": 23,
    "B": 5
   },
   "history": [],
   "occupied": {},
   "reconciliationRequired": true,
   "revision": 0,
   "schemaVersion": 1,
   "sync": "pending"
  },
  "state": {
   "bag": {
    "A": 42,
    "B": 5
   },
   "history": [
    {
     "at": "2026-12-28T00:00:00Z",
     "changes": [
      {
       "after": 42,
       "before": 23,
       "key": "A",
       "resource": "bag"
      }
     ],
     "id": "a",
     "resources": [
      "bag:A"
     ],
     "reversedBy": "u",
     "signature": "{\"request\":{\"at\":\"2026-12-28T00:00:00Z\",\"id\":\"a\",\"operations\":[{\"counts\":{\"A\":19},\"kind\":\"income\"}]},\"versionId\":\"manual:counts-v1\"}",
     "versionId": "manual:counts-v1"
    },
    {
     "at": "2026-12-28T00:00:00Z",
     "changes": [
      {
       "after": 23,
       "before": 42,
       "key": "A",
       "resource": "bag"
      }
     ],
     "id": "u",
     "resources": [
      "bag:A"
     ],
     "reversedBy": "uu",
     "signature": "{\"request\":{\"at\":\"2026-12-28T00:00:00Z\",\"id\":\"u\",\"undo\":\"a\"},\"versionId\":\"manual:counts-v1\"}",
     "versionId": "manual:counts-v1"
    },
    {
     "at": "2026-12-28T00:00:00Z",
     "changes": [
      {
       "after": 42,
       "before": 23,
       "key": "A",
       "resource": "bag"
      }
     ],
     "id": "uu",
     "resources": [
      "bag:A"
     ],
     "signature": "{\"request\":{\"at\":\"2026-12-28T00:00:00Z\",\"id\":\"uu\",\"undo\":\"u\"},\"versionId\":\"manual:counts-v1\"}",
     "versionId": "manual:counts-v1"
    },
    {
     "at": "2026-12-28T00:00:00Z",
     "changes": [],
     "id": "empty",
     "resources": [],
     "signature": "{\"request\":{\"at\":\"2026-12-28T00:00:00Z\",\"id\":\"empty\",\"operations\":[{\"counts\":{},\"kind\":\"income\"}]},\"versionId\":\"manual:counts-v1\"}",
     "versionId": "manual:counts-v1"
    },
    {
     "at": "2026-12-28T00:00:00Z",
     "changes": [],
     "id": "same",
     "resources": [
      "bag:A"
     ],
     "signature": "{\"request\":{\"at\":\"2026-12-28T00:00:00Z\",\"id\":\"same\",\"operations\":[{\"counts\":{\"A\":42},\"kind\":\"set-bag\"}]},\"versionId\":\"manual:counts-v1\"}",
     "versionId": "manual:counts-v1"
    }
   ],
   "occupied": {},
   "reconciliationRequired": true,
   "revision": 5,
   "schemaVersion": 1,
   "sync": "pending"
  }
 };
 const raw=JSON.stringify(journal);
 assert.ok(isManualInventory(journal,{A:42,B:5}));
 for(const row of journal.state.history){
  const r=JSON.parse(row.signature).request;
  const p=previewManualInventory(journal,r);
  assert.equal(p.duplicate,true);assert.deepEqual(commitManualInventory(journal,p),journal);
  assert.throws(()=>previewManualInventory(journal,{...r,at:'2026-12-29T00:00:00Z'}),/reused/);
 }
 for(const undo of ['uu','empty','same'])assert.throws(()=>previewManualInventory(journal,{id:'new',at:request.at,undo}),/cannot be undone/);
 const edited=structuredClone(journal);delete edited.state.history[0].reversedBy;
 assert.equal(isManualInventory(edited,edited.state.bag),false);
 const changed=commitManualInventory(journal,previewManualInventory(journal,{id:'new',at:request.at,operations:[{kind:'income',counts:{B:1}}]}));
 assert.ok(isManualInventory(changed,{A:42,B:6}));
 assert.equal(JSON.stringify(journal),raw);
});

test('user-observed single-step craft records actual bag deltas atomically, not a gameplay recipe or income',async()=>{
 const {summarizeIncome}=await import('../src/income-statistics.ts');
 const original=createManualInventory({'4678:0:6':23,'4678:1':2,B:8});
 const observed={id:'observed-1',at:request.at,operations:[{kind:'observe-craft',sourceKey:'4678:0:6',outputKey:'4678:1',consumed:5,produced:1,fee:null,confirmed:true}]};
 const preview=previewManualInventory(original,observed);
 assert.deepEqual(original.state.bag,{'4678:0:6':23,'4678:1':2,B:8});
 assert.deepEqual(preview.changes,[{resource:'bag',key:'4678:0:6',before:23,after:18},{resource:'bag',key:'4678:1',before:2,after:3}]);
 const next=commitManualInventory(original,preview);
 assert.deepEqual(next.state.bag,{'4678:0:6':18,'4678:1':3,B:8});
 assert.equal(next.state.reconciliationRequired,true);assert.deepEqual(next.state.occupied,{});
 assert.equal(next.state.history[0].resources.length,2);assert.ok(isManualInventory(next,next.state.bag));
 assert.deepEqual(commitManualInventory(next,preview),next);
 assert.equal(summarizeIncome(next.state.history,'day').totalCards,0);
 const unrelated=commitManualInventory(next,previewManualInventory(next,{id:'unrelated',at:request.at,operations:[{kind:'income',counts:{B:1}}]}));
 const undone=commitManualInventory(unrelated,previewManualInventory(unrelated,{id:'undo',at:request.at,undo:'observed-1'}));
 assert.deepEqual(undone.state.bag,{'4678:0:6':23,'4678:1':2,B:9});assert.ok(isManualInventory(undone,undone.state.bag));
 const dependent=commitManualInventory(next,previewManualInventory(next,{id:'dependent',at:request.at,operations:[{kind:'income',counts:{'4678:1':1}}]}));
 assert.throws(()=>previewManualInventory(dependent,{id:'blocked-undo',at:request.at,undo:'observed-1'}),/Dependent/);
 for(const patch of [{consumed:24},{produced:6},{sourceKey:'4678:0:5'},{outputKey:'4679:1'},{outputKey:'4678:2'},{fee:-1},{confirmed:false},{produced:0}]){
  assert.throws(()=>previewManualInventory(original,{...observed,operations:[{...observed.operations[0],...patch}]}),/Count|Invalid user-observed/);
 }
 assert.throws(()=>previewManualInventory(original,{...observed,operations:[...observed.operations,{kind:'income',counts:{B:1}}]}),/separate/);
 assert.throws(()=>previewManualInventory(original,{...observed,operations:[{kind:'craft',recipeKey:'unverified',quantity:1}]}),/not verified/);
 const tampered=JSON.parse(JSON.stringify(next));const legacy='jerry:legacy-baseline-d744708';
 tampered.state.history[0].versionId=legacy;
 tampered.state.history[0].signature=tampered.state.history[0].signature.replace(MANUAL_CONTRACT,legacy);
 assert.equal(isManualInventory(tampered,tampered.state.bag),false);
});
