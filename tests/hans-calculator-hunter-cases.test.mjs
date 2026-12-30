import {test} from 'node:test';
import assert from 'node:assert/strict';
import reference from '../src/hans-calculator-hunter-cases.json' with {type:'json'};
import catalog from '../public/data/skills.json' with {type:'json'};

test('public Archer/Hunter/Ranger coverage includes each of the 16 damage skills for its actual chosen profession',()=>{
 assert.equal(reference.source.pageRevision,'9d8e1fac3179');
 assert.equal(reference.cases.length,34);
 const all=new Map(reference.cases.map(row=>[row.job+':'+row.skill,row]));
 assert.equal(all.size,34);
 const excluded=new Set(['concentration','detecting','sandman','fear_breeze']);
 const lineage={archer:['archer'],hunter:['archer','hunter'],ranger:['archer','hunter','ranger']};
 for(const [job,line] of Object.entries(lineage)){
  const expected=line.flatMap(id=>catalog.jobs.find(j=>j.id===id).skills).filter(skill=>!excluded.has(skill));
  assert.deepEqual(reference.cases.filter(row=>row.job===job).map(row=>row.skill).sort(),expected.sort());
 }
 for(const row of reference.cases){
  assert.ok(Math.abs(row.base*row.normalFactor-row.normalHit)<=.005001,row.job+':'+row.skill);
  assert.equal(row.criticalHit,row.normalHit);
  assert.equal(['arcane_shot','fire_arrow'].includes(row.skill)?row.kind===null:row.kind==='ranged',true);
  if(row.hitCount!==null)assert.ok(Math.abs(row.normalHit*row.hitCount-row.totalIfAllHit)<.01);
  else assert.equal(row.totalIfAllHit,null);
 }
 assert.equal(all.get('archer:arrow_shower').normalFactor,1);
 assert.equal(all.get('hunter:arrow_shower').normalFactor,1.37);
 assert.equal(all.get('ranger:arrow_shower').normalFactor,1.22);
 assert.equal(all.get('hunter:claymore_trap').normalHit,100);
 assert.equal(all.get('ranger:claymore_trap').normalHit,69);
 assert.equal(all.get('ranger:arrow_storm').totalIfAllHit,168.36);
 assert.equal(all.get('ranger:arrow_storm').hitCount,3);
 const blitz=all.get('hunter:blitz_beat');
 assert.equal(blitz.canCrit,true);
 assert.ok(Math.abs(blitz.base*blitz.normalFactor*5*2-521.4)<1e-8);
 assert.ok(Math.abs(blitz.base*blitz.normalFactor*5*2*3-1564.2)<1e-8);
 assert.equal(reference.basicAttackCases.length,4);
 for(const row of [...reference.cases,...reference.basicAttackCases].filter(r=>r.job==='ranger')){
  assert.equal(row.canCrit,true);
  assert.ok(Math.abs(row.base*row.normalFactor*2-row.verifiedCritExample.criticalHit)<=.005001);
 }
 const magic=all.get('ranger:arcane_shot');assert.equal(magic.kind,null);
 assert.equal(magic.verifiedHybridInputExample.powerInputCount,1);assert.equal(magic.verifiedHybridInputExample.criticalHit,79.2);
 assert.equal(all.get('ranger:fire_arrow').verifiedHybridInputExample.criticalHit,48.4);
});
