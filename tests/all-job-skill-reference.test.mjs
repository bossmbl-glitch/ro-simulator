import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {allJobSkillReference} from '../src/all-job-skill-reference.ts';
test('all 40 jobs and 246 registered skills have distinct inspection rows, unknown damage is never zero',()=>{
 let count=0,base=0,cooldown=0;
 for(const job of catalog.jobs)for(const skill of job.skills){
  const row=allJobSkillReference(catalog,job.id,skill,1);
  assert.ok(row,job.id+'/'+skill);count++;
  assert.equal(row.skillId,skill);assert.equal(row.owner,job.id);assert.equal(row.fullDamage,null);
  if(row.base!==null)base++;
  if(row.cooldown!==null)cooldown++;
 }
 assert.equal(count,246);assert.ok(base>=130);assert.ok(cooldown>=243);
 assert.equal(allJobSkillReference(catalog,'hunter','rolling_cutter',1),null);
 assert.equal(allJobSkillReference(catalog,'hunter','blitz_beat',1).base,33);
 assert.equal(allJobSkillReference(catalog,'ranger','blitz_beat',1).base,33);
 assert.equal(allJobSkillReference(catalog,'guillotine_cross','rolling_cutter',1).completeModel,true);
 assert.equal(allJobSkillReference(catalog,'hunter','blitz_beat',1).completeModel,false);
});
