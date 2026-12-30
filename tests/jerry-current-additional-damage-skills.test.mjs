import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentAdditionalDamageSkill as ref} from '../src/jerry-current-additional-damage-skills.ts';
import {estimateJerryCurrentHit} from '../src/jerry-current-hit.ts';
import {jerryCurrentJobReference} from '../src/jerry-current-job-reference.ts';

test('two exact archived ranged physical rows provide only nominal normal-hit estimates',()=>{
 const panel={meleeAtk:100,rangedAtk:200,matk:500,damageBonus:10,critMult:2};
 for(const [job,skill,base] of [['minstrel','metallic_sound',170],['rebellion_rank3','hammer_of_god',1200]]){
  const desc=ref(catalog,job,skill);assert.equal(desc.base,base);assert.equal(desc.kind,'ranged');assert.deepEqual(jerryCurrentJobReference(catalog,job,skill),desc);
  const value=estimateJerryCurrentHit(desc,job,skill,3,panel);
  assert.ok(value.normal>0);assert.equal(value.dps,null);
  assert.notEqual(value.normal,estimateJerryCurrentHit(desc,job,skill,3,{...panel,rangedAtk:100}).normal);
  assert.equal(value.normal,estimateJerryCurrentHit(desc,job,skill,3,{...panel,matk:20,meleeAtk:20}).normal);
 }
});
test('reject wrong career, mismatched archive, changed skill and unresolved conditional/hybrid rows',()=>{
 assert.equal(ref(catalog,'bard','metallic_sound'),null);
 assert.equal(ref(catalog,'ranger','hammer_of_god'),null);
 assert.equal(ref({...catalog,source:{...catalog.source,version:'0.28.42'}},'minstrel','metallic_sound'),null);
 assert.equal(ref({...catalog,skills:catalog.skills.map(s=>s.id==='metallic_sound'?{...s,description:'modified'}:s)},'minstrel','metallic_sound'),null);
 assert.equal(ref({...catalog,skills:catalog.skills.map(s=>s.id==='metallic_sound'?{...s,tags:[...s.tags,'hybrid']}:s)},'minstrel','metallic_sound'),null);
 for(const [j,s] of [['sura','tiger_cannon'],['sura','rampage_blaster'],['rebellion_rank3','dragon_tail'],['bard','dissonance'],['swordsman','shield_bash']])assert.equal(ref(catalog,j,s),null);
});
