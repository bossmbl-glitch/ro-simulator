import assert from 'node:assert/strict';
import {test} from 'node:test';
import snapshot from '../src/data/hans-v0370-advanced-signatures.json' with {type:'json'};
import catalog from '../public/data/skills.json' with {type:'json'};
import {advancedSignatureReference} from '../src/advanced-signature-reference.ts';
import {skillAncestors} from '../src/skills.ts';
import {currentJobId} from '../src/retired-jobs.ts';
test('every exact job + skill signature resolves independently by mode, with no silent default',()=>{
 let count=0,options=0;
 for(const job of snapshot.jobs){
  const id=currentJobId(job.id), ancestors=skillAncestors(id,catalog.jobs);
  assert.ok(ancestors.size);
  for(const option of job.options){
   options++;
   for(const skill of option.skills){
    count++;
    assert.ok(catalog.jobs.some(j=>ancestors.has(j.id)&&j.skills.includes(skill.id)));
    for(const mode of ['raid','expedition']){
     const found=advancedSignatureReference(id,skill.id,mode);
     assert.equal(found.coefficient,skill[mode]);
     assert.equal(found.optionId,option.id);
     assert.equal(found.sourceVersion,'V0.37.0');
    }
   }
  }
 }
 assert.equal(count,204);assert.equal(options,200);assert.equal(snapshot.jobs.length,16);
 assert.equal(advancedSignatureReference('hunter','rolling_cutter','raid'),null);
 assert.equal(advancedSignatureReference('guillotine_cross','rolling_cutter','invalid'),null);
});
test('same skill on distinct jobs and alias mapping preserve different skill options',()=>{
 const sorcerer=advancedSignatureReference('sorcerer','firebolt','expedition');
 const warlock=advancedSignatureReference('warlock','firebolt','expedition');
 assert.equal(sorcerer.optionId,'bolts');assert.equal(warlock.optionId,'bolts');
 assert.equal(sorcerer.coefficient,1.5);assert.equal(warlock.coefficient,1.15);
 assert.equal(advancedSignatureReference('sorcerer','coldbolt','raid').optionId,'bolts');
 assert.equal(advancedSignatureReference('kagerou','huuma','raid').coefficient,advancedSignatureReference('kagerou_rank3','huuma','raid').coefficient);
 assert.equal(advancedSignatureReference('guillotine_cross','rolling_cutter','raid').isDefaultEntry,false);
});
