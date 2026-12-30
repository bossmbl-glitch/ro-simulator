import {test} from 'node:test';import assert from 'node:assert/strict';
import {projectOldMeleeDummy as project,hasMeleeScheduledSkill as supports} from '../src/old-melee-dummy-projection.ts';
const b={skill:'sonic_blow',job:'guillotine_cross',scene:{mode:'raid',primaryBoss:true,targetCount:4,targetsHit:2,radius:1,duration:1},panel:{meleeAtk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0},timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,endlessMultiplier:1},advanced:false};
test('eight separately scheduled sonic hits, selected area hits, zero cross-ripper stacks',()=>{
 const r=project(b);assert.equal(r.schedule.ledger.length,8);assert.ok(r.schedule.aggregate.allDamage>0);
 const fan=project({...b,skill:'fan_of_knives'});assert.equal(fan.schedule.ledger.filter(e=>e.damage>0).length,4);
 const ripper=project({...b,skill:'cross_ripper_slasher'});assert.equal(ripper.rollingStacks,0);assert.equal(ripper.schedule.ledger.filter(e=>e.damage>0).length,8);assert.deepEqual(ripper.schedule.stackTransitions,[{cast:1,stacksBefore:0,consumed:0,stacksAfter:0}]);
 assert.equal(supports('hunter','sonic_blow'),false);assert.equal(project({...b,job:'hunter'}),null);
});
