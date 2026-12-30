import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansPublicMeleeSkillConditionReference as ref,HANS_PUBLIC_MELEE_CONDITION_FACTS as facts,HANS_PUBLIC_MELEE_CONDITION_SOURCE as source} from '../src/hans-public-melee-skill-conditions.ts';
const owners=['rune_knight','royal_guard','mechanic'];
test('18 exact melee skill rows, matching archive identity and ancestry, not Jerry numeric fallback',()=>{
 assert.equal(Object.keys(facts).length,18);
 for(const id of owners){const job=catalog.jobs.find(j=>j.id===id);assert.equal(job.skills.length,6);for(const skill of job.skills){const r=ref(catalog,id,skill);assert.ok(r,skill);assert.equal(r.owner,id);assert.equal(r.source.channel,'hans-preview');assert.equal(r.source.checkedDate,'2026-12-30');assert.equal(r.cast,false);assert.equal(r.critical,r.baseScope!=='support');assert.equal(r.double,r.baseScope!=='support');}}
 assert.equal(ref(catalog,'knight','dragon_breath'),null);assert.equal(ref(catalog,'mechanic','cannon_spear'),null);assert.equal(ref(catalog,'rune_knight','__proto__'),null);
 assert.equal(ref({...catalog,source:{...catalog.source,sha256:'wrong'}},'mechanic','arms_cannon'),null);
 assert.equal(ref({...catalog,source:{...catalog.source,version:'0.37.0'}},'mechanic','arms_cannon'),null);
 assert.match(source.sourceVersion,/V0\.37\.0/);assert.equal(source.snapshots.weaponDataSha256.length,64);
});
test('ambiguous published base units are labeled, never substituted into main or secondary hit',()=>{
 for(const [job,skill,base,n] of [['rune_knight','hundred_spear',76,5],['royal_guard','earth_drive',26,3],['royal_guard','genesis_ray',21,5],['mechanic','vulcan_arm',19,5]]){
  const r=ref(catalog,job,skill);assert.equal(r.mainBase,null);assert.equal(r.secondaryBase,null);assert.equal(r.additionalBases[0].value,base);assert.match(r.additionalBases[0].label,/口徑待核/);assert.equal(r.observedLv1Base,base);assert.equal(r.declaredEvents,n);assert.equal(r.baseScope,'unspecified');
 }
 assert.equal(ref(catalog,'rune_knight','hundred_spear').secondaryRatio,.5);assert.equal(ref(catalog,'rune_knight','hundred_spear').secondaryBase,null);
 const breath=ref(catalog,'rune_knight','dragon_breath');assert.equal(breath.mainBase,78);assert.equal(breath.baseScope,'conditional-hit');assert.match(breath.conditions.join(' '),/滿血 \+30%/);
 const flame=ref(catalog,'mechanic','flame_launcher');assert.equal(flame.mainBase,54);assert.equal(flame.declaredEvents,3);assert.match(flame.conditions.join(' '),/不能默認三倍/);
 const sniper=ref(catalog,'mechanic','silver_sniper');assert.equal(sniper.mainBase,null);assert.equal(sniper.additionalBases[0].value,40);assert.equal(sniper.baseScope,'per-shot');assert.equal(sniper.declaredEvents,null);
});
test('native pierce vs overflow, primary stats, inferred element and mutually exclusive links stay distinct',()=>{
 assert.equal(ref(catalog,'royal_guard','cannon_spear').pierce,false);assert.equal(ref(catalog,'mechanic','vulcan_arm').pierce,true);
 assert.equal(ref(catalog,'mechanic','cold_slower').attackElement,'water');assert.equal(ref(catalog,'mechanic','silver_sniper').elementSource,'fallback');assert.equal(ref(catalog,'rune_knight','ignition_break').attackElement,'weapon');assert.equal(ref(catalog,'rune_knight','ignition_break').elementSource,'declared');
 assert.equal(ref(catalog,'mechanic','arms_cannon').primaryStat,'STR');assert.equal(ref(catalog,'royal_guard','inspiration').primaryStat,null);
 for(const [j,s] of [['royal_guard','cannon_spear'],['royal_guard','shield_press'],['royal_guard','earth_drive'],['mechanic','vulcan_arm'],['mechanic','arms_cannon']])assert.match(ref(catalog,j,s).conditions.join(' '),/互斥.*不.*觸發/);
 assert.match(ref(catalog,'rune_knight','dragon_breath').conditions.join(' '),/互斥/);assert.match(ref(catalog,'rune_knight','hundred_spear').conditions.join(' '),/互斥/);
});
