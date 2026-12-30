import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryDetectingReference as detecting} from '../src/jerry-current-detecting.ts';
test('archived Hunter and Ranger target mark is support, not an independently emitted hit',()=>{
 for(const job of ['hunter','ranger']){
  const ref=detecting(catalog,job);
  assert.deepEqual(ref,{kind:'target-mark',targets:3,duration:6,cooldown:15,multiplier:1.2,sourceVersion:'0.28.31',directDamage:null,dps:null});
 }
 for(const job of ['archer','minstrel','wanderer','merchant','guillotine_cross'])assert.equal(detecting(catalog,job),null);
});
test('reject changed version, claimed raw damage, modified condition or duplicated registry',()=>{
 for(const patch of [{version:'0.28.42'},{sha256:'wrong'}])assert.equal(detecting({...catalog,source:{...catalog.source,...patch}},'hunter'),null);
 for(const patch of [{baseDamage:10},{description:'changed'},{descriptionSource:'wiki-review'},{cooldown:10},{type:'attack'}]){
  const changed=structuredClone(catalog);Object.assign(changed.skills.find(s=>s.id==='detecting'),patch);
  assert.equal(detecting(changed,'hunter'),null);
 }
 const duplicate=structuredClone(catalog);duplicate.jobs.find(j=>j.id==='hunter').skills.push('detecting');
 assert.equal(detecting(duplicate,'ranger'),null);
});
