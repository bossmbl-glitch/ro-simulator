import test from 'node:test';import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {buildHistoricalRoleCandidateTimeline} from '../src/historical-role-candidate-timeline.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {sharedRoleEventLedger} from '../src/shared-role-event-ledger.ts';
const common={catalog,talentCatalog:null,packedTalent:'',gearSkillDamage:[],scene:{mode:'expedition',primaryBoss:false,targetCount:2,targetsHit:2,radius:1,duration:20},panel:{meleeAtk:100,rangedAtk:100,matk:100,damageBonus:0,bossUndead:0,bossElite:0,areaSkillDmgPct:0,hybridDmgPct:0},timing:{hastePct:0,dex:100,castHasteRatio:0,projectileSpeedMultiplier:1},advanced:false,initialRollingStacks:0,crossSkillTieOrder:'rolling-first',timingEffects:'not-verified'};
const run=(job,observedLearnedSkillIds,extra={})=>buildHistoricalRoleCandidateTimeline({...common,job,observedLearnedSkillIds,...extra});
test('one candidate window across actual learned cutter/fan/ripper, no aggregate stacking; native operands preserved',()=>{
 const r=run('guillotine_cross',['rolling_cutter','cross_ripper_slasher','fan_of_knives']);
 assert.ok(r);assert.equal(r.completeConfiguration,false);assert.equal(r.canReplayAsCompleteGame,false);assert.deepEqual(r.simultaneousCastCandidates[0].skillIds,['rolling_cutter','cross_ripper_slasher','fan_of_knives']);
 assert.ok(r.blockers.includes('global-cast-arbitration-unverified'));assert.ok(r.blockers.includes('card-buff-cooldown-cast-effects-unverified'));
 const casts=r.events.filter(e=>e.kind==='cast');
 assert.deepEqual(casts.filter(e=>e.skillId==='rolling_cutter').map(e=>e.time),[.4,4.4,8.4,12.4,16.4]);
 assert.equal(casts.filter(e=>e.skillId==='cross_ripper_slasher').length,3);
 const hits=r.events.filter(e=>e.kind==='contact');
 assert.ok(hits.every(e=>e.operand&&e.preCardDamage>0&&!e.critical));
 assert.ok(hits.every(e=>e.time>=0&&e.time<r.duration));
 assert.ok(r.events.every((e,n)=>n===0||e.time>=r.events[n-1].time));assert.equal(new Set(r.events.map(e=>e.id)).size,r.events.length);
 const ripper=hits.find(e=>e.skillId==='cross_ripper_slasher');assert.equal(ripper.operand.factors.skillCondition,1.12);
 assert.ok(!r.events.some(e=>e.skillId==='cross_impact'));
 const input={basis:'pre-card-model',modelVersion:'0.28.31-candidate',duration:r.duration,targetCount:2,radius:1,hurtGap:0,crit:0,critMultiplier:1,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:100,catalogIds:[],abilities:[],events:r.events};
 const report=sharedRoleEventLedger(input,[]);assert.equal(report.ledger.events.length,hits.length);
 assert.ok(report.ledger.events.every(e=>e.formula?.trace));assert.equal(report.all.dps,null);
 assert.deepEqual(JSON.parse(JSON.stringify(r)),r);
});
test('five families emit actual nominal native candidate contact factors for same shared window',()=>{
 const cases=[['knight',['bash','pierce']],['mage',['firebolt','soul_strike']],['hunter',['double_strafe','blitz_beat']],['blacksmith',['mammonite','cart_revolution']],['priest',['holy_light','magnus_exorcismus']]];
 for(const [job,skills] of cases){const r=run(job,skills);assert.ok(r,job);assert.ok(r.events.some(e=>e.kind==='contact'),job);assert.ok(r.events.filter(e=>e.kind==='contact').every(e=>e.operand),job);assert.equal(r.completeConfiguration,false);}
});
test('unresolved spin/ripper tie or dynamic target sources stay out of positive candidate contacts',()=>{
 const r=run('guillotine_cross',['rolling_cutter','cross_ripper_slasher','venom_knife','basic_attack'],{crossSkillTieOrder:null});
 assert.ok(r.events.some(e=>e.skillId==='rolling_cutter'));
 assert.ok(!r.events.some(e=>e.skillId==='cross_ripper_slasher'));
 assert.ok(!r.events.some(e=>e.skillId==='venom_knife'||e.skillId==='basic_attack'));
 assert.ok(r.skills.some(s=>s.skillId==='cross_ripper_slasher'&&s.status==='unsupported-or-dynamic'));
 const m=run('mage',['fire_wall','firebolt']);assert.ok(!m.events.some(e=>e.skillId==='fire_wall'));assert.ok(m.events.some(e=>e.skillId==='firebolt'));
 const a=run('mage',['firebolt'],{catalog:{...catalog,source:{...catalog.source,version:'0.38.0'}}});assert.equal(a,null);
});

