import test from 'node:test';import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {historicalSkillStatusRules,resolveHistoricalSkillStatusWindows as resolve,frozenStatusDescriptionReference} from '../src/historical-skill-status-reference.ts';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
const p={catalog,talentCatalog:null,packedTalent:'',gearSkillDamage:[],duration:20,completeTargetStatusHistoryConfirmed:true,otherExternalTargetStatusNeutralConfirmed:true,targets:[{id:'a',category:'normal'},{id:'b',category:'normal'},{id:'c',category:'normal'},{id:'d',category:'boss'}]};
const app=(skillId,type,patch={})=>({id:'s',activationId:'cast',skillId,type,at:1,targetIds:['a'],applicationConfirmed:true,evidenceReference:'synthetic receipt',...patch});
const query=(skillId,at,targetId='a',id='hit'+at+targetId)=>({id,skillId,at,targetId,statusBasis:'before-hit-unapplied',evidenceReference:'synthetic before-hit reference'});
const run=(job,observedLearnedSkillIds,applications,queries,patch={})=>resolve({...p,job,observedLearnedSkillIds,applications,queries,...patch});
test('exact source mark windows are per target, expiry and same-time event order remain unknown',()=>{
 const r=run('ranger',['detecting','aimed_bolt'],[app('detecting','incoming-mark')],[query('aimed_bolt',.5),query('aimed_bolt',1),query('aimed_bolt',2),query('aimed_bolt',2,'b'),query('aimed_bolt',7),query('aimed_bolt',8)]);
 assert.ok(r);assert.deepEqual(r.results.map(x=>x.incomingMarkFactor),[1,null,1.2,1,null,1]);assert.deepEqual(r.results[2].activeSourceIds,['s']);assert.equal(r.damageApplied,false);
 assert.equal(run('ranger',['detecting','aimed_bolt'],[app('detecting','incoming-mark',{targetIds:['a','b','c','d']})],[]),null);
});
test('unknown history, overlapping application and version mismatch do not assume bonus',()=>{
 const applications=[app('detecting','incoming-mark'),app('detecting','incoming-mark',{id:'t',at:2,activationId:'cast2'})];
 const r=run('ranger',['detecting','aimed_bolt'],applications,[query('aimed_bolt',3)]);assert.equal(r.results[0].incomingMarkFactor,null);assert.match(r.results[0].unresolved,/Overlapping/);
 const a=run('ranger',['detecting','aimed_bolt'],[],[query('aimed_bolt',3)],{completeTargetStatusHistoryConfirmed:false});assert.equal(a.results[0].incomingMarkFactor,null);assert.equal(a.results[0].stunned,null);
 const b=run('ranger',['detecting','aimed_bolt'],[],[query('aimed_bolt',3)],{otherExternalTargetStatusNeutralConfirmed:false});assert.equal(b.results[0].incomingMarkFactor,null);
 assert.equal(run('ranger',['detecting'],[],[],{catalog:{...catalog,source:{...catalog.source,version:'0.38.0'}}}),null);
});
test('only supplied freeze and curse windows qualify for exact conditional multipliers',()=>{
 const r=run('warlock',['frost_misty','jack_frost'],[app('frost_misty','freeze')],[query('jack_frost',1.5),query('jack_frost',4)]);assert.deepEqual(r.results.map(x=>x.skillConditionalFactor),[2,1]);
 assert.equal(run('warlock',['frost_misty','jack_frost'],[app('frost_misty','freeze',{targetIds:['d']})],[]),null);
 const s=run('soul_reaper',['soul_curse','espa','curse_explosion'],[app('soul_curse','incoming-mark')],[query('espa',2),query('curse_explosion',2,'a','other')]);assert.deepEqual(s.results.map(x=>x.skillConditionalFactor),[1.3,1.6]);assert.deepEqual(s.results.map(x=>x.incomingMarkFactor),[1.15,1.15]);
});
test('all 12 exact source rules and zeny target scope; no support direct damage',()=>{
 const cases=[['hunter','detecting'],['arch_bishop','oratio'],['soul_reaper','soul_curse'],['alchemist','acid_terror'],['genetic','acid_demonstration'],['priest','benedictio'],['kagerou_rank3','cross_slash'],['rebellion_rank3','crimson_marker'],['merchant','zeny_rain'],['warlock','frost_misty'],['wizard','frost_nova'],['mechanic','cold_slower']];
 for(const [job,skill] of cases){const r=historicalSkillStatusRules(catalog,job,skill);assert.ok(r,skill);assert.ok(r.every(x=>x.actualDamage===null));}
 const r=run('merchant',['zeny_rain','mammonite'],[app('zeny_rain','zeny-mark',{targetIds:['a','d']})],[query('mammonite',2),query('mammonite',2,'d')]);assert.deepEqual(r.results.map(x=>x.zenyFactor),[1.5,1.3]);
});
test('0.38 snapshot reference explicitly preserves old skill source',()=>{
 const index=JSON.parse(readFileSync(new URL('../public/data/game-releases/index.json',import.meta.url)));
 const snap=index.snapshots.find(x=>x.version==='0.38.0'),bundle=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/game-releases/'+snap.packs.profession.file,import.meta.url))));
 // Pack envelope shape is verified by existing archive loader tests.
 const ref=frozenStatusDescriptionReference(snap,bundle.files??bundle);
 assert.ok(ref);assert.equal(ref.skillSourceVersion,'0.28.31');assert.equal(ref.checkpointVersion,'0.38.0');assert.equal(ref.runtimeVerified,false);
 assert.ok(ref.rules.some(r=>r.kind==='support'&&r.duration===6&&r.incomingIncrease===.2));
});
