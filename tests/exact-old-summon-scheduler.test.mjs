import {test} from 'node:test';import assert from 'node:assert/strict';
import {scheduleExactOldSummon as schedule,OLD_SUMMON_SOURCE as source} from '../src/exact-old-summon-scheduler.ts';
const base={version:'0.28.31',mainSha:source.mainSha,soulSha:source.soulSha,skill:'call_homunculus',job:'alchemist',level:1,mode:'expedition',duration:19,timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,endlessMultiplier:1},modifiers:{countBonus:0,durationRatio:0,homunHasteRatio:0},panel:{meleeAtk:0,rangedAtk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0},targets:[{id:'x',category:'normal',undead:false,primary:true}],casts:[],checks:[],contactMode:'hypothetical-single-static-dummy',scenario:'unmodified-direct-midpoint',cb:1,advanced:false};
const present=(check,extra={})=>({cast:1,unit:1,check,selection:'target',targetId:'x',aliveAtImpact:true,conditionMultiplier:1,...extra});
test('homunculus static hypothesis explicitly non-observed; haste changes summon attack interval, not cd',()=>{
 const r=schedule(base);assert.equal(r.ledger.length,18);assert.ok(r.ledger.every(x=>x.hypothetical));assert.equal(Math.round(r.ledger[0].time*100),92);assert.equal(r.aggregate.actualGameDps,null);assert.equal(r.definition.cd,26);
 const h=schedule({...base,modifiers:{...base.modifiers,homunHasteRatio:1}});assert.ok(h.ledger.length>r.ledger.length);assert.equal(h.definition.cd,26);assert.equal(h.definition.every,.5);
});
test('silversniper last scheduled check can hit after life; flora uses area and max melee/ranged',()=>{
 const r=schedule({...base,job:'mechanic',skill:'silver_sniper',duration:12});assert.equal(r.ledger.length,13);assert.equal(Math.round(r.ledger.at(-1).time*100),1060);assert.ok(r.ledger.at(-1).time>r.nominalCasts[0].release+r.definition.life);
 const flora={...base,skill:'summon_flora',duration:2,panel:{...base.panel,meleeAtk:0,rangedAtk:100}};
 const n=schedule(flora);assert.ok(n.aggregate.allDamage>0);assert.equal(schedule({...flora,panel:{...flora.panel,areaSkillDmgPct:undefined}}).aggregate.allDamage,null);
});
test('no target retries .2; target death at impact is zero; incomplete next selection leaves total unknown',()=>{
 const r=schedule({...base,duration:2.5,contactMode:'explicit-receipts',casts:[{cast:1,released:true}],checks:[{cast:1,unit:1,check:1,selection:'no-target'},present(2,{aliveAtImpact:false}),present(3)]});
 assert.equal(r.ledger[0].status,'explicit-no-target');assert.equal(r.ledger[1].status,'target-dead');assert.equal(Math.round(r.ledger[1].time*100),112);assert.equal(Math.round(r.ledger[2].time*100),212);assert.equal(r.aggregate.allDamage,r.ledger[2].damage);
 const missing=schedule({...base,duration:2.5,contactMode:'explicit-receipts',casts:[{cast:1,released:true}],checks:[present(1)]});assert.equal(missing.aggregate.allDamage,null);
});
test('shadow fractional count ceiling, crit buff at release, no crit invented',()=>{
 const r=schedule({...base,job:'kagerou_rank3',skill:'shadow_warrior',modifiers:{...base.modifiers,countBonus:.2,durationRatio:.5},duration:2});assert.equal(r.ledger.length,4);assert.deepEqual(r.ledger.map(x=>Math.round(x.time*100)),[52,68,84,100]);assert.deepEqual(r.shadowCritBuff,{chancePct:10,duration:12,appliedAtRelease:true,includedInNormalMidpoint:false});
});
test('warg area splash requires explicit contact, counts two checks in ideal static, missing/wrong sources rejected',()=>{
 const b={...base,job:'ranger',skill:'warg_strike',duration:2,mode:'raid',contactMode:'explicit-receipts',targets:[...base.targets,{id:'y',category:'boss',undead:false,primary:false}],casts:[{cast:1,released:true}]};
 const r=schedule({...b,checks:[present(1,{splash:[{targetId:'y',hit:true,conditionMultiplier:1}]}),present(2,{splash:[{targetId:'y',hit:false,conditionMultiplier:1}]})]});
 assert.equal(r.ledger.length,4);assert.equal(r.aggregate.unknownEvents,0);assert.equal(r.ledger[3].damage,0);
 assert.equal(schedule({...b,checks:[present(1),present(2)]}).aggregate.allDamage,null);
 assert.equal(schedule({...base,skill:'warg_strike',job:'ranger',duration:2}).ledger.length,2);
 assert.equal(schedule({...base,version:'0.28.42'}),null);assert.equal(schedule({...base,skill:'warg_strike'}),null);
 assert.equal(schedule({...base,contactMode:'explicit-receipts',casts:[{cast:1,released:true}],checks:[present(2)]}),null);
});
