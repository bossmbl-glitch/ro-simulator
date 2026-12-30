import {test} from 'node:test';import assert from 'node:assert/strict';
import {projectOldSpecialDummy as project,hasSpecialScheduledSkill as has} from '../src/old-special-dummy-projection.ts';
const b={job:'gunslinger',skill:'tracking',scene:{mode:'raid',primaryBoss:false,targetCount:3,targetsHit:2,radius:2,duration:3},panel:{meleeAtk:0,rangedAtk:0,matk:0,damageBonus:0,bossUndead:0,bossElite:0,areaSkillDmgPct:0,hybridDmgPct:0,skillBonusPct:0},timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,endlessMultiplier:1,dex:150,castHasteRatio:0,skillCastHasteRatio:0,buffCastHasteRatio:0},advanced:false};
test('fixed single and area with explicit fixed target-count assumption',()=>{
 const t=project(b);assert.equal(t.spatialUnknown,false);assert.equal(t.schedule.ledger.filter(e=>e.damage>0).length,1);assert.equal(t.schedule.ledger[0].target,'target:0');
 const a=project({...b,skill:'desperado'});assert.equal(a.spatialUnknown,false);assert.equal(a.schedule.ledger.filter(e=>e.damage>0).length,8);assert.equal(a.schedule.ledger.filter(e=>e.damage===0).length,4);
 const s=project({...b,job:'kagerou_rank3',skill:'kunai_explosion'});assert.equal(s.spatialUnknown,false);assert.ok(Math.abs(s.schedule.ledger[1].damage/s.schedule.ledger[0].damage-.8)<.01);assert.equal(s.schedule.ledger[2].damage,0);
});
test('dynamic receipts, conditions and ownership are not fabricated',()=>{
 for(const [job,skill] of [['ninja','kunai'],['ninja','flaming_petals'],['kagerou_rank3','spirit_charm'],['rebellion_rank3','hammer_of_god'],['soul_reaper','soul_explosion'],['soul_reaper','espa']]){
 const p=project({...b,job,skill});assert.equal(p.spatialUnknown,true,skill);assert.equal(p.schedule.aggregate.allDamage,null,skill);assert.equal(p.schedule.ledger.some(e=>e.damage>0),false,skill);
 }
 assert.equal(has('kagerou_rank3','shuriken'),true);
 assert.equal(project({...b,job:'ninja',skill:'tracking'}),null);
 assert.equal(project({...b,scene:{...b.scene,targetsHit:4}}),null);
});
