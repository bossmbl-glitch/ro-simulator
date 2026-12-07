import test from 'node:test';
import assert from 'node:assert/strict';
import {optimizeCards} from '../src/card-loadout.ts';

const card = (key, type, gs, attributes = {}) =>
 ({key,card:{equipSlot:type},gs,metrics:new Map(Object.entries(attributes))});
const slot = (type, current = null, locked = false) => ({id:type,type,current,locked});

const pickup = card('pickup','shoes',200,{pickupRadius:280});
const double = card('double','accessory',200,{doubleChance:80});
const exact = card('exact','weapon',436);
const high = card('high','weapon',800);
const input = {
 slots:[slot('shoes'),slot('accessory'),...Array.from({length:21},() => slot('weapon'))],
 candidates:[pickup,double,high,exact],
 inventory:null,minimums:[],mode:'target',priority:'',
 target:8500,base:7664,
};

test('target GS proves the smallest change count and selects the closest score', () => {
 for (const minimums of [
  [],
  [{key:'pickupRadius',value:280}],
  [{key:'pickupRadius',value:280},{key:'doubleChance',value:80}],
 ]) {
  const fit = optimizeCards({...input,minimums,target:minimums.length ? 8500 : 8100});
  const changes = minimums.length + 1;
  assert.equal(fit.complete,true);
  assert.equal(fit.excludedChanges,changes);
  assert.equal(fit.best?.changes,changes);
  assert.equal(fit.best?.gs,minimums.length === 1 ? 1000 : minimums.length === 2 ? 836 : 436);
 }
});

test('eligible candidates, locked sockets and inventory stay respected', () => {
 const constrained = {...input,
  slots:[slot('shoes',pickup,true),slot('accessory'),slot('weapon'),slot('weapon')],
  minimums:[{key:'pickupRadius',value:280},{key:'doubleChance',value:80}],
  candidates:[double,exact],inventory:{pickup:1,double:1,exact:1},
 };
 const fit = optimizeCards(constrained);
 assert.equal(fit.best?.cards[0],pickup);
 assert.equal(fit.best?.changes,2);
 assert.equal(optimizeCards({...constrained,target:8501}).best,undefined);
 assert.equal(fit.complete,true);
 const max = optimizeCards({...input,mode:'max'});
 assert.ok(max.best.gs > 836);
});

test('an unfinished target search returns no unrelated maximum-GS loadout', t => {
 let checks = 0;
 t.mock.method(performance,'now',() => checks++ === 0 ? 0 : 2000);
 const options = Array.from({length:100},(_,i) => card('weapon'+i,'weapon',i+1,
  i%2 ? {pickupRadius:i+1} : {doubleChance:i+1}));
 const fit = optimizeCards({...input,slots:Array.from({length:20},() => slot('weapon')),
  candidates:options,target:7665,minimums:[{key:'pickupRadius',value:1500},{key:'doubleChance',value:1500}],
 });
 assert.equal(fit.complete,false);
 assert.equal(fit.best,undefined);
 assert.ok(fit.excludedChanges > 0);
});

test('unopened sockets are counted only when used and existing sockets win equivalent ties', () => {
 const fit = optimizeCards({...input,base:0,target:436,candidates:[exact],
  slots:[slot('weapon'),{...slot('weapon'),unopened:true}]});
 assert.equal(fit.best?.opened,0);
 const withOpening = optimizeCards({...input,base:0,target:872,candidates:[exact],
  slots:[slot('weapon'),{...slot('weapon'),unopened:true},{...slot('weapon'),unopened:true}]});
 assert.equal(withOpening.best?.changes,2);
 assert.equal(withOpening.best?.opened,1);
 assert.equal(withOpening.best?.gs,872);
});
