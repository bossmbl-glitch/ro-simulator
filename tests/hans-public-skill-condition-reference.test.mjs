import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansPublicSkillConditionReference as ref} from '../src/hans-public-skill-condition-reference.ts';
test('actual star gladiator skill conditions do not leak across jobs or source versions',()=>{
 for(const id of ['warmth_sun','solar_burst','full_moon_kick','new_moon_kick','falling_star']){
  const r=ref(catalog,'star_gladiator',id);
  assert.ok(r,id);assert.equal(r.owner,'star_gladiator');assert.equal(r.critical,true);assert.equal(r.double,true);
  assert.equal(r.pierce,false);assert.equal(r.cast,false);assert.equal(r.source.channel,'hans-preview');
 }
 const moon=ref(catalog,'star_emperor','new_moon_kick');assert.equal(moon.mainBase,440);assert.equal(moon.secondaryBase,220);
 assert.equal(ref(catalog,'star_gladiator','warmth_sun').additionalBases[0].value,12);
 assert.equal(ref(catalog,'star_gladiator','warmth_sun').mainBase,null);
 assert.equal(ref(catalog,'ranger','new_moon_kick'),null);
 assert.equal(ref({...catalog,source:{...catalog.source,sha256:'wrong'}},'star_emperor','new_moon_kick'),null);
});
test('hunter, ranger, assassin and GX distinguish native pierce, overflow and separate tick/secondary bases',()=>{
 let r=ref(catalog,'hunter','blitz_beat');assert.equal(r.mainBase,33);assert.equal(r.secondaryBase,23.1);assert.equal(r.additionalBases[0].value,148.5);
 assert.equal(ref(catalog,'ranger','blitz_beat').owner,'hunter');
 assert.equal(ref(catalog,'hunter','phantasmic_arrow').pierce,false);
 assert.equal(ref(catalog,'hunter','beast_strafing').pierce,true);
 r=ref(catalog,'ranger','warg_strike');assert.equal(r.mainBase,168);assert.equal(r.secondaryBase,84);
 assert.equal(ref(catalog,'guillotine_cross','venom_knife').pierce,true);
 r=ref(catalog,'guillotine_cross','poison_smoke');assert.equal(r.mainBase,null);assert.equal(r.additionalBases[0].value,12);assert.equal(r.critical,false);
 assert.equal(ref(catalog,'assassin','rolling_cutter'),null);
});
test('107 exact public cards, no missing-data fallback or unsupported skill inference',()=>{
 let n=0;for(const j of catalog.jobs)for(const id of j.skills){const r=ref(catalog,j.id,id);if(r){n++;assert.equal(r.owner,j.id);assert.equal(r.source.checkedDate,'2026-12-30');}}
 assert.equal(n,107);
 assert.equal(ref(catalog,'sura','tiger_cannon'),null);
 assert.equal(ref(catalog,'star_emperor','__proto__'),null);
});
