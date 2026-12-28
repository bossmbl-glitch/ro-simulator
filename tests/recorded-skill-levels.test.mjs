import assert from 'node:assert/strict';
import {test} from 'node:test';
import {isRecordedSkillLevels,recordSkillLevel} from '../src/recorded-skill-levels.ts';
test('hand-entered skill levels preserve job identity, zero and unknown, without mixing jobs',()=>{
 const start={};const mage=recordSkillLevel(start,'mage','firebolt','0');assert.deepEqual(start,{});
 assert.deepEqual(mage,{mage:{firebolt:0}});
 const warlock=recordSkillLevel(mage,'warlock','comet','12');assert.deepEqual(warlock,{mage:{firebolt:0},warlock:{comet:12}});
 assert.deepEqual(recordSkillLevel(warlock,'warlock','comet',''),mage);
 for(const invalid of ['-1','1.5','1e3','Infinity','9007199254740992'])assert.equal(recordSkillLevel(warlock,'warlock','comet',invalid),warlock);
 assert.equal(recordSkillLevel(warlock,'__proto__','comet','1'),warlock);
 assert.equal(recordSkillLevel(warlock,'warlock','constructor','1'),warlock);
});
test('legacy optional omission is handled by the draft validator; malformed records are not silently normalized',()=>{
 assert.equal(isRecordedSkillLevels({}),true);
 assert.equal(isRecordedSkillLevels({unknown_job:{old_skill:4}}),true);
 for(const invalid of [null,[],{mage:null},{mage:{firebolt:-1}},{mage:{firebolt:'4'}},{mage:{firebolt:1.2}},JSON.parse('{"mage":{"__proto__":4}}'),JSON.parse('{"constructor":{"skill":1}}')])assert.equal(isRecordedSkillLevels(invalid),false);
});
