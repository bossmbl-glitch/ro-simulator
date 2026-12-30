import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentSpecialReference as ref} from '../src/jerry-current-special-reference.ts';

test('old catalog exact identities only and legacy-only base reference',()=>{
 let count=0;
 for(const job of catalog.jobs)for(const id of job.skills){
  const r=ref(catalog,job.id,id);
  if(r){count++;assert.equal(r.base,catalog.skills.find(s=>s.id===id).baseDamage);assert.match(r.sourceVersion,/0\.28\.31/);assert.ok(r.kind==='melee'||r.kind==='ranged');}
 }
 assert.equal(count,28);
 assert.deepEqual([ref(catalog,'monk','asura_strike').kind,ref(catalog,'monk','asura_strike').base],['melee',347]);
 assert.deepEqual([ref(catalog,'gunslinger','tracking').kind,ref(catalog,'gunslinger','tracking').base],['ranged',105]);
 assert.equal(ref(catalog,'ranger','arrow_vulcan'),null);
 assert.equal(ref(catalog,'minstrel','arrow_vulcan').base,27);
 assert.equal(ref(catalog,'sura','finger_offensive').base,64);
 assert.equal(ref(catalog,'rebellion','tracking').base,105);
 assert.equal(ref(catalog,'kagerou','huuma').base,37);
 assert.equal(ref(catalog,'ninja','swirling_petal'),null);
 assert.equal(ref({...catalog,source:{...catalog.source,sha256:'wrong'}},'gunslinger','tracking'),null);
});
test('conditional, missing and ambiguous magic/ranged paths remain unknown rather than zero',()=>{
 const rejected=[['sura','tiger_cannon'],['sura','rampage_blaster'],['taekwon','tornado_kick'],['taekwon','counter_kick'],['ninja','flaming_petals'],['ninja','lightning_strike'],['ninja','shuriken'],['kagerou_rank3','cross_slash'],['kagerou_rank3','spirit_charm'],['super_novice','sn_breakthrough'],['rebellion_rank3','dragon_tail'],['rebellion_rank3','hammer_of_god'],['minstrel','metallic_sound'],['minstrel','great_echo'],['bard','dissonance'],['bard','lullaby']];
 for(const [job,skill] of rejected)assert.equal(ref(catalog,job,skill),null,job+'/'+skill);
 assert.equal(ref(catalog,'star_emperor','new_moon_kick'),null);
});
