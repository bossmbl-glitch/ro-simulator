import test from 'node:test';import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {HISTORICAL_NATIVE_ROLE_SOURCE as source} from '../src/historical-native-source.ts';
import {historicalBasicAttackReference} from '../src/historical-native-timing.ts';
import {buildHistoricalRoleCandidateTimeline} from '../src/historical-role-candidate-timeline.ts';
const base={catalog,job:'mage',talentCatalog:null,packedTalent:'',gearSkillDamage:[],observedLearnedSkillIds:['firebolt','soul_strike'],scene:{mode:'expedition',primaryBoss:false,targetCount:1,targetsHit:1,radius:1,duration:20},panel:{meleeAtk:100,rangedAtk:100,matk:100,damageBonus:0,bossUndead:0,bossElite:0,areaSkillDmgPct:0,hybridDmgPct:0},timing:{hastePct:0,dex:0,castHasteRatio:0,projectileSpeedMultiplier:1},advanced:false,initialRollingStacks:0,crossSkillTieOrder:null,timingEffects:'not-verified'};
const row={job:'mage',skillId:'firebolt',version:source.version,sourceSha:source.mainSha,basis:'resolved-historical-static-timing',evidenceReference:'explicit synthetic same-source static timing operands',skillCooldownHastePct:50,buffHastePct:0,skillCastHasteRatio:.5,buffCastHasteRatio:0,skillProjectileSpeedRatio:0,endlessMultiplier:1};
test('per-skill resolved exact old timing changes only named skill cast and cooldown; no invented crit/other skill clock',()=>{
 const baseline=buildHistoricalRoleCandidateTimeline(base),candidate=buildHistoricalRoleCandidateTimeline({...base,resolvedSkillTiming:[row],timingEffects:'explicit-resolved-static-effects'});
 const times=(r,skill)=>r.events.filter(e=>e.kind==='cast'&&e.skillId===skill).map(e=>e.time);
 assert.equal(times(baseline,'firebolt')[0],2.3);assert.ok(Math.abs(times(candidate,'firebolt')[0]-(.4+1.9/1.5))<1e-8);
 assert.ok(Math.abs(times(candidate,'firebolt')[1]-times(candidate,'firebolt')[0]-(6/1.5+1.9/1.5))<1e-8);
 assert.deepEqual(times(baseline,'soul_strike'),times(candidate,'soul_strike'));
 assert.equal(candidate.completeConfiguration,false);
 assert.ok(candidate.blockers.includes('global-cast-arbitration-unverified'));assert.ok(candidate.events.filter(e=>e.kind==='contact').every(e=>!e.critical));
 assert.equal(buildHistoricalRoleCandidateTimeline({...base,resolvedSkillTiming:[{...row,version:'0.38.0'}]}),null);
 assert.equal(buildHistoricalRoleCandidateTimeline({...base,resolvedSkillTiming:[{...row,skillId:'rolling_cutter'}]}),null);
});
test('same-source basic job factor remains reference without weapon/cadence/damage',()=>{
 assert.deepEqual(historicalBasicAttackReference('gunslinger').knownJobBasicFactors,[{skillId:'atk_gun',jobFactor:3}]);
 assert.deepEqual(historicalBasicAttackReference('rebellion_rank3').knownJobBasicFactors,[{skillId:'atk_gun',jobFactor:1.5}]);
 const assassin=historicalBasicAttackReference('guillotine_cross');
 assert.deepEqual(assassin.knownJobBasicFactors,[]);
 for(const x of [assassin,historicalBasicAttackReference('gunslinger')]){assert.equal(x.weaponPower,null);assert.equal(x.attackPeriod,null);assert.equal(x.damage,null);assert.equal(x.complete,false);}
});
