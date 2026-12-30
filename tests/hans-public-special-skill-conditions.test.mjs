import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansPublicSpecialSkillConditions as ref} from '../src/hans-public-special-skill-conditions.ts';
test('35 independently observed exact skill cards cover terminal jobs and ancestors',()=>{
 let n=0;for(const j of catalog.jobs)for(const id of j.skills){
  const r=ref(catalog,j.id,id);if(r){n++;assert.equal(r.owner,j.id);assert.equal(r.skillId,id);assert.equal(r.source.channel,'hans-preview');assert.equal(r.source.checkedDate,'2026-12-30');}
 }
 assert.equal(n,35);
 for(const [job,expected] of [['rebellion_rank3',6],['kagerou_rank3',6],['minstrel',6],['gunslinger',6],['ninja',5],['bard',6]]){
  assert.equal(catalog.jobs.find(j=>j.id===job).skills.filter(id=>ref(catalog,job,id)).length,expected);
 }
 assert.equal(ref(catalog,'rebellion','tracking').owner,'gunslinger');
 assert.equal(ref(catalog,'kagerou','huuma').owner,'ninja');
 assert.equal(ref(catalog,'minstrel','arrow_vulcan').owner,'bard');
 assert.equal(ref(catalog,'bard','metallic_sound'),null);
 assert.equal(ref(catalog,'ranger','tracking'),null);
 assert.equal(ref({...catalog,source:{...catalog.source,sha256:'wrong'}},'minstrel','metallic_sound'),null);
});
test('explicit overflow flags distinguish actual applicability, inherent geometry and conditional Loki',()=>{
 let r=ref(catalog,'rebellion_rank3','round_trip');assert.equal(r.pierce,true);assert.equal(r.overflow.pierce.threshold,75);assert.equal(r.overflow.pierce.increment,.05);
 r=ref(catalog,'ninja','huuma');assert.equal(r.pierce,false);assert.equal(r.overflow.pierce.threshold,null);assert.equal(r.cast,true);assert.equal(r.overflow.cast.threshold,100);
 r=ref(catalog,'gunslinger','ground_drift');assert.equal(r.overflow.cast.threshold,150);assert.equal(r.overflow.cast.increment,.02);
 r=ref(catalog,'kagerou_rank3','spirit_charm');assert.equal(r.mainBase,291);assert.equal(r.double,false);assert.equal(r.powerType,'ranged-plus-magic');
 r=ref(catalog,'bard','lokis_veil');assert.equal(r.mainBase,null);assert.equal(r.critical,null);assert.equal(r.double,null);assert.equal(r.overflow.critical.applicable,null);assert.equal(r.baseUnit,'per-talent-level-tick');assert.equal(r.additionalBases[0].value,5);
 assert.equal(ref(catalog,'minstrel','frigg_song').baseUnit,'none');
});
test('dragon tail named branches stay independent, mark does not cross into unverified splash',()=>{
 let r=ref(catalog,'rebellion_rank3','dragon_tail');assert.equal(r.mainBase,null);assert.equal(r.secondaryBase,null);
 assert.deepEqual(r.branches.map(b=>b.base),[295.8,493,118.32,197.2]);
 assert.equal(r.baseUnit,'selected-branch');
 assert.ok(Math.abs(r.branches[2].base-r.branches[0].base*.4)<1e-9);
 r=ref(catalog,'rebellion_rank3','hammer_of_god');assert.equal(r.mainBase,1200);assert.equal(r.secondaryBase,null);
 assert.equal(r.branches.find(b=>b.id==='marked-primary').base,1800);
 assert.equal(r.branches.find(b=>b.id==='marked-splash').base,null);
 assert.equal(r.branches.find(b=>b.id==='marked-splash').valueBasis,'not-verified');
});
