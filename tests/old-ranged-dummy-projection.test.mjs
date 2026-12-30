import {test} from 'node:test';import assert from 'node:assert/strict';
import {projectOldRangedDummy as project} from '../src/old-ranged-dummy-projection.ts';
const input={skill:'double_strafe',job:'hunter',scene:{mode:'raid',primaryBoss:true,targetCount:4,targetsHit:2,radius:1,duration:3},panel:{rangedAtk:0,matk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0,hybridDmgPct:0},timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,dex:100,castHasteRatio:0,skillCastHasteRatio:0,buffCastHasteRatio:0,endlessMultiplier:1,projectileSpeedMultiplier:1,skillProjectileSpeedRatio:0},advanced:false};
test('hunter direct cast and selected area targets',()=>{
 const r=project(input);assert.equal(r.schedule.ledger.length,2);assert.ok(r.schedule.aggregate.allDamage>0);
 const area=project({...input,skill:'arrow_shower'});assert.equal(area.schedule.ledger.filter(e=>e.damage>0).length,4);
 const trap=project({...input,skill:'claymore_trap'});assert.equal(trap.spatialUnknown,true);assert.equal(trap.schedule.aggregate.allDamage,null);
});
