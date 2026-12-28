import test from 'node:test';
import assert from 'node:assert/strict';
import {createManualInventory,previewManualInventory,commitManualInventory,isManualInventory,parseIncome} from '../src/manual-inventory.ts';
const request={id:'batch-1',at:'2026-12-28T00:00:00Z',operations:[{kind:'income',counts:{'4678:0:6':19}}]};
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
});
