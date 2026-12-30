import {test} from 'node:test';import assert from 'node:assert/strict';
import {projectOldMerchantDummy as project} from '../src/old-merchant-dummy-projection.ts';
const input={skill:'zeny_rain',job:'merchant',scene:{mode:'raid',primaryBoss:true,targetCount:4,targetsHit:2,radius:1,duration:3},panel:{meleeAtk:0,rangedAtk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0},timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,endlessMultiplier:1},advanced:false};
test('merchant rain three modeled events with two selected targets; dynamic movement remains unknown',()=>{
 const r=project(input);assert.equal(r.schedule.ledger.filter(e=>e.damage>0).length,6);assert.ok(r.schedule.aggregate.allDamage>0);
 const move=project({...input,skill:'cart_rush'});assert.equal(move.spatialUnknown,true);assert.equal(move.schedule.aggregate.allDamage,null);
 assert.equal(project({...input,job:'hunter'}),null);
});
