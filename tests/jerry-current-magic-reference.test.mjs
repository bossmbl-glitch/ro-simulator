import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentMagicReference,JERRY_MAGIC_REFERENCE_JOBS} from '../src/jerry-current-magic-reference.ts';
test('old JERRY catalog alone supplies 28 numeric registered magic/holy/spirit skill references and rejects unknowns',()=>{
 const jobs=catalog.jobs.filter(j=>JERRY_MAGIC_REFERENCE_JOBS.includes(j.id));assert.equal(jobs.length,10);
 let n=0,absent=0;
 for(const j of jobs)for(const id of j.skills){
  const skill=catalog.skills.find(s=>s.id===id),result=jerryCurrentMagicReference(catalog,j.id,id);
  if(skill.baseDamage===null||skill.baseDamage===undefined){assert.equal(result,null,id);absent++;continue;}
  assert.ok(result,id);n++;assert.equal(result.base,skill.baseDamage);assert.equal(result.sourceVersion,'0.28.31');assert.match(result.notes,/非實測/);
  assert.equal(result.kind,id==='holy_smite'?'melee':'magic');
 }
 assert.equal(n,28);assert.equal(absent,37);
});
test('identity, inherited skills, unsupported damage forms, and version/base mismatches are gated',()=>{
 const get=(job,id)=>jerryCurrentMagicReference(catalog,job,id);
 assert.equal(get('mage','frost_diver').base,20);
 assert.equal(get('warlock','frost_diver').base,20);
 assert.equal(get('hunter','frost_diver'),null);
 assert.equal(get('mage','comet'),null);
 assert.equal(get('arch_bishop','holy_smite').kind,'melee');
 assert.equal(get('sura','holy_smite').base,340);
 for(const id of ['heal','ruwach','blessing'])assert.equal(get('arch_bishop',id),null);
 assert.equal(get('soul_reaper','soul_explosion'),null);
 assert.equal(get('sorcerer','abracadabra'),null);
 assert.equal(get('sage','hindsight'),null);
 assert.equal(jerryCurrentMagicReference({...catalog,source:{...catalog.source,sha256:'other'}},'mage','frost_diver'),null);
 assert.equal(jerryCurrentMagicReference({...catalog,source:{...catalog.source,version:'new'}},'mage','frost_diver'),null);
 const corrupted={...catalog,skills:catalog.skills.map(s=>s.id==='frost_diver'?{...s,baseDamage:99}:s)};
 assert.equal(jerryCurrentMagicReference(corrupted,'mage','frost_diver'),null);
});
test('known nominal components do not import event count, conditional multipliers, crit, or full cast total',()=>{
 for(const [job,id] of [['warlock','jack_frost'],['warlock','summon_spheres'],['soul_reaper','espa'],['priest','magnus_exorcismus'],['acolyte','signum_crucis']]){
  const r=jerryCurrentMagicReference(catalog,job,id);assert.ok(r);
  assert.deepEqual(Object.keys(r).sort(),['base','kind','notes','sourceVersion']);
 }
});
