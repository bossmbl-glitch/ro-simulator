import {test} from 'node:test';import assert from 'node:assert/strict';
import {scheduleExactOldRanged as schedule,OLD_RANGED_SOURCE as source,exactOldRangedDefinition as definition} from '../src/exact-old-ranged-scheduler.ts';
const base={version:'0.28.31',mainSha:source.mainSha,soulSha:source.soulSha,job:'archer',skill:'double_strafe',level:1,mode:'expedition',duration:2,timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,dex:100,castHasteRatio:0,skillCastHasteRatio:0,buffCastHasteRatio:0,endlessMultiplier:1,projectileSpeedMultiplier:1,skillProjectileSpeedRatio:0},panel:{rangedAtk:0,matk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0,hybridDmgPct:0},targets:[{id:'a',category:'normal',undead:false,primary:true}],casts:[{cast:1,released:true}],receipts:[],scenario:'unmodified-direct-midpoint',cb:1,advanced:false};
const hit=(slot,targetId='a',fields={})=>({cast:1,slot,targetId,outcome:'hit',conditionMultiplier:1,...fields});
test('double strafe takes two explicit same-target hits, no all-hit assumption',()=>{
 const r=schedule({...base,receipts:[hit(1),hit(2)]});assert.deepEqual(r.ledger.map(x=>Math.round(x.time*100)/100),[.53,.58]);assert.equal(r.ledger[0].damage,r.ledger[1].damage);assert.equal(r.aggregate.allDamage,r.ledger[0].damage*2);assert.equal(r.aggregate.actualGameDps,null);
 assert.equal(schedule({...base,receipts:[hit(1)]}).aggregate.allDamage,null);
 const haste=schedule({...base,timing:{...base.timing,hastePct:100,projectileSpeedMultiplier:2},duration:4,receipts:[hit(1)]});assert.equal(haste.timing.cd,1.5);assert.equal(haste.nominalCasts.length,3);assert.equal(Math.round(haste.ledger[0].time*1000),465);
});
test('area random impacts require independently confirmed contacts; different target categories use proper layers',()=>{
 const targets=[...base.targets,{id:'b',category:'boss',undead:false,primary:false}];
 const a=schedule({...base,job:'ranger',skill:'arrow_storm',targets,mode:'raid',receipts:[hit(1),hit(1,'b'),hit(2),hit(2,'b',{outcome:'miss'}),hit(3),hit(3,'b')]});
 assert.equal(a.ledger.length,6);assert.equal(a.aggregate.unknownEvents,0);assert.ok(a.ledger.find(x=>x.target==='b'&&x.status==='hit-estimate').damage>a.ledger.find(x=>x.target==='a').damage);
 assert.equal(schedule({...base,skill:'arrow_rain',targets}).aggregate.unknownEvents,24);
});
test('anchor splash explicit, hybrid missing stat is unknown, fire direct excludes burn',()=>{
 const targets=[...base.targets,{id:'b',category:'normal',undead:false,primary:false}];
 const receipts=[hit(1,'a',{anchorId:'a'}),hit(1,'b',{anchorId:'a'})];
 const a=schedule({...base,skill:'arcane_shot',targets,receipts});assert.ok(a.ledger[0].damage>a.ledger[1].damage);assert.equal(a.aggregate.unknownEvents,0);
 assert.equal(schedule({...base,skill:'arcane_shot',targets,receipts,panel:{...base.panel,hybridDmgPct:undefined}}).aggregate.allDamage,null);
 const f=schedule({...base,skill:'fire_arrow',targets,receipts});assert.equal(f.ledger.length,2);assert.equal(f.ledger[0].damage,f.ledger[1].damage);
});
test('hunter splash and explicit dynamic projectile contacts; no fixed pierce claims',()=>{
 const targets=[...base.targets,{id:'b',category:'boss',undead:false,primary:false}];
 const b=schedule({...base,job:'hunter',skill:'blitz_beat',targets,receipts:[hit(1,'a',{anchorId:'a'}),hit(1,'b',{anchorId:'a'})]});assert.equal(b.ledger.length,6);assert.equal(b.aggregate.unknownEvents,4);
 const hitBoss=hit(1,'b',{time:.7});
 const a=schedule({...base,job:'hunter',skill:'beast_strafing',targets,receipts:[hitBoss]});assert.equal(a.aggregate.allDamage,null);assert.ok(a.aggregate.knownDamage>0);
 const complete=schedule({...base,job:'hunter',skill:'beast_strafing',targets,receipts:[hitBoss],casts:[{cast:1,released:true,contactsComplete:true}]});assert.equal(complete.aggregate.unknownEvents,0);assert.equal(complete.aggregate.allDamage,complete.aggregate.knownDamage);
 assert.equal(schedule({...base,job:'hunter',skill:'beast_strafing',targets,receipts:[hit(1,'b',{time:1.75})]}),null);
});
test('two independently triggered traps, aimed bolt stunned factor, wrong version/ancestry/duplicates rejected',()=>{
 const t=schedule({...base,job:'hunter',skill:'claymore_trap',receipts:[hit(1,'a',{time:.8}),hit(2,'a',{time:1.2})]});assert.equal(t.ledger.length,4);assert.equal(t.aggregate.unknownEvents,2);
 assert.equal(schedule({...base,job:'hunter',skill:'claymore_trap',receipts:[hit(1,'a',{time:.81})]}),null);
 const bolt={...base,job:'ranger',skill:'aimed_bolt',casts:[{cast:1,released:true,contactsComplete:true}]};
 const normal=schedule({...bolt,receipts:[hit(1,'a',{time:.7,stunned:false})]}),stun=schedule({...bolt,receipts:[hit(1,'a',{time:.7,stunned:true})]});assert.ok(Math.abs(stun.aggregate.allDamage-normal.aggregate.allDamage*2)<=1);
 for(const x of [{version:'0.28.42'},{skill:'blitz_beat'},{receipts:[hit(1),hit(1)]}])assert.equal(schedule({...base,...x}),null);
 assert.equal(schedule({...bolt,receipts:[hit(1,'a',{time:.7})]}),null);assert.equal(definition('cluster_bomb').base,92);assert.equal(definition('warg_strike'),null);
});
