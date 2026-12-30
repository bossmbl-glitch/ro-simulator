import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansPublicMagicSkillConditionReference as get,hansPublicSoulExplosionBase as soul} from '../src/hans-public-magic-skill-conditions.ts';
const cases={
 warlock:{comet:391,crimson_rock:205,summon_spheres:46,tetra_vortex:51,jack_frost:43,frost_misty:10},
 sorcerer:{elemental_spirit:68,varetyr_spear:86,psychic_wave:14,vacuum_extreme:8,fire_walk:11,diamond_dust:32},
 soul_reaper:{espa:200,eswhoo:22,soul_curse:8,curse_explosion:61,soul_collect:null,soul_explosion:133}
};
test('18 public visible magic cards preserve exact identity, base presentation and flags from the preview only',()=>{
 let count=0;
 for(const [job,entries] of Object.entries(cases))for(const [skill,base] of Object.entries(entries)){
  const r=get(catalog,job,skill);assert.ok(r,skill);count++;
  assert.equal(r.owner,job);assert.equal(r.shownBase,base);assert.equal(r.source.channel,'hans-preview');
  assert.equal(r.dps,null);assert.equal(r.fullDamage,null);assert.equal(r.pierce,false);
  assert.equal(r.critical,skill!=='soul_collect');
  assert.equal(r.double,!['soul_collect','summon_spheres'].includes(skill));
  assert.equal(r.cast,r.castDexThreshold!==null);
  assert.equal(r.castOverflowPerPoint,r.cast?.02:null);
 }
 assert.equal(count,18);
 assert.equal(get(catalog,'wizard','comet'),null);
 assert.equal(get(catalog,'warlock','elemental_spirit'),null);
 assert.equal(get(catalog,'sorcerer','soul_explosion'),null);
 assert.equal(get({...catalog,source:{...catalog.source,sha256:'other'}},'warlock','comet'),null);
});
test('cast thresholds, element provenance, base scopes, and cross-branch legality remain distinct',()=>{
 const r=(j,s)=>get(catalog,j,s);
 assert.equal(r('warlock','comet').castDexThreshold,150);
 assert.equal(r('warlock','crimson_rock').castDexThreshold,100);
 assert.equal(r('warlock','summon_spheres').castDexThreshold,null);
 assert.equal(r('sorcerer','psychic_wave').castDexThreshold,150);
 assert.equal(r('sorcerer','vacuum_extreme').mainBase,8);
 assert.equal(r('sorcerer','fire_walk').mainBase,null);
 assert.equal(r('sorcerer','fire_walk').baseScope,'per-tick');
 assert.deepEqual(r('sorcerer','fire_walk').additionalBases,[{label:'每跳基傷',value:11}]);
 assert.equal(r('warlock','tetra_vortex').mainBase,null);
 assert.equal(r('warlock','tetra_vortex').nominalHitCount,4);
 assert.equal(r('warlock','jack_frost').mainBase,null);
 assert.deepEqual(r('warlock','jack_frost').conditionFlags,[{key:'frozen',multiplier:2}]);
 assert.equal(r('warlock','comet').element.source,'fallback');
 assert.equal(r('sorcerer','vacuum_extreme').element.source,'fallback');
 assert.equal(r('sorcerer','elemental_spirit').element.source,'dynamic');
 assert.equal(r('sorcerer','elemental_spirit').secondaryBase,34);
 assert.equal(r('warlock','comet').links[0].availability,'cross-branch-blocked');
 assert.equal(r('sorcerer','fire_walk').links[0].availability,'cross-branch-blocked');
 assert.equal(r('sorcerer','diamond_dust').links[0].availability,'cross-branch-blocked');
 assert.equal(r('soul_reaper','espa').links[1].availability,'cross-branch-blocked');
 assert.equal(r('soul_reaper','curse_explosion').links[0].availability,'same-branch');
 assert.equal(r('soul_reaper','soul_collect').baseScope,'non-damaging');
});
test('soul resource example was observed for all eleven inputs, including 194 at two souls, and needs explicit target',()=>{
 const primary=[133,164,194,225,256,287,318,349,380,411,442];
 const nearby=[66.5,82,97,112.5,128,143.5,159,174.5,190,205.5,221];
 for(let n=0;n<=10;n++){
  assert.equal(soul(catalog,'soul_reaper',n,'primary').base,primary[n]);
  assert.equal(soul(catalog,'soul_reaper',n,'nearby').base,nearby[n]);
 }
 assert.equal(soul(catalog,'soul_reaper',2,'primary').base,194);
 assert.equal(soul(catalog,'soul_reaper',10,'nearby').base,221);
 for(const n of [-1,11,2.5,'2',undefined,NaN])assert.equal(soul(catalog,'soul_reaper',n,'primary'),null);
 assert.equal(soul(catalog,'soul_reaper',2,undefined),null);
 assert.equal(soul(catalog,'soul_linker',2,'primary'),null);
 assert.equal(soul(catalog,'soul_reaper',2,'primary').dps,null);
});
