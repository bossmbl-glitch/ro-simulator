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
