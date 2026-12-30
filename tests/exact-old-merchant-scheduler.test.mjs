import {test} from 'node:test';import assert from 'node:assert/strict';
import {scheduleExactOldMerchant as schedule,OLD_MERCHANT_SOURCE as source,exactOldMerchantDefinition as def} from '../src/exact-old-merchant-scheduler.ts';
import {scheduleExactOldMerchantSummon as summon} from '../src/exact-old-merchant-summons.ts';
const base={version:'0.28.31',mainSha:source.mainSha,soulSha:source.soulSha,skill:'mammonite',job:'merchant',level:1,mode:'expedition',duration:2,timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,endlessMultiplier:1},panel:{meleeAtk:0,rangedAtk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0},targets:[{id:'a',category:'normal',undead:false,primary:true}],scenario:'unmodified-direct-midpoint',cb:1,advanced:false,casts:[{cast:1,released:true}],receipts:[]};
const hit=(slot,targetId='a',extra={})=>({cast:1,slot,targetId,outcome:'hit',markPct:0,zenyMarked:false,conditionMultiplier:1,...extra});
test('Mammonite zeny normal 1.5 / boss 1.3, no automatic prior marks',()=>{
 const n=schedule({...base,receipts:[hit(1)]});const z=schedule({...base,receipts:[hit(1,'a',{zenyMarked:true})]});assert.ok(Math.abs(z.aggregate.allDamage-1.5*n.aggregate.allDamage)<=1);
 const boss={...base,mode:'raid',targets:[{...base.targets[0],category:'boss'}]};const b=schedule({...boss,receipts:[hit(1)]}),bz=schedule({...boss,receipts:[hit(1,'a',{zenyMarked:true})]});assert.ok(Math.abs(bz.aggregate.allDamage-1.3*b.aggregate.allDamage)<=1);
 assert.equal(schedule({...base,receipts:[hit(1,'a',{zenyMarked:undefined})]}),null);
});
test('vending has extra unscaled 2 seconds; zeny rain 3 pulses with explicit marks',()=>{
 const v=schedule({...base,skill:'vending',duration:12,timing:{...base.timing,hastePct:100},receipts:[hit(1)]});assert.equal(v.timing.cooldown,11);assert.ok(Math.abs(v.nominalCasts[1].release-11.4)<1e-6);assert.equal(v.ledger[0].time,2.4);
 const z=schedule({...base,skill:'zeny_rain',receipts:[hit(1),hit(2),hit(3)]});assert.deepEqual(z.ledger.map(x=>Math.round(x.time*100)),[70,125,180]);assert.ok(z.ledger[0].postHitStatus.includes('10s'));assert.equal(z.aggregate.unknownEvents,0);
});
test('axe boomerang outbound-return same target distinct contacts; cart rush only one target event',()=>{
 const r=schedule({...base,skill:'axe_boomerang',job:'blacksmith',receipts:[hit(1,'a',{time:.8}),hit(2,'a',{time:1.2})],casts:[{cast:1,released:true,contactsComplete:true}]});assert.deepEqual(r.ledger.map(x=>x.part),['outbound','return']);assert.equal(r.aggregate.unknownEvents,0);
 assert.equal(schedule({...base,skill:'axe_boomerang',job:'blacksmith',receipts:[hit(1,'a',{time:1.2})]}),null);
 const cart={...base,skill:'cart_rush',receipts:[hit(1,'a',{time:.5})]};assert.equal(schedule(cart).aggregate.allDamage,null);assert.equal(schedule({...cart,receipts:[...cart.receipts,...cart.receipts]}),null);
});
test('acid and demonstration preserve prior marks and independent zones; no poison inferred',()=>{
 const a=schedule({...base,skill:'acid_demonstration',job:'genetic',receipts:[hit(1),hit(2,'a',{markPct:10}),hit(3,'a',{markPct:10}),hit(4,'a',{markPct:10}),hit(5,'a',{markPct:10})]});assert.equal(a.ledger.length,5);assert.ok(a.ledger[1].damage>a.ledger[0].damage);assert.equal(a.ledger[1].postHitStatus,'incoming mark 10% 3s');
 const d=schedule({...base,skill:'demonstration',job:'alchemist',duration:8,receipts:[hit(1)]});assert.equal(d.ledger.length,12);assert.equal(Math.round(d.ledger.at(-1).time*100),685);assert.equal(d.aggregate.allDamage,null);
});
test('mechanic aligned component & 3 direct flame events, projectile timing; ancestry checks',()=>{
 const f=schedule({...base,skill:'flame_launcher',job:'mechanic',receipts:[hit(1),hit(2),hit(3)]});assert.equal(f.definition.base,54);assert.equal(f.ledger.length,3);assert.equal(f.aggregate.unknownEvents,0);assert.equal(def('vulcan_arm').cd,2.51);assert.equal(def('vulcan_arm').base,19);
 const c=schedule({...base,skill:'cold_slower',job:'mechanic',receipts:[hit(1)]});assert.equal(c.definition.base,10);assert.ok(c.ledger[0].postHitStatus.includes('freeze'));
 assert.equal(schedule({...base,skill:'flame_launcher'}),null);assert.equal(schedule({...base,version:'0.28.42'}),null);
});
test('Hells plant exact 40 melee area, only explicit nearby half, no assumed collision',()=>{
 const b={...base,job:'genetic',skill:'hells_plant',modifiers:{countBonus:0,durationRatio:0,homunHasteRatio:0},contactMode:'hypothetical-single-static-dummy',duration:14,casts:[],checks:[]};
 const r=summon(b);assert.equal(r.definition.base,40);assert.equal(r.ledger.length,15);assert.equal(r.aggregate.actualGameDps,null);
 const e=summon({...b,contactMode:'explicit-receipts',duration:1.1,casts:[{cast:1,released:true}],targets:[...base.targets,{id:'b',category:'normal',undead:false,primary:false}],checks:[{cast:1,unit:1,check:1,selection:'target',targetId:'a',aliveAtImpact:true,conditionMultiplier:1,splash:[{targetId:'b',hit:true,conditionMultiplier:1}]}]});assert.ok(Math.abs(e.ledger[0].damage-2*e.ledger[1].damage)<=1);
});
