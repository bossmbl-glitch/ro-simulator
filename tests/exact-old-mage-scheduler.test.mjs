import {test} from 'node:test';import assert from 'node:assert/strict';
import {scheduleExactOldMage as schedule,exactOldMageTiming as timing,OLD_MAGE_SCHEDULER_SOURCE as source} from '../src/exact-old-mage-scheduler.ts';
const base={version:'0.28.31',mainSha:source.mainSha,soulSha:source.soulSha,skill:'lightning',job:'warlock',level:1,mode:'raid',duration:20,timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,dex:100,castHasteRatio:0,skillCastHasteRatio:0,buffCastHasteRatio:0,endlessMultiplier:1},panel:{matk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0},targets:[{id:'boss',category:'boss',undead:false,role:'primary'}],scenario:'unmodified-direct-midpoint',cb:1,advanced:false,casts:[],receipts:[]};
const cast=n=>({cast:n,released:true});
const hit=(cast,slot,targetId='boss',extra={})=>({cast,slot,targetId,outcome:'hit',conditionMultiplier:1,...extra});
test('source cast time + normalized cooldown and actual explicit boss/raid damage',()=>{
 const r=schedule({...base,casts:[cast(1),cast(2),cast(3)],receipts:[hit(1,1),hit(2,1),hit(3,1)]});
 assert.deepEqual(r.nominalCasts.map(x=>Math.round(x.release*100)/100),[.4,7.4,14.4]);assert.deepEqual(r.ledger.map(x=>Math.round(x.time*100)/100),[.95,7.95,14.95]);
 assert.equal(r.ledger[0].damage,193);assert.equal(r.aggregate.allDamage,579);assert.equal(r.aggregate.nominalAllDps,579/20);assert.equal(r.aggregate.actualGameDps,null);
 const missing=schedule({...base,casts:[cast(1)],receipts:[hit(1,1)]});assert.equal(missing.aggregate.unknownEvents,2);assert.equal(missing.aggregate.allDamage,null);assert.equal(missing.aggregate.knownDamage,193);
 const solo=schedule({...base,mode:'expedition',casts:[cast(1)],receipts:[hit(1,1)]});assert.notEqual(solo.ledger[0].damage,r.ledger[0].damage);
});
test('haste and cast formula do not confuse delay with cooldown',()=>{
 const t={...base.timing,hastePct:50,skillCooldownHastePct:25,buffHastePct:25,dex:50,castHasteRatio:.25,skillCastHasteRatio:.25,buffCastHasteRatio:.5};
 assert.deepEqual(timing('lightning',t),{cast:.55,cooldown:3.5,firstReady:.4,cycle:4.05});
 assert.equal(timing('firebolt',{...t,dex:0}).cast,.95);assert.equal(timing('sight',t).cycle,15);
});
test('Cold Bolt explicit separate target at same moment; Soul Strike three stages no all-hit assumption',()=>{
 const targets=[...base.targets,{id:'other',category:'normal',undead:false,role:'nearby'}],c=schedule({...base,targets,skill:'coldbolt',duration:2,casts:[cast(1)],receipts:[hit(1,1),hit(1,2,'other')]});
 assert.equal(c.ledger.length,2);assert.equal(c.ledger[0].time,c.ledger[1].time);assert.equal(c.aggregate.unknownEvents,0);assert.ok(c.aggregate.knownDamage>0);
 assert.equal(schedule({...base,targets,skill:'coldbolt',duration:2,casts:[cast(1)],receipts:[hit(1,1),hit(1,2)]}),null);
 const soul=schedule({...base,skill:'soul_strike',duration:2,casts:[cast(1)],receipts:[hit(1,1),hit(1,3,'boss',{outcome:'miss'})]});
 assert.deepEqual(soul.ledger.map(x=>x.status),['hit-estimate','unknown','explicit-miss']);assert.equal(soul.aggregate.allDamage,null);
});
test('thunderstorm area and dynamic fire wall/sight no invented contacts',()=>{
 const thunder=schedule({...base,skill:'thunderstorm',duration:3,casts:[cast(1)],receipts:[hit(1,1)]});
 assert.ok(thunder.ledger.length>1);assert.equal(thunder.aggregate.knownDamage,thunder.ledger[0].damage);assert.equal(thunder.aggregate.allDamage,null);
 const wall=schedule({...base,skill:'fire_wall',duration:4,casts:[cast(1)],receipts:[hit(1,1,'boss',{time:2})]});
 assert.equal(wall.ledger.length,2);assert.equal(wall.aggregate.allDamage,null);
 const sight=schedule({...base,skill:'sight',duration:5,casts:[{...cast(1),contactsComplete:true}],receipts:[hit(1,1,'boss',{time:1}),hit(1,2,'boss',{time:1.6})]});
 assert.equal(sight.aggregate.unknownEvents,0);assert.equal(sight.ledger.length,2);
 assert.equal(schedule({...base,skill:'sight',duration:5,casts:[cast(1)],receipts:[hit(1,1,'boss',{time:1}),hit(1,2,'boss',{time:1.3})]}),null);
});
test('version, duplicate receipt, beyond battle, wrong slot, missing panel rejected or unknown',()=>{
 for(const override of [{version:'0.28.42'},{casts:[cast(1)],receipts:[hit(1,1),hit(1,1)]},{casts:[cast(1)],receipts:[hit(1,2)]},{duration:.5,casts:[cast(1)],receipts:[hit(1,1)]}])assert.equal(schedule({...base,...override}),null);
 const unknown=schedule({...base,panel:{...base.panel,bossElite:undefined},casts:[cast(1)],receipts:[hit(1,1)]});assert.equal(unknown.ledger[0].damage,null);
});
