import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectOldMageDummy as project} from '../src/old-mage-dummy-projection.ts';
const base={job:'warlock',skill:'lightning',scene:{mode:'raid',primaryBoss:true,targetCount:4,targetsHit:2,duration:20,radius:1},panel:{matk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0},timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,dex:100,castHasteRatio:0,skillCastHasteRatio:0,buffCastHasteRatio:0,endlessMultiplier:1},advanced:false};
test('fixed direct spell uses scheduled and explicit model hits only',()=>{
 const r=project(base);assert.equal(r.assumption,'hypothetical static selected hits');assert.equal(r.schedule.aggregate.allDamage,579);assert.equal(r.schedule.ledger.length,3);assert.equal(r.schedule.aggregate.actualGameDps,null);
});
test('area respects selected hit count and dynamic contacts remain unknown',()=>{
 const area=project({...base,skill:'napalm',scene:{...base.scene,duration:2}});assert.equal(area.schedule.ledger.filter(e=>e.damage>0).length,2);assert.equal(area.schedule.ledger.filter(e=>e.status==='explicit-miss').length,2);
 const dynamic=project({...base,skill:'fire_wall'});assert.equal(dynamic.spatialUnknown,true);assert.equal(dynamic.schedule.aggregate.allDamage,null);
 const cold=project({...base,skill:'coldbolt',scene:{...base.scene,targetCount:1,targetsHit:1}});assert.ok(cold.schedule.aggregate.unknownEvents>0);assert.equal(cold.schedule.aggregate.allDamage,null);
 assert.equal(project({...base,job:'hunter'}),null);
});
