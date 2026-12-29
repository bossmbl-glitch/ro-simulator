import test from 'node:test';
import assert from 'node:assert/strict';
import {EFFECT_FINAL_REACTIVE_SCHEMA,replayFinalReactive} from '../src/effect-v3-final-reactive.ts';
const card=(id,level=1,slotId=String(id))=>({catalogId:id,level,slotId});
const common=(id,time)=>({id,time,evidence:'scenario'});
const evt=(kind,id,time,patch={})=>({...common(id,time),kind,eligible:true,...patch});
const hit=(id,time,patch={})=>evt('hit',id,time,{targetId:'a',targetKind:'normal',targetAlive:true,...patch});
const kill=(id,time,patch={})=>evt('kill',id,time,{targetId:'dead',targetKind:'normal',...patch});
const hurt=(id,time,patch={})=>evt('hurt',id,time,patch);
const fatal=(id,time,patch={})=>evt('fatal',id,time,{fatalConfirmed:true,hpBefore:100,maxHp:1000,damageBeforeEffect:100,...patch});
const target=(id,distance,kind='normal',alive=true)=>({id,distance,kind,alive});
const area=targets=>({centerId:'confirmed-origin',targets});
const run=(cards,events,mode='ordinary')=>replayFinalReactive({schema:EFFECT_FINAL_REACTIVE_SCHEMA,mode,cards,events:[{...common('start',0),kind:'start'},...events]});
const modeled=(r,kind)=>r.rows.filter(r=>r.status==='modeled'&&r.detail.kind===kind);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+' != '+String(b));

