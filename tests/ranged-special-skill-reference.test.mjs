import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {rangedSpecialSkillReference,RANGED_SPECIAL_REFERENCE_JOBS,specialConditionalReference} from '../src/ranged-special-skill-reference.ts';

test('remaining 12 professions have 66 ancestry-checked descriptions and isolated source components',()=>{
 let n=0,base=0,cd=0;
 for(const j of catalog.jobs.filter(j=>RANGED_SPECIAL_REFERENCE_JOBS.includes(j.id)))for(const id of j.skills){
  const r=rangedSpecialSkillReference(catalog,j.id,id,1);assert.ok(r,id);n++;
  assert.equal(r.owner,j.id);assert.equal(r.catalog.sourceVersion,'0.28.31');
  assert.equal(r.preview.source.version,null);
  if(r.preview.component)base++;
  if(r.preview.cooldown!==null)cd++;
  assert.equal(r.fullDamage,null);assert.equal(r.dps,null);
 }
 assert.equal(n,66);assert.equal(base,41);assert.equal(cd,65);
 assert.equal(rangedSpecialSkillReference(catalog,'rebellion','tracking',1).owner,'gunslinger');
 assert.equal(rangedSpecialSkillReference(catalog,'kagerou','swirling_petal',1).owner,'kagerou_rank3');
 assert.equal(rangedSpecialSkillReference(catalog,'star_emperor','counter_kick',1).owner,'taekwon');
 assert.equal(rangedSpecialSkillReference(catalog,'monk','tiger_cannon',1),null);
 assert.equal(rangedSpecialSkillReference(catalog,'ranger','tracking',1),null);
 assert.equal(rangedSpecialSkillReference({...catalog,source:{...catalog.source,sha256:'wrong'}},'gunslinger','tracking',1),null);
});
test('static components are not full damage and old wave counts do not multiply them',()=>{
 const r=rangedSpecialSkillReference(catalog,'gunslinger','tracking',3);
 assert.equal(r.preview.value,157.5);assert.equal(r.fullDamage,null);
 const a=rangedSpecialSkillReference(catalog,'minstrel','severe_rainstorm',1);
 assert.equal(a.catalog.describedCount,10);assert.equal(a.preview.value,49);assert.equal(a.dps,null);
 assert.equal(rangedSpecialSkillReference(catalog,'rebellion','dragon_tail',1).preview.value,null);
 assert.equal(rangedSpecialSkillReference(catalog,'taekwon','counter_kick',1).preview.cooldown,null);
 assert.equal(rangedSpecialSkillReference(catalog,'gunslinger','rapid_shower',0).preview.value,null);
 assert.equal(rangedSpecialSkillReference(catalog,'monk','asura_strike',1).preview.value,347);
});
test('description-only conditional formulas require explicit scenario inputs; no damage inferred',()=>{
 const f=(job,skill,input)=>specialConditionalReference(catalog,job,skill,input);
 assert.equal(f('rebellion','hammer_of_god',true).value,1.5);
 assert.equal(f('rebellion','hammer_of_god',false).value,1);
 assert.equal(f('minstrel','metallic_sound',true).value,1.5);
 assert.equal(f('super_novice','sn_breakthrough',8).value,1.48);
 assert.equal(f('super_novice','sn_breakthrough',0).value,1);
 assert.equal(f('taekwon','counter_kick',1).value,3.6);
 assert.equal(f('taekwon','counter_kick',2).value,3.2);
 assert.equal(f('star_emperor','counter_kick',8).value,1);
 assert.equal(f('rebellion','dragon_tail',0).primaryFraction,.6);
 assert.equal(f('rebellion','dragon_tail',0).secondaryFraction,null);
 assert.equal(f('rebellion','dragon_tail',5).value,3);
 assert.equal(f('rebellion','dragon_tail',5).secondaryFraction,.4);
 assert.equal(f('rebellion','dragon_tail',5).fullDamage,null);
 for(const x of [null,'2',-1,1.5,NaN])assert.equal(f('super_novice','sn_breakthrough',x),null);
 assert.equal(f('gunslinger','dragon_tail',0),null);
 assert.equal(f('rebellion','hammer_of_god',undefined),null);
});
