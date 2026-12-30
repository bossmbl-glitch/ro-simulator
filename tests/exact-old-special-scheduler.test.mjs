import {test} from 'node:test';import assert from 'node:assert/strict';
import {scheduleExactOldSpecial as schedule,OLD_SPECIAL_SOURCE as source,exactOldSpecialDefinition as def} from '../src/exact-old-special-scheduler.ts';
const b={version:'0.28.31',mainSha:source.mainSha,soulSha:source.soulSha,skill:'kunai',job:'ninja',level:1,duration:3,mode:'raid',timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,endlessMultiplier:1,dex:150,castHasteRatio:0,skillCastHasteRatio:0,buffCastHasteRatio:0},panel:{rangedAtk:0,matk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0,hybridDmgPct:0},targets:[{id:'a',category:'normal',undead:false,primary:true}],casts:[{cast:1,released:true}],receipts:[],scenario:'unmodified-direct-midpoint',cb:1,advanced:false};
const hit=(slot,targetId='a',x={})=>({cast:1,slot,targetId,outcome:'hit',markPct:0,cursed:false,conditionMultiplier:1,...x});
test('three kunai projectiles explicit only, Huuma outbound then return, cast timing',()=>{
 const r=schedule({...b,receipts:[hit(1,'a',{time:.7})]});assert.equal(r.aggregate.allDamage,null);assert.equal(r.definition.base,22.5);
 const all=schedule({...b,receipts:[hit(1,'a',{time:.7}),hit(2,'a',{time:.7}),hit(3,'a',{time:.7})],casts:[{cast:1,released:true,contactsComplete:true}]});assert.equal(all.aggregate.allDamage,3*all.ledger[0].damage);
 const h=schedule({...b,skill:'huuma',receipts:[hit(1,'a',{time:.8}),hit(2,'a',{time:1.5})],casts:[{cast:1,released:true,contactsComplete:true}]});assert.deepEqual(h.ledger.map(e=>e.part),['outbound','return']);
 const f=schedule({...b,skill:'flaming_petals',timing:{...b.timing,dex:0},duration:8});assert.equal(f.timing.castTime,4.9);assert.equal(f.ledger.length,4);assert.equal(f.aggregate.allDamage,null);
});
test('gunslinger fixed direct pulses, projectile slots, exact normalized cooldown',()=>{
 const r=schedule({...b,job:'gunslinger',skill:'desperado',receipts:[hit(1),hit(2),hit(3),hit(4)]});assert.equal(r.ledger.length,4);assert.equal(r.definition.cd,12);assert.equal(r.aggregate.unknownEvents,0);
 const rapid=schedule({...b,job:'rebellion_rank3',skill:'rapid_shower',receipts:[hit(1,'a',{time:.5})]});assert.equal(rapid.definition.slots,5);assert.equal(rapid.aggregate.allDamage,null);
 assert.equal(schedule({...b,job:'gunslinger',skill:'kunai'}),null);
});
test('soul linker cast times and 1 ray, soul explosion count and half splash',()=>{
 const esma=schedule({...b,job:'soul_linker',skill:'esma',timing:{...b.timing,dex:0},receipts:[hit(1)]});assert.equal(esma.ledger.length,1);assert.equal(esma.timing.castTime,2);
 const e={...b,skill:'soul_explosion',job:'soul_reaper',targets:[...b.targets,{id:'z',category:'normal',undead:false,primary:false}],casts:[{cast:1,released:true,souls:10}],receipts:[hit(1,'a',{anchorId:'a'}),hit(1,'z',{anchorId:'a'})]};
 const x=schedule(e);assert.ok(Math.abs(x.ledger[0].damage-2*x.ledger[1].damage)<=1);assert.equal(x.aggregate.actualGameDps,null);assert.equal(schedule({...e,casts:[{cast:1,released:true}]}),null);
 const y=schedule({...e,casts:[{cast:1,released:true,souls:0}]});assert.ok(y.aggregate.allDamage<x.aggregate.allDamage);
});
test('curse and mark explicit independent multipliers, Hammer marked x1.5 besides mark',()=>{
 const c={...b,job:'soul_reaper',skill:'curse_explosion',receipts:[hit(1)]};const n=schedule(c),x=schedule({...c,receipts:[hit(1,'a',{cursed:true,markPct:15})]});assert.ok(Math.abs(x.aggregate.allDamage-n.aggregate.allDamage*1.15*1.6)<=1);
 const h={...b,job:'rebellion_rank3',skill:'hammer_of_god',receipts:[hit(1,'a',{anchorId:'a'})]};const a=schedule(h),z=schedule({...h,receipts:[hit(1,'a',{anchorId:'a',markPct:15})]});assert.ok(Math.abs(z.aggregate.allDamage-a.aggregate.allDamage*1.15*1.5)<=2);
 assert.equal(def('hammer_of_god').base,1200);
});
test('explicit multi-target ground contact, version and duplicate guards',()=>{
 const f=schedule({...b,job:'kagerou_rank3',skill:'swirling_petal',targets:[...b.targets,{id:'z',category:'boss',undead:false,primary:false}],receipts:[hit(1)]});assert.equal(f.ledger.length,10);assert.equal(f.aggregate.allDamage,null);
 assert.equal(schedule({...b,version:'0.28.42'}),null);assert.equal(schedule({...b,receipts:[hit(1,'a',{time:.8}),hit(1,'a',{time:.8})]}),null);
});
