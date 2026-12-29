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

const move=(id,changes={})=>({id,at,operations:[{kind:'observe-socket',ownerId:'甲',socketId:'披肩3:1',before:null,after:a,bagBefore:23,bagAfter:22,confirmed:true,...changes}]});
const insert=move('insert'),remove=move('remove',{before:a,after:null,bagBefore:22,bagAfter:23});
test('physical history replays without a live catalog, identical receipts survive subsequent edits',()=>{
 const check=apply(j,req),equipped=apply(check,insert),removed=apply(equipped,remove);
 assert.ok(isManualInventory(removed,removed.state.bag));
 assert.deepEqual(apply(equipped,req),equipped);
 assert.deepEqual(apply(removed,insert),removed);
 assert.throws(()=>apply(removed,move('insert',{ownerId:'乙'})),/reused/);
 assert.throws(()=>previewManualInventory(check,insert,new Set([b])));
 assert.throws(()=>previewManualInventory(check,insert));
 assert.throws(()=>previewManualInventory(j,req));
 const corrupt=structuredClone(removed);corrupt.state.history[1].changes[0].after++;
 assert.equal(isManualInventory(corrupt,corrupt.state.bag),false);
});
test('confirmed single socket movements conserve exact copies and protect dependent undo',()=>{
 const check=apply(j,req),equipped=apply(check,insert),removed=apply(equipped,remove);
 assert.equal(equipped.state.bag[a],22);
 assert.deepEqual(equipped.state.occupied['披肩3:1'],{ownerId:'甲',cardKey:a});
 assert.deepEqual(removed.state.occupied,check.state.occupied);
 assert.deepEqual(removed.state.bag,check.state.bag);
 for(const x of [equipped,removed])assert.deepEqual(actualCardTotals(x.state),{[a]:25});
 assert.throws(()=>apply(equipped,undo),/Dependent/);
 assert.throws(()=>apply(removed,{at,id:'back',undo:'insert'}),/Dependent/);
 const back=apply(removed,{at,id:'back',undo:'remove'});
 assert.deepEqual(back.state.bag,equipped.state.bag);
 assert.deepEqual(back.state.occupied,equipped.state.occupied);
 assert.ok(isManualInventory(back,back.state.bag));
 assert.throws(()=>apply(removed,move('transfer',{ownerId:'乙'})));
});
test('reject unknown, mixed, duplicate, wrong owner, replacements, nonconserving and missing observations',()=>{
 const check=apply(j,req),equipped=apply(check,insert);
 assert.throws(()=>apply(j,insert));
 for(const change of [{confirmed:false},{socketId:'披肩1:1'},{after:'999999:0:6'},{bagBefore:22},{bagAfter:23},{bagAfter:21},{bagAfter:-1},{after:b,bagBefore:0,bagAfter:-1}])
  assert.throws(()=>apply(check,move('bad',change)));
 for(const change of [{},{before:a,after:a},{before:a,after:b},{before:a,after:null,ownerId:'乙',bagBefore:22,bagAfter:23},{before:a,after:null,bagBefore:22,bagAfter:24}])
  assert.throws(()=>apply(equipped,move('bad',change)));
 assert.throws(()=>apply(check,{...insert,operations:[...insert.operations,...insert.operations]}));
 assert.throws(()=>commitManualInventory(equipped,prepare(check,move('other')),known));
});
