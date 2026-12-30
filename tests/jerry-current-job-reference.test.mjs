import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jobSkillReference} from '../src/job-skill-reference.ts';
import {jerryCurrentJobReference} from '../src/jerry-current-job-reference.ts';
import {estimateJerryCurrentHit} from '../src/jerry-current-hit.ts';
test('current Jerry baseline covers independently verified descriptors, absent sources remain unavailable',()=>{
 let covered=0,count=0; const unique=new Set(),missing=[];
 for(const job of catalog.jobs){
  const ref=jobSkillReference(catalog,job.id).flatMap(r=>r.entries).map(e=>({id:e.id,row:jerryCurrentJobReference(catalog,job.id,e.id)})).filter(x=>x.row);
  if(ref.length)covered++;else missing.push(job.id);
  for(const r of ref){
   count++;unique.add(r.id);
   assert.equal(r.row.sourceVersion,'0.28.31');
   const output=estimateJerryCurrentHit(r.row,job.id,r.id,job.rank,{meleeAtk:500,rangedAtk:500,matk:500,damageBonus:25,critMult:2});
   assert.ok(output?.normal>0,job.id+':'+r.id);
  }
 }
 assert.equal(covered,40);
 assert.equal(count,220);
 assert.equal(unique.size,109);
 assert.deepEqual(missing,[]);
 assert.equal(jerryCurrentJobReference(catalog,'hunter','blitz_beat'),null); // HANS new does not leak
 assert.equal(jerryCurrentJobReference(catalog,'ranger','arcane_shot'),null);
});
