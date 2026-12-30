import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {magicSkillModelReference,MAGIC_REFERENCE_JOBS,soulExplosionBaseReference} from '../src/magic-skill-model-reference.ts';
test('all 65 registered spell/healer/spirit rows retain exact ancestry and isolated evidence only',()=>{
 let n=0,components=0,cd=0;
 for(const j of catalog.jobs.filter(j=>MAGIC_REFERENCE_JOBS.includes(j.id)))for(const s of j.skills){
  const r=magicSkillModelReference(catalog,j.id,s,1);assert.ok(r,s);n++;
  assert.equal(r.owner,j.id);assert.equal(r.catalog.sourceVersion,'0.28.31');assert.equal(r.preview.source.version,null);
  if(r.preview.component)components++;
  if(r.preview.cooldown!==null)cd++;
  assert.equal(r.fullDamage,null);assert.equal(r.dps,null);
 }
 assert.equal(n,65);assert.equal(components,27);assert.equal(cd,63);
 assert.ok(magicSkillModelReference(catalog,'warlock','firebolt',1));
 assert.ok(magicSkillModelReference(catalog,'sura','heal',1));
 assert.equal(magicSkillModelReference(catalog,'hunter','firebolt',1),null);
 assert.equal(magicSkillModelReference(catalog,'mage','comet',1),null);
 assert.equal(magicSkillModelReference({...catalog,source:{...catalog.source,version:'other'}},'mage','firebolt',1),null);
});
test('counts, secondary fractions and conditionals are catalog facts, not computed direct events',()=>{
 const r=magicSkillModelReference(catalog,'wizard','fire_pillar',3);
 assert.equal(r.catalog.describedCount,4);assert.ok(Math.abs(r.preview.value-109.2)<1e-9);assert.equal(r.fullDamage,null);
 assert.equal(magicSkillModelReference(catalog,'wizard','meteor_storm',1).catalog.describedCount,undefined);
 assert.equal(magicSkillModelReference(catalog,'mage','firebolt',3).preview.value,null);
 assert.equal(magicSkillModelReference(catalog,'acolyte','holy_smite',1).classification,'physical');
 assert.equal(magicSkillModelReference(catalog,'acolyte','signum_crucis',1).catalog.undeadMultiplier,undefined);
 const judex=magicSkillModelReference(catalog,'arch_bishop','judex',1);
 assert.equal(judex.catalog.describedCount,3);assert.equal(judex.catalog.secondaryFraction,.5);assert.equal(judex.catalog.undeadMultiplier,2);
 assert.equal(judex.fullDamage,null);
});
test('only documented soul base expression is available for explicit bounded souls',()=>{
 assert.equal(soulExplosionBaseReference(catalog,'soul_reaper',0).baseExpression,30);
 assert.equal(soulExplosionBaseReference(catalog,'soul_reaper',10).baseExpression,100);
 assert.equal(soulExplosionBaseReference(catalog,'soul_reaper',10).fullDamage,null);
 for(const invalid of [11,-1,undefined,1.5,'5'])assert.equal(soulExplosionBaseReference(catalog,'soul_reaper',invalid),null);
 assert.equal(soulExplosionBaseReference(catalog,'soul_linker',5),null);
});
