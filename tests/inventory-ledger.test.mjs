import test from 'node:test';
import assert from 'node:assert/strict';
import {createVersionRegistry,canonicalJson} from '../src/version-core.ts';
import {createInventoryLedger,actualCardTotals,previewInventory,commitInventory,migrateLegacyInventory,rollbackLegacyInventory} from '../src/inventory-ledger.ts';
const evidence={reference:'synthetic-fixture',sourceVersion:'fixture-1',confidence:'verified',scope:'test-only; no game rule assertion'};
const known=value=>({status:'known',value,evidence});
const entries={
 'inventory:transfer':known({kind:'transfer',equip:'bag-to-socket',unequip:'return-to-bag',sharing:'shared'}),
 'recipe:test':known({kind:'recipe',inputs:{A:3},outputs:{C:1},fee:null,currency:'test-points'}),
};
const db=createVersionRegistry([
 {id:'A',channel:'jerry-current',evidence,entries},
 {id:'B',channel:'hans-preview',evidence,entries:{'inventory:transfer':{status:'unknown',reason:'Not verified',evidence}}},
],'A');
const req=(id,operations,extra={})=>({id,at:'2026-12-28T00:00:00Z',operations,...extra});
const apply=(state,r,version='A')=>commitInventory(state,previewInventory(state,r,db,version),db);
test('verified preview/history rules may be compared but never commit actual transactions',()=>{
 const versions=createVersionRegistry([
  {id:'A',channel:'jerry-current',evidence,entries},
  {id:'B',channel:'hans-preview',evidence,entries},
  {id:'past',channel:'history',evidence,entries},
 ],'A');
 const state=createInventoryLedger({A:42});
 for(const version of ['B','past'])for(const operations of [
  [{kind:'income',counts:{A:1}}],
  [{kind:'set-bag',counts:{A:100}}],
  [{kind:'craft',recipeKey:'recipe:test',quantity:1}],
  [{kind:'equip',socketId:'s',ownerId:'c',cardKey:'A'}],
 ]){
  const preview=previewInventory(state,req('test',operations,{acceptUnknownFees:true}),versions,version);
  assert.throws(()=>commitInventory(state,preview,versions),/current Jerry version/);
 }
 assert.equal(state.bag.A,42);assert.equal(state.revision,0);
});
test('23+19=42, exact retry is idempotent; conflicting ID fails',()=>{
 const initial=createInventoryLedger({A:23}),income=req('income',[{kind:'income',counts:{A:19}}]);
 const preview=previewInventory(initial,income,db,'A');
 assert.equal(initial.bag.A,23,'preview/cancel cannot write');
 const next=commitInventory(initial,preview,db);
 assert.equal(next.bag.A,42);assert.equal(next.sync,'pending');
 assert.equal(apply(next,income),next);
 assert.throws(()=>apply(next,req('income',[{kind:'income',counts:{A:20}}])),/ID reused/);
});
test('physical equip/unequip conserve totals; no copies from missing cards or simulated plans',()=>{
 let s=createInventoryLedger({A:42});
 s=apply(s,req('equip',[{kind:'equip',socketId:'physical-socket-1',ownerId:'character-1',cardKey:'A'}]));
 assert.equal(s.bag.A,41);assert.equal(actualCardTotals(s).A,42);
 const before=canonicalJson(s);
 assert.throws(()=>apply(s,req('missing',[{kind:'equip',socketId:'socket-2',ownerId:'character-2',cardKey:'B'}])),/safe integer/);
 assert.throws(()=>apply(s,req('duplicate-owner',[{kind:'equip',socketId:'physical-socket-1',ownerId:'character-2',cardKey:'A'}])),/another physical owner/);
 assert.equal(canonicalJson(s),before);
 s=apply(s,req('unequip',[{kind:'unequip',socketId:'physical-socket-1',ownerId:'character-1'}]));
 assert.equal(s.bag.A,42);assert.equal(Object.keys(s.occupied).length,0);
 assert.throws(()=>apply(s,req('preview-equip',[{kind:'equip',socketId:'s',ownerId:'c',cardKey:'A'}]),'B'),/Verified same-version/);
});
test('craft uses only real inputs, preserves unknown fees, and atomic batch rejects all partial writes',()=>{
 const s=createInventoryLedger({A:42});
 const request=req('craft',[{kind:'craft',recipeKey:'recipe:test',quantity:1}],{acceptUnknownFees:true});
 const p=previewInventory(s,request,db,'A');assert.equal(p.fees[0].amount,null);
 const next=commitInventory(s,p,db);assert.equal(next.bag.A,39);assert.equal(next.bag.C,1);
 assert.throws(()=>apply(s,req('fee',[{kind:'craft',recipeKey:'recipe:test',quantity:1}])),/unknown fees/);
 assert.throws(()=>apply(s,req('overdraw',[{kind:'income',counts:{C:5}},{kind:'craft',recipeKey:'recipe:test',quantity:15}],{acceptUnknownFees:true})),/safe integer/);
 assert.deepEqual(s.bag,{A:42});assert.equal(s.history.length,0);
 assert.throws(()=>apply(s,req('fraction',[{kind:'income',counts:{A:.5}}])),/safe integer/);
 assert.throws(()=>apply(createInventoryLedger({A:Number.MAX_SAFE_INTEGER}),req('overflow',[{kind:'income',counts:{A:1}}])),/safe integer/);
});
test('stale previews fail and client-supplied after cannot mint cards',()=>{
 const s=createInventoryLedger({A:1}),p=previewInventory(s,req('a',[{kind:'income',counts:{A:1}}]),db,'A');
 const next=apply(s,req('b',[{kind:'income',counts:{B:1}}]));
 assert.throws(()=>commitInventory(next,p,db),/Stale/);
 const forged={...p,after:{...p.after,bag:{A:99999}}};
 assert.equal(commitInventory(s,forged,db).bag.A,2);
 const altered={...p,changes:[{resource:'bag',key:'A',before:1,after:99999}]};
 assert.throws(()=>commitInventory(s,altered,db),/no longer match/);
});
test('undo permits unrelated later changes, blocks dependent ones, and is itself idempotent',()=>{
 let s=createInventoryLedger({A:23});
 s=apply(s,req('a',[{kind:'income',counts:{A:19}}]));
 s=apply(s,req('b',[{kind:'income',counts:{B:1}}]));
 const undo={id:'undo-a',at:'2026-12-28T00:00:00Z',undo:'a'};
 s=apply(s,undo);assert.equal(s.bag.A,23);assert.equal(s.bag.B,1);assert.equal(apply(s,undo),s);
 assert.throws(()=>apply(s,{...undo,id:'again'}),/cannot be undone/);
 let dependent=apply(createInventoryLedger({A:23}),req('a',[{kind:'income',counts:{A:19}}]));
 dependent=apply(dependent,req('equip',[{kind:'equip',socketId:'s',ownerId:'c',cardKey:'A'}]));
 assert.throws(()=>apply(dependent,undo),/Dependent later/);
});
test('zero-net later operations still block unsafe undo of resources they consumed',()=>{
 let s=apply(createInventoryLedger({A:23}),req('income',[{kind:'income',counts:{A:19}}]));
 s=apply(s,req('same-count',[{kind:'set-bag',counts:{A:42}}]));
 assert.equal(s.history.at(-1).changes.length,0);
 assert.throws(()=>apply(s,{id:'unsafe',at:'2026-12-28T00:00:00Z',undo:'income'}),/Dependent later/);
});
test('legacy v1 migration preserves all four saves, weapon plans, prices and recipes, without inferred occupancy',()=>{
 const legacy={format:'ro-card-loadout-v1',data:{owned:{'4678:0:6':23},
  draft:{selected:{main:'4678:0:6'},weaponPlans:{active:0,stored:[{selected:{main:'4678:0:6'}},null,null,null]}},
  saves:[{name:'synthetic',draft:{selected:{main:'4678:0:6'}}},null,null,null],cardPrices:{'4678:0:6':1.5},raidRecipes:{C:{source:'A',count:3,fee:null}}}};
 const before=canonicalJson(legacy),m=migrateLegacyInventory(legacy);
 assert.equal(canonicalJson(rollbackLegacyInventory(m)),before);
 assert.deepEqual(m.ledger.occupied,{});assert.equal(m.ledger.reconciliationRequired,true);
 assert.throws(()=>apply(m.ledger,req('craft',[{kind:'craft',recipeKey:'recipe:test',quantity:1}],{acceptUnknownFees:true})),/explicit reconciliation/);
 const reconciled=apply(m.ledger,req('reconcile',[{kind:'reconcile',bag:m.ledger.bag,occupied:{'physical-socket':{ownerId:'confirmed-owner',cardKey:'4678:0:6'}}}]));
 assert.equal(actualCardTotals(reconciled)['4678:0:6'],24,'only explicitly confirmed occupancy counts');
 assert.throws(()=>rollbackLegacyInventory({...m,ledger:reconciled}),/discard/);
 assert.equal(canonicalJson(rollbackLegacyInventory({...m,ledger:reconciled},true)),before);
 assert.equal(canonicalJson(legacy),before);
});
test('absolute bag import remains absolute and unverified sharing rules cannot assign multiple owners',()=>{
 const s=createInventoryLedger({A:23});
 const replaced=apply(s,req('absolute',[{kind:'set-bag',counts:{A:19}}]));assert.equal(replaced.bag.A,19);
 const privateDb=createVersionRegistry([{id:'A',channel:'jerry-current',evidence,entries:{'inventory:transfer':known({kind:'transfer',equip:'bag-to-socket',unequip:'return-to-bag',sharing:'unknown'})}}],'A');
 const first=commitInventory(s,previewInventory(s,req('first',[{kind:'equip',socketId:'s1',ownerId:'c1',cardKey:'A'}]),privateDb,'A'),privateDb);
 assert.throws(()=>previewInventory(first,req('second',[{kind:'equip',socketId:'s2',ownerId:'c2',cardKey:'A'}]),privateDb,'A'),/sharing unverified/);
});
