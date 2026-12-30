import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryMetallicCondition as metallic} from '../src/jerry-current-metallic-condition.ts';
import {estimateJerryCurrentHit} from '../src/jerry-current-hit.ts';
test('exact archived Metallic Sound applies explicit stun once to nominal reference',()=>{
 const no=metallic(catalog,'minstrel',false),yes=metallic(catalog,'minstrel',true);
 assert.equal(no.rawBase,170);assert.equal(no.descriptor.base,170);assert.equal(yes.descriptor.base,255);
 assert.equal(yes.multiplier,1.5);assert.equal(yes.dps,null);
 const panel={meleeAtk:500,rangedAtk:250,matk:300,damageBonus:10,critMult:2};
 const hit=r=>estimateJerryCurrentHit(r.descriptor,'minstrel','metallic_sound',3,panel,10);
 assert.ok(Math.abs(hit(yes).normal/hit(no).normal-1.5)<1e-12);
 assert.equal(hit(yes).dps,null);
});
test('reject unknown condition, unrelated careers and modified source',()=>{
 for(const value of [undefined,null,'yes',1])assert.equal(metallic(catalog,'minstrel',value),null);
 for(const job of ['archer','hunter','ranger','wanderer'])assert.equal(metallic(catalog,job,true),null);
 const changed=structuredClone(catalog);changed.skills.find(s=>s.id==='metallic_sound').description='changed';
 assert.equal(metallic(changed,'minstrel',true),null);
 assert.equal(metallic({...catalog,source:{...catalog.source,version:'0.28.42'}},'minstrel',true),null);
});
