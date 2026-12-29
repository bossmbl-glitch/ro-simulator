import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {jobSkillReference,referenceSkillFields,unmatchedSkillIds} from '../src/job-skill-reference.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/skills.json',import.meta.url),'utf8'));

test('current job skill references include only registered ancestors, never future or sibling jobs',()=>{
 for(const job of catalog.jobs){
  const groups=jobSkillReference(catalog,job.id);
  assert.equal(groups.at(-1).job.id,job.id);
  assert.ok(groups.flatMap(g=>g.entries).every(e=>e.skill?.id===e.id));
  for(let i=1;i<groups.length;i++)assert.equal(groups[i].job.base,groups[i-1].job.id);
 }
 assert.deepEqual(jobSkillReference(catalog,'mage').map(g=>g.job.id),['mage']);
 assert.deepEqual(jobSkillReference(catalog,'wizard').map(g=>g.job.id),['mage','wizard']);
 assert.deepEqual(jobSkillReference(catalog,'warlock').map(g=>g.job.id),['mage','wizard','warlock']);
 assert.deepEqual(jobSkillReference(catalog,'sorcerer').map(g=>g.job.id),['mage','sage','sorcerer']);
 assert.deepEqual(jobSkillReference(catalog,'kagerou').map(g=>g.job.id),['ninja','kagerou_rank3']);
 assert.deepEqual(jobSkillReference(catalog,'super_novice').map(g=>g.job.id),['super_novice']);
 assert.equal(jobSkillReference(catalog,'not_registered'),null);
 assert.equal(jobSkillReference({...catalog,server:'coffee'},'mage'),null);
});

test('incomplete registry preserves unknown skill ID and refuses broken career ancestry',()=>{
 const copy=structuredClone(catalog);
 const mage=copy.jobs.find(job=>job.id==='mage');
 mage.skills.push('unknown_skill');
 assert.equal(jobSkillReference(copy,'mage')[0].entries.at(-1).skill,null);
 mage.base='mage';
 assert.equal(jobSkillReference(copy,'mage'),null);
 mage.base='missing';
 assert.equal(jobSkillReference(copy,'mage'),null);
});


test('reference fields preserve explicit zero and do not use absent, mismatched or invalid values',()=>{
 const fixture={id:'fixture',baseDamage:0,cooldown:0,upgradeDescription:'test only'};
 assert.deepEqual(referenceSkillFields('fixture',fixture,'v1'),{version:'v1',baseDamage:0,cooldown:0,upgradeDescription:'test only'});
 const absent={version:null,baseDamage:null,cooldown:null,upgradeDescription:null};
 assert.deepEqual(referenceSkillFields('other',fixture,'v1'),absent);
 assert.deepEqual(referenceSkillFields('fixture',fixture,undefined),absent);
 assert.deepEqual(referenceSkillFields('fixture',null,'v1'),absent);
 assert.deepEqual(referenceSkillFields('fixture',{...fixture,baseDamage:Infinity,cooldown:-1,upgradeDescription:' '},'v1'),{...absent,version:'v1'});
 assert.deepEqual(referenceSkillFields('fixture',{...fixture,baseDamage:null,cooldown:null,upgradeDescription:null},'v1'),{...absent,version:'v1'});
 const groups=jobSkillReference(catalog,'mage');
 assert.deepEqual(unmatchedSkillIds(groups,['firebolt','comet','unknown']),['comet','unknown']);
});
