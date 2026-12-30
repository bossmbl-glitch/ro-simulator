import assert from 'node:assert/strict';
import {test} from 'node:test';
import cases from '../src/hans-calculator-magic-cases.json' with {type:'json'};
import catalog from '../public/data/skills.json' with {type:'json'};
test('122 public UI cases retain actual profession, registration, and independent source version',()=>{
 assert.equal(cases.source.announcementVersion,'V0.39.0');
 assert.equal(cases.source.calculatorVersion,null);
 assert.equal(cases.cases.length,122);
 assert.equal(new Set(cases.cases.map(x=>x.job+':'+x.skill)).size,122);
 assert.equal(new Set(cases.cases.map(x=>x.skill)).size,55);
 const jobs=new Map(catalog.jobs.map(j=>[j.id,j]));
 for(const c of cases.cases){
  let j=jobs.get(c.job);const lineage=[];
  while(j){lineage.push(j.id);j=jobs.get(j.base);}
  assert.ok(lineage.includes(c.skillOwner));
  assert.ok(jobs.get(c.skillOwner).skills.includes(c.skill));
 }
});
test('observed defaults match independent arithmetic without reapplying included adjustment',()=>{
 for(const c of cases.cases){
  const prediction=c.base*c.normalFactor*(c.cooldownCorrection??1);
  assert.ok(Math.abs(prediction-c.normalHit)<=.0051,c.job+':'+c.skill);
  assert.equal(c.criticalHit,c.normalHit);
  if(c.hitCount!==null)assert.ok(Math.abs(prediction*c.hitCount-c.totalIfAllHit)<=.0051);
  else assert.equal(c.totalIfAllHit,null);
 }
 const get=(job,skill)=>cases.cases.find(x=>x.job===job&&x.skill===skill);
 assert.equal(get('mage','firebolt').normalFactor,1);
 assert.equal(get('wizard','firebolt').normalFactor,1.7);
 assert.equal(get('sage','firebolt').normalFactor,1.66);
 assert.equal(get('acolyte','holy_light').normalFactor,1);
 assert.equal(get('priest','magnus_exorcismus').totalIfAllHit,592.2);
 assert.equal(get('soul_linker','estin').normalHit,134.1);
 assert.equal(get('warlock','firebolt').normalFactor,1.49);
 assert.equal(get('sorcerer','firebolt').normalFactor,1.53);
 assert.equal(get('warlock','comet').normalHit,582.59);
 assert.equal(get('arch_bishop','heal').cooldownCorrection,1.3484);
 assert.equal(get('arch_bishop','ruwach').powerSelection,'max-melee-magic');
 assert.equal(get('sorcerer','abracadabra').scenario,'meteor-per-hit');
 assert.equal(get('soul_reaper','soul_explosion').scenario,'zero-souls-main-target');
});
