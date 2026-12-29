import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dummyCardIds,simulateTrainingDummy} from '../src/dummy-v2-engine.ts';
import {dummyV2Sources} from '../src/dummy-v2-report.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {HERO_BASE_CARD,cardAbilityText} from '../src/card-abilities.ts';
import {V2_COVERAGE_LIMITATIONS,V2_SHARED_MODEL_LIMITATIONS,V2_SOURCE_READY_CANDIDATES,v2CoverageEvidence} from '../src/effect-v2-coverage-limitations.ts';
const sha=path=>createHash('sha256').update(readFileSync(new URL(path,import.meta.url))).digest('hex');

test('coverage is one display-only row for each of exactly 39 modeled effects, excludes direct and derived pillarBurn',()=>{
 assert.equal(Object.keys(V2_COVERAGE_LIMITATIONS).length,39);
 assert.deepEqual(Object.fromEntries(Object.entries(V2_COVERAGE_LIMITATIONS).map(([effect,row])=>[effect,row.id])),dummyCardIds);
 assert.deepEqual(new Set(Object.keys(V2_COVERAGE_LIMITATIONS)),new Set(dummyV2Sources.filter(x=>x!=='direct'&&x!=='pillarBurn')));
 for(const [effect,row] of Object.entries(V2_COVERAGE_LIMITATIONS)){
  assert.ok(['source-gap','partial-model','scenario-assumption'].includes(row.severity),effect);
  assert.ok(row.modeled&&row.limits.length>0&&row.missingInputs.length>0&&row.branches,effect);
  assert.equal(Object.isFrozen(row),true);assert.equal(Object.isFrozen(row.limits),true);
 }
 assert.ok(V2_SHARED_MODEL_LIMITATIONS.some(x=>x.includes('英雄優先')&&x.includes('非遊戲疊卡')));
});
test('all 39 ×22 exact registry rank evidence plus 9 exact hero registrations; source text, params and hashes match repository',()=>{
 const baseline=sha('../src/data/hans-card-abilities.json'),expansion=sha('../src/data/hans-card-sets.json'),template=sha('../src/card-abilities.ts');
 const ordinary=Object.values(dummyCardIds);
 const heroes=Object.entries(HERO_BASE_CARD).filter(([,base])=>ordinary.includes(base)).map(([id])=>Number(id));
 assert.equal(heroes.length,9);
 for(const id of [...ordinary,...heroes])for(let level=1;level<=22;level++){
  const e=v2CoverageEvidence(id,level);
  assert.ok(e,id+':'+level);assert.equal(e.registrationId,id);assert.equal(e.level,level);assert.equal(e.canonicalId,HERO_BASE_CARD[id]??id);
  assert.deepEqual(e.params,cardAbilities[id].levels[level-1]);assert.equal(e.description,cardAbilityText(id,level));assert.equal(e.provenance.numericReference,baseline);
  assert.equal(e.provenance.descriptionSourceSha,e.finding.source==='expansion'?expansion:template);
  assert.equal(e.provenance.runtimeVerified,false);assert.equal(e.hero,heroes.includes(id));assert.ok(Object.isFrozen(e.params));
 }
 assert.equal(v2CoverageEvidence(4374,0),undefined);
 assert.equal(v2CoverageEvidence(6_004_374,1),undefined);
 assert.equal(v2CoverageEvidence(999999,6),undefined);
 assert.notDeepEqual(v2CoverageEvidence(4972,6).params,v2CoverageEvidence(4374,6).params,'hero parameters cannot fallback');
});
test('explicit nine newer branches and common-source limitation, not alleged game versions',()=>{
 const actual=Object.entries(V2_COVERAGE_LIMITATIONS).filter(([,v])=>v.branchChanges).map(([k])=>k);
 assert.deepEqual(new Set(actual),new Set(['ifrit','firework','volley','scythe','pillar','solstice','nightmare','sandWolves','hatch']));
 assert.ok(V2_SHARED_MODEL_LIMITATIONS.some(x=>x.includes('同一登錄參數')&&x.includes('不代表已驗證')));
 assert.ok(V2_COVERAGE_LIMITATIONS.energyLink.limits.some(x=>x.includes('菁英')&&x.includes('排序')));
 assert.ok(V2_COVERAGE_LIMITATIONS.pillar.limits.some(x=>x.includes('範圍技能')&&x.includes('AoE')));
 assert.ok(V2_COVERAGE_LIMITATIONS.areaBurn.limits.some(x=>x.includes('AoE')));
 assert.ok(V2_COVERAGE_LIMITATIONS.guardReflect.limits.some(x=>x.includes('同一個攻擊者')));
 assert.ok(V2_COVERAGE_LIMITATIONS.volley.limits.some(x=>x.includes('killAdd/maxB')));
 assert.ok(V2_COVERAGE_LIMITATIONS.frozenDebt.limits.some(x=>x.includes('不重疊')));
 for(const c of V2_SOURCE_READY_CANDIDATES)for(const effect of c.effects)assert.ok(V2_COVERAGE_LIMITATIONS[effect]);
});
test('evidence lookup does not mutate registry or frozen V2 model outputs',()=>{
 const abilities=[{effect:'energyLink',params:{...cardAbilities[4374].levels[5]},level:6,hero:false},{effect:'pillar',params:{...cardAbilities[4487].levels[5]},level:6,hero:false}];
 const scene={duration:20,gap:.5,targetCount:4,targetsHit:3,radius:2,hurtGap:0,crit:100,critMultiplier:2,dotBonus:10,hpBonus:20,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:true,rawGearCardFlee:0,playerMaxHp:1000,catalogIds:[4374,4487],direct:(_target,crit)=>crit?200:100,abilities,newer:true};
 const baseline=simulateTrainingDummy(scene),priorParams=JSON.stringify(cardAbilities[4487].levels[5]);
 const evidence=v2CoverageEvidence(4487,6);
 assert.ok(evidence);assert.throws(()=>{evidence.params.pct=123;},TypeError);
 assert.equal(JSON.stringify(cardAbilities[4487].levels[5]),priorParams);
 assert.deepEqual(simulateTrainingDummy(scene),baseline);
});
