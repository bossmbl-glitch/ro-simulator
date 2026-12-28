import test from 'node:test';
import assert from 'node:assert/strict';
import {createDamageLedger,aggregateDamage} from '../src/damage-event-ledger.ts';
const evidence={reference:'synthetic fixture',sourceVersion:'fixture-1',confidence:'estimated',scope:'test-only; not game numbers'};
const event=(id,amount,extra={})=>({id,amount,versionId:'A',time:0,targetId:'main',skillId:'test-skill',effectId:null,role:'damage',formula:null,evidence,reason:'Synthetic contribution',...extra});
const fixture=()=>createDamageLedger('A',10,'main',[
 event('base',100),event('increment',20,{effectId:'effect',parentId:'base'}),
 event('side',50,{effectId:'effect',targetId:'other',parentId:'base'}),
 event('full',170,{role:'rollup',components:['base','increment','side']}),
]);
test('one ledger gives consistent skill/effect/target totals, without counting full amounts twice',()=>{
 const ledger=fixture();
 for(const grouping of ['skill','effect','target']){
  const report=aggregateDamage(ledger,grouping);
  assert.equal(report.damage,170);assert.equal(report.dps,17);
  assert.equal(report.rows.reduce((sum,row)=>sum+row.damage,0),170);
 }
 assert.equal(aggregateDamage(ledger,'skill','main').damage,120);
 assert.ok(aggregateDamage(ledger,'skill','main').damage<=aggregateDamage(ledger).damage);
 assert.equal(JSON.stringify(fixture()),JSON.stringify(ledger),'same input is reproducible');
 assert.throws(()=>{ledger.events[0].amount=999;},TypeError);
});
test('duplicates, mixed versions, bad units, causal cycles and inconsistent rollups fail explicitly',()=>{
 assert.throws(()=>createDamageLedger('A',10,'main',[event('same',100),event('same',20)]),/Duplicate/);
 assert.throws(()=>createDamageLedger('A',10,'main',[event('b',100,{versionId:'B'})]),/Mixed rules/);
 assert.throws(()=>createDamageLedger('A',10,'main',[event('a',100,{parentId:'b'}),event('b',20,{parentId:'a'})]),/causal parent/);
 assert.throws(()=>createDamageLedger('A',10,'main',[event('a',100),event('sum',200,{role:'rollup',components:['a']})]),/disagrees/);
 assert.throws(()=>createDamageLedger('A',10,'main',[event('a',100),event('sum',200,{role:'rollup',components:['a','a']})]),/Repeated/);
 assert.throws(()=>createDamageLedger('A',10,'main',[event('a',Infinity)]),/Invalid/);
 assert.throws(()=>createDamageLedger('A',10,'main',[event('a',100,{formula:{versionId:'A',unit:'GS',status:'known',value:100}})]),/GS or multipliers/);
 assert.throws(()=>createDamageLedger('A',10,'main',[event('a',100,{time:11})]),/outside battle/);
});
test('unknown damage and unsupported effects remain incomplete, distinct from not-triggered and support-only',()=>{
 const ledger=createDamageLedger('A',10,'main',[event('base',100),event('unknown',null,{effectId:'unverified'})],[
  {effectId:'unverified',status:'triggered',reason:'Trigger observed but damage rule missing'},
  {effectId:'not-modelled',status:'unsupported',reason:'No versioned formula'},
  {effectId:'missed',status:'not-triggered',reason:'Out of range'},
  {effectId:'healing',status:'support-only',reason:'Not a damage effect'},
 ]);
 const report=aggregateDamage(ledger);
 assert.equal(report.status,'unknown');assert.equal(report.damage,null);assert.equal(report.dps,null);
 assert.equal(report.knownDamage,100);assert.deepEqual(report.unknownEventIds,['unknown']);
 assert.deepEqual(report.incompleteEffectIds,['not-modelled']);
 const unsupported=createDamageLedger('A',10,'main',[event('base',100)],[{effectId:'x',status:'unsupported',reason:'Not modelled'}]);
 assert.equal(aggregateDamage(unsupported).damage,null,'absence of a model is not zero damage');
});
test('tiny effects and all rows remain present, without ranking cutoffs or display rounding',()=>{
 const ledger=createDamageLedger('A',10,'main',Array.from({length:120},(_,i)=>event('e'+i,i===119?1e-12:1,{effectId:'effect-'+i})));
 const report=aggregateDamage(ledger,'effect');
 assert.equal(report.rows.length,120);assert.equal(report.rows.at(-1).damage,1e-12);
 assert.equal(report.rows.at(-1).dps,1e-13);
});
test('default skill/effect composite rows and structured keys cannot collide with direct IDs',()=>{
 const ledger=createDamageLedger('A',10,'main',[
  event('a',10,{skillId:'skill:a',effectId:'x'}),event('b',20,{skillId:'skill:a',effectId:'y'}),
  event('c',30,{skillId:'skill:b',effectId:'x'}),event('d',40),event('e',50,{effectId:'direct'}),
 ]);
 const report=aggregateDamage(ledger);
 assert.equal(report.groupBy,'skill-effect');assert.equal(report.rows.length,5);
 assert.equal(report.rows.reduce((n,row)=>n+row.damage,0),150);
 const effects=aggregateDamage(ledger,'effect');
 assert.equal(effects.rows.find(r=>r.effectId===null).damage,40);
 assert.equal(effects.rows.find(r=>r.effectId==='direct').damage,50);
 assert.equal(new Set(report.rows.map(r=>r.key)).size,5);
});
test('tiny amounts cannot match zero; normal floating-point rounding remains tolerated',()=>{
 assert.throws(()=>createDamageLedger('A',1,'main',[
  event('a',0,{formula:{versionId:'A',unit:'damage',status:'known',value:1e-12}}),
 ]),/does not match/);
 assert.throws(()=>createDamageLedger('A',1,'main',[
  event('a',1e-12),event('sum',0,{role:'rollup',components:['a']}),
 ]),/disagrees/);
 assert.equal(aggregateDamage(createDamageLedger('A',1,'main',[
  event('a',.1),event('b',.2),event('sum',.3,{role:'rollup',components:['a','b']}),
 ])).damage,.1+.2);
});
