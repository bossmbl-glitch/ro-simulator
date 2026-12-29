import test from 'node:test';
import assert from 'node:assert/strict';
import {actualCardTotals} from '../src/inventory-ledger.ts';
import {physicalObservation} from '../src/physical-inventory.ts';
import {createManualInventory,previewManualInventory,commitManualInventory,isManualInventory} from '../src/manual-inventory.ts';
const a='4678:0:6',b='4678:0:5',known=new Set([a,b]),at='2026-12-29T00:00:00Z';
import {parseSwap} from '../src/observed-swap.ts';
const prepare=(j,r)=>previewManualInventory(j,r,known);
const apply=(j,r)=>commitManualInventory(j,prepare(j,r),known);
const request=op=>({id:'swap',at,operations:[op]});
function fixture(n=5){
 const j=createManualInventory({[a]:23,[b]:n});
 const rows=['甲,x,'+a,'甲,y,'+b,'乙,z,'+a].join('\n');
 return apply(j,{id:'start',at,operations:[physicalObservation(rows,j.state,known,true)]});
}
const start=fixture(),slots=['x,'+a+','+b,'y,'+b+','+a].join('\n');
const counts=a+',23,23\n'+b+',5,5';
const pair=parseSwap('甲',slots,counts),single=parseSwap('甲',slots.split('\n')[0],a+',23,24\n'+b+',5,4');
const undo={id:'reverse',at,undo:'swap'};
test('two occupied sockets or direct replacement commit and reverse as one observation',()=>{
 for(const op of [pair,single]){
  const p=prepare(start,request(op));
  assert.equal(start.state.occupied.x.cardKey,a);
  const j=commitManualInventory(start,p,known);
  assert.equal(j.state.revision,2);
  assert.deepEqual(j.state.occupied.z,start.state.occupied.z);
  assert.equal(j.state.occupied.x.cardKey,b);
  assert.equal(j.state.occupied.y.cardKey,op===pair?a:b);
  assert.deepEqual(j.state.bag,op===pair?start.state.bag:{[a]:24,[b]:4});
  assert.deepEqual(actualCardTotals(j.state),{[a]:25,[b]:6});
  assert.ok(isManualInventory(JSON.parse(JSON.stringify(j)),j.state.bag));
  const restored=apply(j,undo);
  assert.deepEqual(restored.state.occupied,start.state.occupied);
  assert.deepEqual(restored.state.bag,start.state.bag);
 }
});
test('all versions including zero deltas participate in replay and undo dependencies',()=>{
 const swapped=apply(start,request(pair));
 const later=apply(swapped,{id:'later',at,operations:[{kind:'income',counts:{[a]:1}}]});
 assert.throws(()=>apply(later,undo),/Dependent/);
 assert.deepEqual(apply(later,request(pair)),later);
 assert.throws(()=>apply(later,request(single)));
 assert.throws(()=>previewManualInventory(start,request(pair),new Set([a])));
 assert.deepEqual(commitManualInventory(later,prepare(start,request(pair)),known),later);
 assert.throws(()=>commitManualInventory(later,prepare(start,{...request(pair),id:'new'}),known));
});
test('invalid last row, owner, missing evidence and insufficient bag reject the entire batch',()=>{
 const original=JSON.stringify(start);
 const [x,y]=pair.sockets,[ca,cb]=pair.counts;
 for(const patch of [{confirmed:false},{ownerId:'乙'},{sockets:[]},{sockets:[x,x]},{sockets:[x,{...y,socketId:'z',before:a,after:b}]},
  {sockets:[x,{...y,before:a}]},{sockets:[x,{...y,after:b}]},{counts:[ca]},{counts:[ca,cb,cb]},
  {counts:[ca,{...cb,after:6}]},{counts:[ca,{...cb,before:4,after:4}]}]){
  assert.throws(()=>apply(start,request({...pair,...patch})));
 }
 const empty=fixture(0),emptyBefore=JSON.stringify(empty);
 assert.throws(()=>apply(empty,request({...single,counts:[single.counts[0],{cardKey:b,before:0,after:-1}]})));
 assert.equal(JSON.stringify(empty),emptyBefore,'the exact insufficient-material journal remains unchanged');
 assert.throws(()=>apply(start,{id:'both',at,operations:[pair,single]}));
 assert.throws(()=>parseSwap('甲',slots,a+',23,'));
 assert.equal(JSON.stringify(start),original);
});
