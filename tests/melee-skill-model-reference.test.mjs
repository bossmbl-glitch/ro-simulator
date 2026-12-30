import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {crossRipperCounterReference,meleeCatalogSha,meleeJobSkills,meleeSkillReference} from '../src/melee-skill-model-reference.ts';

test('15 melee-family jobs have all 95 audited IDs and precisely 51 isolated registered components',()=>{
 let count=0,components=0;
 for(const [job,ids] of Object.entries(meleeJobSkills)){
  assert.deepEqual([...ids],catalog.jobs.find(x=>x.id===job).skills);
  for(const id of ids){
   const r=meleeSkillReference(id,meleeCatalogSha,1);
   assert.equal(r.job,job);assert.equal(r.fullDamage,null);assert.equal(r.eligible,null);assert.equal(r.dps,null);
   count++;if(r.component.component)components++;
  }
 }
 assert.equal(count,95);assert.equal(components,51);
 assert.equal(meleeSkillReference('double_strafe',meleeCatalogSha,1),null);
 assert.equal(meleeSkillReference('bash','unknown',1),null);
 assert.equal(meleeSkillReference('constructor',meleeCatalogSha,1),null);
});
test('cross ripper counter 0–5 explicitly supplied, all consumed; invalid/absent/version mismatch fail closed',()=>{
 for(let n=0;n<=5;n++){
  const r=crossRipperCounterReference(meleeCatalogSha,n);
  assert.equal(r.multiplier,[1,1.12,1.24,1.36,1.48,1.6][n]);
  assert.equal(r.stacksBefore,n);assert.equal(r.stacksAfter,0);
  const s=meleeSkillReference('cross_ripper_slasher',meleeCatalogSha,1,n);
  assert.equal(s.component.value,71);assert.deepEqual(s.counter,r);
 }
 for(const n of [null,undefined,'3',-1,6,2.5,NaN,Infinity])assert.equal(crossRipperCounterReference(meleeCatalogSha,n),null);
 assert.equal(crossRipperCounterReference('bad',5),null);
 assert.equal(meleeSkillReference('cross_ripper_slasher',meleeCatalogSha,undefined,undefined).component.value,null);
});
test('poison is not silently promoted to damage; explicit base and descriptions stay separate',()=>{
 const knife=meleeSkillReference('venom_knife',meleeCatalogSha,1);
 assert.equal(knife.component.value,62);assert.equal(knife.hasPoisonMechanic,true);assert.equal(knife.poisonDamage,'unknown');
 const venom=meleeSkillReference('envenom',meleeCatalogSha,2);
 assert.ok(Math.abs(venom.component.value-85.6)<1e-7);assert.equal(venom.poisonDamage,'unknown');
 assert.equal(meleeSkillReference('enchant_poison',meleeCatalogSha,1).kind,'conditional-status');
 const sonic=meleeSkillReference('sonic_blow',meleeCatalogSha,1);
 assert.equal(sonic.component.value,37);assert.match(sonic.eventReference,/八刀/);assert.equal(sonic.fullDamage,null);
 assert.match(meleeSkillReference('triangle_shot',meleeCatalogSha,1).eventReference,/不可直接假設/);
});
