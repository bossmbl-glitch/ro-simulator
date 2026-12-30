import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentMeleeReference as ref} from '../src/jerry-current-melee-reference.ts';

const reps={
 swordsman:'bash',knight:'pierce',crusader:'holy_cross',rune_knight:'ignition_break',royal_guard:'cannon_spear',
 thief:'envenom',assassin:'sonic_blow',rogue:'steal_coin',guillotine_cross:'cross_impact',shadow_chaser:'triangle_shot',
 merchant:'mammonite',blacksmith:'axe_tornado',alchemist:'acid_terror',mechanic:'arms_cannon',genetic:'cart_cannon'
};
test('all 15 melee professions have a separate pinned archived direct reference, not inferred from public calculator output',()=>{
 for(const [job,id] of Object.entries(reps)){
  const r=ref(catalog,job,id),actual=catalog.skills.find(x=>x.id===id);
  assert.equal(r.kind,'melee',job);assert.equal(r.base,actual.baseDamage);assert.equal(r.sourceVersion,'0.28.31');
  assert.match(r.notes,/單一基礎參數試算/);
 }
 assert.equal(ref(catalog,'royal_guard','holy_cross').base,66);
 assert.equal(ref(catalog,'rune_knight','pierce').base,68);
 assert.equal(ref(catalog,'shadow_chaser','triangle_shot').base,146,'archived catalog tags are melee, not guessed ranged');
 assert.match(ref(catalog,'guillotine_cross','envenom').notes,/毒跳不計/);
});
test('cross-career, missing metadata, conditional unsupported events and old dedicated model fail closed',()=>{
 for(const [job,id] of [['assassin','holy_cross'],['swordsman','sonic_blow'],['hunter','bash'],['guillotine_cross','rolling_cutter'],['guillotine_cross','cross_ripper_slasher'],['knight','auto_counter'],['royal_guard','genesis_ray'],['thief','throw_stone'],['swordsman','sword_dance'],['swordsman','provoke'],['merchant','zeny_rain']]){
  assert.equal(ref(catalog,job,id),null,`${job}/${id}`);
 }
 assert.equal(ref({...catalog,source:{...catalog.source,sha256:'later'}},'swordsman','bash'),null);
 assert.equal(ref({...catalog,source:{...catalog.source,version:'0.37.0'}},'swordsman','bash'),null);
 assert.equal(ref({...catalog,skills:[...catalog.skills,catalog.skills.find(s=>s.id==='bash')]},'swordsman','bash'),null);
 assert.equal(ref(null,'swordsman','bash'),null);
 const malformed={...catalog,jobs:catalog.jobs.map(j=>j.id==='rune_knight'?{...j,base:'rune_knight'}:j)};
 assert.equal(ref(malformed,'rune_knight','ignition_break'),null);
});
test('changed or unknown base and ambiguous damage kinds are not guessed',()=>{
 const changed=(id,fields)=>({...catalog,skills:catalog.skills.map(s=>s.id===id?{...s,...fields}:s)});
 for(const baseDamage of [null,undefined,NaN,0,-10,Infinity])assert.equal(ref(changed('pierce',{baseDamage}),'knight','pierce'),null);
 for(const tags of [[],['physical'],['melee','physical','magic'],['melee','physical','hybrid'],['melee','physical','heal'],['melee','physical','passive']])
  assert.equal(ref(changed('pierce',{tags}),'knight','pierce'),null);
 assert.match(ref(catalog,'crusader','holy_cross').notes,/不死額外 ×2.*未計入/);
 assert.match(ref(catalog,'assassin','sonic_blow').notes,/不當八刀總傷/);
});
