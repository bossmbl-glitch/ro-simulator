import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentExplicitHunterConditions as get} from '../src/jerry-current-explicit-hunter-conditions.ts';
test('existing JERRY beast strafing applies exact conditional factor only to explicit boss/elite target',()=>{
 for(const job of ['hunter','ranger']){
  assert.equal(get(catalog,job,'beast_strafing',{target:'normal'}).multiplier,1);
  for(const target of ['boss','elite']){
   const r=get(catalog,job,'beast_strafing',{target});
   assert.equal(r.multiplier,1.5);assert.equal(r.base,75);assert.equal(r.declaredArrowCount,2);
  }
  assert.equal(get(catalog,job,'beast_strafing',{}).multiplier,null);
 }
 assert.equal(get(catalog,'archer','beast_strafing',{target:'boss'}),null);
});
test('aimed bolt needs explicit pre-hit stun, never infer from pierce count or job',()=>{
 assert.equal(get(catalog,'ranger','aimed_bolt',{stunned:false}).multiplier,1);
 assert.equal(get(catalog,'ranger','aimed_bolt',{stunned:true}).multiplier,2);
 assert.equal(get(catalog,'ranger','aimed_bolt',{target:'boss'}).multiplier,null);
 assert.equal(get(catalog,'hunter','aimed_bolt',{stunned:true}),null);
});
test('three falcon dives are a documented count only; no missing basis or total inferred',()=>{
 const r=get(catalog,'hunter','blitz_beat',{target:'normal'});
 assert.equal(r.declaredDiveCount,3);assert.equal(r.base,null);assert.equal(r.multiplier,null);
 assert.equal(get(catalog,'ranger','claymore_trap',{}),null);
 assert.equal(get(catalog,'hunter','double_strafe',{}),null);
 assert.equal(get({...catalog,source:{...catalog.source,version:'0.37.0'}},'hunter','beast_strafing',{target:'boss'}),null);
 const changed={...catalog,skills:catalog.skills.map(s=>s.id==='blitz_beat'?{...s,baseDamage:33}:s)};
 assert.equal(get(changed,'hunter','blitz_beat',{}),null);
});