test('full archive owner skill inventory uses hypothetical learning solely for coverage audit',()=>{
 const rows=[];
 for(const j of catalog.jobs){
  const r=run(j.id,j.skills);
  assert.ok(r,j.id);
  rows.push(...r.skills.filter(s=>j.skills.includes(s.skillId)));
  assert.equal(r.completeConfiguration,false);
 }
 const counts={};for(const r of rows)counts[r.status]=(counts[r.status]??0)+1;
 assert.equal(rows.length,246);
 assert.deepEqual(counts,{'candidate-native-schedule':74,'unsupported-or-dynamic':128,'non-damage-reference':44});
 assert.equal(rows.filter(r=>r.nativeContactCandidates>0).length,74);
});

test('native candidate contacts exercise the same shared card timer once, not one fresh ICD per skill',()=>{
 const r=run('guillotine_cross',['rolling_cutter','cross_ripper_slasher','fan_of_knives']);
 const card={effect:'areaBurn',level:1,hero:false,params:cardAbilities[4330].levels[0]};
 const input={basis:r.basis,modelVersion:r.modelVersion,duration:r.duration,targetCount:2,radius:1,hurtGap:0,crit:0,critMultiplier:1,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:100,catalogIds:[4330],abilities:[card],events:r.events};
 const combined=sharedRoleEventLedger(input,[]);
 // Counterfactual only: incorrect implementation would reset card state
 // on each skill. Verify the real shared run does NOT produce that count.
 const resetCount=r.activeSkillIds.reduce((n,skill)=>n+sharedRoleEventLedger({...input,events:r.events.filter(e=>e.skillId===skill)},[]).report.areaBurn.activations,0);
 assert.ok(combined.report.areaBurn.activations>0);
 assert.ok(combined.report.areaBurn.activations<resetCount);
 assert.equal(combined.all.dps,null);
 assert.equal(combined.ledger.events.filter(e=>e.effectId==='card:4330').length,combined.report.areaBurn.hits);
});

test('six existing same-source summons produce direct-only single-target candidates, never advance card hit counters',()=>{
 const scene={...common.scene,targetCount:1,targetsHit:1};
 const cases=[['alchemist','call_homunculus'],['alchemist','summon_flora'],['mechanic','silver_sniper'],['kagerou_rank3','shadow_warrior'],['genetic','hells_plant'],['ranger','warg_strike']];
 for(const [job,skill] of cases){
  const r=run(job,[skill],{scene});
  assert.equal(r.skills.find(s=>s.skillId===skill).status,'candidate-direct-only',skill);
  const hits=r.events.filter(e=>e.kind==='contact');assert.ok(hits.length,skill);
  assert.ok(hits.every(e=>e.operand&&e.cardHitHookEligibility==='unknown'),skill);
  assert.ok(r.blockers.includes('summon-card-hit-hook-eligibility-unverified'));
  assert.equal(r.canReplayAsCompleteGame,false);
  const card={effect:'areaBurn',level:1,hero:false,params:cardAbilities[4330].levels[0]};
  const result=sharedRoleEventLedger({basis:r.basis,modelVersion:r.modelVersion,duration:r.duration,targetCount:1,radius:1,hurtGap:0,crit:0,critMultiplier:1,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:100,catalogIds:[4330],abilities:[card],events:r.events},[]);
  assert.equal(result.report.direct.hits,hits.length);
  assert.equal(result.report.areaBurn.activations,0);
  assert.equal(result.report.areaBurn.damage,0);
  assert.equal(result.unresolvedCardHookEventIds.length,hits.length);
  assert.ok(result.ledger.effects.some(e=>e.effectId==='role:unknown-native-hit-hook'&&e.status==='unknown'));
  assert.equal(result.all.dps,null);
  assert.ok(result.ledger.events.every(e=>e.formula?.trace));
  assert.ok(!run(job,[skill]).events.some(e=>e.skillId===skill),'no multi-target assumption');
 }
});
