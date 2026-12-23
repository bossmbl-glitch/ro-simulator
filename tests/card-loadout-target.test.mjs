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

test('a specified card outside the automatic candidate list stays in its designated socket only', () => {
 const constrained = {...input,base:0,target:1200,candidates:[exact],
  slots:[{...slot('weapon',exact),id:'first',required:high},{...slot('weapon'),id:'second'}],
 };
 assert.equal(optimizeCards(constrained).best,undefined);
 const designated = {...constrained,requiredOnly:['first']};
 assert.deepEqual(optimizeCards(designated).best?.cards,[high,exact]);
 assert.equal(optimizeCards({...designated,target:1600}).best,undefined);
 assert.equal(optimizeCards({...designated,inventory:{exact:2}}).best,undefined);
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
 assert.equal(withOpening.phase,'openings');
 assert.equal(withOpening.best?.changes,2);
 assert.equal(withOpening.best?.opened,1);
 assert.equal(withOpening.best?.gs,872);
});

test('two more sockets on a two-handed weapon use the same equipment GS rounding',()=>{
 const weapon=card('small','weapon',3);
 const gsRule={kind:'twoHand',legacy:20,gear:20};
 const slots=Array.from({length:8},(_,i)=>({...slot('weapon',i<6?weapon:null,i<6),
  id:'main:'+i,partKey:'main',gsRule,unopened:i>=6}));
 const request={...input,base:0,target:42,candidates:[weapon],slots,maxOpenings:2};
 assert.equal(optimizeCards(request).best?.gs,42);
 assert.equal(optimizeCards(request).best?.opened,2);
 assert.equal(optimizeCards({...request,maxOpenings:1}).best,undefined);
});

test('a timeout on existing sockets does not trigger an opening plan', t => {
 let checks = 0;
 t.mock.method(performance,'now',() => checks++ === 0 ? 0 : 2000);
 const options = Array.from({length:100},(_,i) => card('weapon'+i,'weapon',i+1,
  i%2 ? {pickupRadius:i+1} : {doubleChance:i+1}));
 const opening = card('opening','unopened',1,{pickupRadius:1500,doubleChance:1500});
 const stages = new Set();
 const fit = optimizeCards({...input,slots:[...Array.from({length:20},() => slot('weapon')),
  {...slot('unopened'),unopened:true}],
  candidates:[...options,opening],target:7665,minimums:[{key:'pickupRadius',value:1500},{key:'doubleChance',value:1500}],
 },{onRound:(_,phase) => stages.add(phase)});
 assert.equal(fit.complete,false);
 assert.equal(fit.best,undefined);
 assert.equal(fit.phase,'existing');
 assert.deepEqual([...stages],['existing']);
});

test('an existing plan wins even if opening a socket could reduce changes', () => {
 const joint = card('joint','unopened',470,{pickupRadius:280,doubleChance:80});
 const fit = optimizeCards({...input,base:0,target:470,
  candidates:[card('pickup','shoes',17,{pickupRadius:280}),card('double','accessory',17,{doubleChance:80}),exact,joint],
  slots:[slot('shoes'),slot('accessory'),slot('weapon'),{...slot('unopened'),unopened:true}],
  minimums:[{key:'pickupRadius',value:280},{key:'doubleChance',value:80}],
 });
 assert.equal(fit.phase,'existing');
 assert.equal(fit.best?.changes,3);
 assert.equal(fit.best?.opened,0);
 assert.equal(fit.best?.gs,470);
 assert.equal(fit.best?.cards[3],null);
});

test('specified replacements count as changes and remaining slots top up GS', () => {
 const old = card('old','shoes',100);
 const guaranteed = {...slot('shoes',old),required:pickup};
 const fit = optimizeCards({...input,base:0,target:836,
  slots:[guaranteed,{...slot('accessory'),required:double},slot('weapon')],
  minimums:[{key:'pickupRadius',value:280},{key:'doubleChance',value:80}],
 });
 assert.equal(fit.complete,true);
 assert.equal(fit.best?.gs,836);
 assert.equal(fit.best?.changes,3);
 assert.deepEqual(fit.best?.cards,[pickup,double,exact]);
 const rejected = optimizeCards({...input,slots:[{...guaranteed,locked:true}]});
 assert.equal(rejected.best,undefined);
 assert.equal(rejected.complete,true);
});

test('target GS preserves other sockets on an item whose existing cards already meet an attribute floor', () => {
 const sage = card('sage','accessory',140,{doubleChance:42});
 const accessoryScore = card('accessory-score','accessory',650);
 const slots = [
  {...slot('accessory',sage),id:'left:0',partKey:'left'},
  {...slot('accessory'),id:'left:1',partKey:'left'},
  {...slot('accessory',sage),id:'right:0',partKey:'right'},
  {...slot('accessory'),id:'right:1',partKey:'right'},
  {...slot('weapon'),id:'main:0',partKey:'main'},
 ];
 const fit = optimizeCards({...input,base:0,target:700,candidates:[accessoryScore,exact],slots,
  minimums:[{key:'doubleChance',value:70}],
 });
 assert.equal(fit.preserved,true);
 assert.deepEqual(fit.best?.cards,[sage,null,sage,null,exact]);
 const fallback = optimizeCards({...input,base:0,target:850,candidates:[accessoryScore,exact],slots,
  minimums:[{key:'doubleChance',value:70}],
 });
 assert.equal(fallback.preserved,false);
 assert.ok(fallback.best?.gs >= 850);
});

test('lower enhancements supply missing attributes before other slots top up GS', () => {
 const sage1 = {...card('sage+1','accessory',140,{doubleChance:42}),plus:1};
 const sage2 = {...card('sage+2','accessory',450,{doubleChance:63}),plus:2};
 const weapon2 = {...card('weapon+2','weapon',620),plus:2};
 const fit = optimizeCards({...input,base:0,target:900,candidates:[sage1,sage2,weapon2],
  slots:[slot('accessory'),slot('accessory'),slot('weapon')],
  minimums:[{key:'doubleChance',value:70}],
 });
 assert.equal(fit.modest,true);
 assert.deepEqual(fit.best?.cards,[sage1,sage1,weapon2]);
 assert.equal(fit.best?.gs,900);
 const fallback = optimizeCards({...input,base:0,target:1520,candidates:[sage1,sage2,weapon2],
  slots:[slot('accessory'),slot('accessory'),slot('weapon')],
  minimums:[{key:'doubleChance',value:70}],
 });
 assert.equal(fallback.modest,false);
 assert.deepEqual(fallback.best?.cards,[sage2,sage2,weapon2]);
});