test('4590 explicit active pre-mark, threshold, nonboss sleep and amp; S10 requires four ordinary exact members and actual kill targets',()=>{
 const before={stacks:5,active:true},s10=[card(4586),card(4587),card(4589),card(4583)];
 const r=run([card(4590,6),...s10],[hit('unknown',1),hit('first',2,{nightmareBefore:{stacks:0,active:false}}),hit('sixth',3,{nightmareBefore:before}),hit('boss',4,{targetKind:'boss',nightmareBefore:before}),hit('expired',5,{nightmareBefore:{stacks:3,active:false}}),
 kill('actual',6,{s10Targets:[{...target('b',3),before},{...target('far',3.1),before},{...target('dead',1),before},{...target('dead2',1,'normal',false),before}]})]);
 assert.deepEqual(modeled(r,'control').map(r=>[r.eventId,r.detail.targetId]),[['sixth','a'],['actual','b']]);
 close(modeled(r,'modifier')[0].detail.factor,1.4775);assert.equal(modeled(r,'modifier')[0].detail.until,8);assert.equal(modeled(r,'control')[0].detail.until,4.5);
 assert.ok(r.rows.some(r=>r.eventId==='boss'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='expired'&&r.status==='unknown'));
 assert.equal(modeled(r,'count').filter(r=>r.detail.source==='S10-kill').length,1);
 const missing=run([card(4590),...s10.slice(0,3)],[kill('under',1,{s10Targets:[{...target('b',1),before}]})]);assert.equal(modeled(missing,'count').length,0);
 const noCard=run(s10,[kill('only-set',1,{s10Targets:[{...target('b',1),before}]})]);assert.equal(noCard.rows.length,0,'standalone S10 handled elsewhere');
});
test('4674 charm only independent roll, nonboss live and explicit capacity; no invented charm AI/damage or refresh',()=>{
 const r=run([card(4674)],[hit('missing',1,{charmRoll:0}),hit('cap',2,{charmRoll:0,activeCharmIds:['x','y','z']}),hit('already',3,{charmRoll:0,activeCharmIds:['a']}),hit('boss',4,{targetKind:'boss',charmRoll:0,activeCharmIds:[]}),hit('roll-failed',5,{charmRoll:.06,activeCharmIds:[]}),hit('success',6,{charmRoll:0,activeCharmIds:['x','y']})]);
 assert.equal(modeled(r,'control').length,1);assert.equal(modeled(r,'control')[0].detail.mechanic,'charm');assert.equal(modeled(r,'control')[0].detail.until,9);
 assert.ok(r.rows.some(r=>r.eventId==='missing'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='cap'&&r.status==='excluded'));assert.ok(r.rows.some(r=>r.eventId==='already'&&r.status==='unknown'));
 assert.equal(modeled(r,'damage').length,0);
 const pvp=run([card(4674)],[hit('charm',1,{charmRoll:0,activeCharmIds:[]})],'pvp');assert.equal(pvp.rows[0].status,'excluded');
});
test('4676 explicit storage cap and independently confirmed shield amount/discharge; no mitigation or assumed overflow/reset',()=>{
 const targets=[target('a',2.5),target('boss',1,'boss'),target('far',2.51),target('dead',1,'normal',false)],damageBasis={amount:400,kind:'actual-hp-loss'};
 const r=run([card(4676,6)],[hurt('missing',1,{maxHp:1000,damageBasis}),hurt('below',2,{maxHp:1000,damageBasis,energyBefore:0}),hurt('full',3,{maxHp:1000,damageBasis,energyBefore:100}),hurt('confirmed',4,{maxHp:1000,damageBasis,energyBefore:100,shieldDischargeConfirmed:true,shieldAmountConfirmed:120,blessingArea:area(targets)}),
 hurt('full-before',5,{maxHp:1000,damageBasis,energyBefore:150,shieldDischargeConfirmed:true,blessingArea:area(targets)})]);
 assert.equal(modeled(r,'energy').length,3);assert.equal(modeled(r,'energy')[2].detail.capacity,150);assert.equal(modeled(r,'energy')[2].detail.candidateAdded,100);assert.equal(modeled(r,'energy')[2].detail.overflow,50);
 assert.equal(modeled(r,'shield')[0].detail.confirmedAmount,120);assert.equal(modeled(r,'damage').length,2);close(modeled(r,'damage')[0].detail.amount,182.745);
 assert.ok(r.rows.some(r=>r.eventId==='full'&&r.status==='eligible'));assert.ok(r.rows.some(r=>r.eventId==='full-before'&&r.status==='unknown'));
 const pair=run([card(4676),card(4349)],[hurt('paired',1,{maxHp:1000,damageBasis,energyBefore:100,shieldDischargeConfirmed:true,shieldAmountConfirmed:120,blessingArea:area(targets)})]);assert.equal(modeled(pair,'damage').length,0);assert.equal(modeled(pair,'shield').length,1);
});
test('4690 explicit anger count and readiness; separate damage buff and supplied eligible other basic splash targets, S6 2-member not count speed',()=>{
 const splashTargets=[{id:'a',alive:true,confirmedEligible:true},{id:'b',alive:true,confirmedEligible:true},{id:'c',alive:true,confirmedEligible:false},{id:'dead',alive:false,confirmedEligible:true}];
 const r=run([card(4690,1),card(4692)],[hurt('phase',1,{angerCountBefore:14}),hurt('below',2,{angerCountBefore:13,angerReadyBefore:true}),hurt('anger',3,{angerCountBefore:14,angerReadyBefore:true}),evt('basic-hit','splash',4,{targetId:'a',triggerEventId:'anger',hitDamageBeforeEffect:100,splashTargets}),evt('basic-hit','missing',5,{targetId:'a',triggerEventId:'anger',splashTargets}),evt('basic-hit','late',9,{targetId:'a',triggerEventId:'anger',hitDamageBeforeEffect:100,splashTargets}),hurt('cd',10,{angerCountBefore:14,angerReadyBefore:true})]);
 assert.equal(modeled(r,'state').length,1);assert.equal(modeled(r,'state')[0].detail.until,9);close(modeled(r,'modifier')[0].detail.factor,1.2);
 assert.deepEqual(modeled(r,'damage').map(r=>[r.detail.targetId,r.detail.amount]),[['b',40]]);
 assert.ok(r.rows.some(r=>r.eventId==='phase'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='cd'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.detail.mechanic==='S6 anger interaction'&&r.status==='eligible'));
});
test('4692 explicit fatal, readiness, window lifesteal request and exact HP expiry threshold; no S6 cooldown bypass or automatic death',()=>{
 const set=[card(4990),card(4690),card(4691),card(4692)];
 const r=run(set,[fatal('not-fatal',1,{damageBeforeEffect:90,undyingReadyBefore:true}),fatal('phase',2),evt('s6-form','form',3,{confirmedActive:true}),fatal('no-bypass',4,{s6FormEventId:'form',undyingReadyBefore:false}),fatal('undying',5,{s6FormEventId:'form',undyingReadyBefore:true}),
 evt('lifesteal-hit','heal',6,{triggerEventId:'undying',hitDamage:1000,hpBefore:100,maxHp:1000}),evt('lifesteal-hit','heal-confirmed',7,{triggerEventId:'undying',hitDamage:1000,hpBefore:990,maxHp:1000,appliedHealConfirmed:10}),
 evt('undying-expire','expiry',10,{triggerEventId:'undying',hpBefore:200,maxHp:1000}),fatal('cd',11,{undyingReadyBefore:true})]);
 assert.equal(modeled(r,'state').length,1);assert.equal(modeled(r,'state')[0].detail.until,10);close(modeled(r,'lifesteal')[0].detail.requestedHp,50);assert.equal(modeled(r,'lifesteal')[0].detail.appliedHpConfirmed,undefined);assert.equal(modeled(r,'lifesteal')[1].detail.appliedHpConfirmed,10);
 assert.equal(modeled(r,'survival')[0].detail.condition,'threshold-met');assert.equal(modeled(r,'survival')[0].detail.fellConfirmed,undefined);
 assert.ok(r.rows.some(r=>r.eventId==='no-bypass'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='cd'&&r.status==='unknown'));
 assert.equal(modeled(r,'modifier').length,0,'S6 25% buff not duplicated');
 const below=run([card(4692,22)],[fatal('undying',1,{undyingReadyBefore:true}),evt('undying-expire','expiry',6,{triggerEventId:'undying',hpBefore:199,maxHp:1000})]);assert.equal(modeled(below,'survival')[0].detail.condition,'below-threshold');assert.equal(modeled(below,'survival')[0].detail.fellConfirmed,undefined);
 const absent=run([card(4692)],[fatal('undying',1,{s6FormEventId:'fake',undyingReadyBefore:true})]);assert.equal(modeled(absent,'state').length,0);
});
test('duplicates, non-ordinary variants and scene restrictions fail closed; malformed event operands rejected',()=>{
 const dup=run([card(4690,1,'a'),card(4690,2,'b'),card(6_004_590)],[hurt('hurt',1,{angerCountBefore:14,angerReadyBefore:true})]);assert.equal(dup.unresolved.length,3);assert.equal(dup.rows.length,0);assert.equal(dup.referenceOnly,true);
 assert.throws(()=>run([card(4674)],[hit('bad',1,{activeCharmIds:['a','a']})]),/Invalid/);
 assert.throws(()=>run([card(4692)],[fatal('bad',1,{hpBefore:101,maxHp:100})]),/Invalid/);
 assert.throws(()=>run([card(4590)],[hit('bad',1,{nightmareBefore:{stacks:-1,active:true}})]),/Invalid/);
});
