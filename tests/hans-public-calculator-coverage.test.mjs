import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import hunter from '../src/hans-calculator-hunter-cases.json' with {type:'json'};
import magic from '../src/hans-calculator-magic-cases.json' with {type:'json'};
import special from '../src/hans-calculator-special-cases.json' with {type:'json'};
import melee from '../src/hans-calculator-melee-cases.json' with {type:'json'};
import {jobSkillReference} from '../src/job-skill-reference.ts';
import {estimatePublicCalculatorHit,supportedReferencePower} from '../src/hans-public-calculator-model.ts';
test('all 40 actual professions have observed public single-hit reference, no cross-job implicit fallback',()=>{
 const rows=new Map();
 for(const c of [...hunter.cases,...magic.cases,...special.cases,...melee.cases]){
  const id=c.job+':'+c.skill;
  if(rows.has(id)){const prev=rows.get(id);assert.deepEqual([c.kind,c.base,c.normalHit],[prev.kind,prev.base,prev.normalHit],id);}
  rows.set(id,c);
  assert.ok(jobSkillReference(catalog,c.job)?.some(j=>j.entries.some(e=>e.id===c.skill)),id);
  assert.ok(c.base>0&&c.normalHit>0,id);
  const input={job:c.job,skill:c.skill,level:1,mode:'expedition',target:'normal',signature:false,powerPct:100,damageMultiplier:1,skillBonusPct:0,criticalMultiplier:1};
  const result=estimatePublicCalculatorHit(c,input);
  if(supportedReferencePower(c)){
   assert.ok(result,id);
   assert.ok(Math.abs(result.normal-c.normalHit)<=.0051,id);
   assert.equal(result.dps,null);
  }else assert.equal(result,null,id);
 }
 assert.equal(rows.size,236);
 assert.equal(new Set([...rows.values()].map(c=>c.skill)).size,142);
 assert.deepEqual([...new Set([...rows.values()].map(c=>c.job))].sort(),catalog.jobs.map(j=>j.id).sort());
 assert.notEqual(rows.get('knight:pierce').normalHit,rows.get('rune_knight:pierce').normalHit);
});
