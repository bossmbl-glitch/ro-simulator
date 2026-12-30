import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentMerchantMarkReference as mark} from '../src/jerry-current-merchant-mark-reference.ts';
import {estimateJerryCurrentHit} from '../src/jerry-current-hit.ts';

const input={mode:'expedition',target:'normal',markedActive:true,basis:'unmarked-archived-base'};
const panel={meleeAtk:500,rangedAtk:250,matk:300,damageBonus:10,critMult:2};
test('exact JERRY marked ordinary target gets one condition multiplier, existing formula once',()=>{
 for(const job of ['merchant','blacksmith','mechanic','alchemist','genetic']){
  const rank=catalog.jobs.find(j=>j.id===job).rank;
  const yes=mark(catalog,job,input),no=mark(catalog,job,{...input,markedActive:false});
  assert.equal(yes.rawBase,186);assert.equal(yes.multiplier,1.5);assert.equal(yes.adjustedBase,279);assert.equal(yes.descriptor.base,279);
  assert.equal(no.multiplier,1);assert.equal(no.descriptor.base,186);
  const marked=estimateJerryCurrentHit(yes.descriptor,job,'mammonite',rank,panel,0);
  const unmarked=estimateJerryCurrentHit(no.descriptor,job,'mammonite',rank,panel,0);
  assert.ok(Math.abs(marked.normal/unmarked.normal-1.5)<1e-12);
  assert.equal(marked.dps,null);
 }
});
test('boss has isolated condition only; unknown and already-adjusted inputs fail closed',()=>{
 const boss=mark(catalog,'merchant',{...input,target:'boss'});
 assert.equal(boss.multiplier,1.3);assert.equal(boss.adjustedBase,null);assert.equal(boss.descriptor,null);assert.equal(boss.dps,null);
 assert.equal(mark(catalog,'merchant',{...input,target:'boss',markedActive:false}).multiplier,1);
 for(const override of [{markedActive:undefined},{markedActive:null},{target:'elite'},{target:undefined},{mode:'raid'},{basis:'already-marked'},{basis:undefined}])assert.equal(mark(catalog,'merchant',{...input,...override}),null);
 assert.equal(mark(catalog,'hunter',input),null);
});
test('reject different version, malformed or changed archived conditions',()=>{
 for(const patch of [{version:'0.28.42'},{sha256:'wrong'}])assert.equal(mark({...catalog,source:{...catalog.source,...patch}},'merchant',input),null);
 const changed=structuredClone(catalog);changed.skills.find(s=>s.id==='zeny_rain').description='changed';assert.equal(mark(changed,'merchant',input),null);
 const changedOrigin=structuredClone(catalog);changedOrigin.skills.find(s=>s.id==='zeny_rain').descriptionSource='hans-registered';assert.equal(mark(changedOrigin,'merchant',input),null);
 const changedBase=structuredClone(catalog);changedBase.skills.find(s=>s.id==='mammonite').baseDamage=279;assert.equal(mark(changedBase,'merchant',input),null);
});
