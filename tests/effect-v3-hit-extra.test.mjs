import test from 'node:test';
import assert from 'node:assert/strict';
import {EFFECT_HIT_EXTRA_SCHEMA,replayEffectHitExtra} from '../src/effect-v3-hit-extra.ts';
const card=(id,level=1,slotId=String(id))=>({catalogId:id,level,slotId});
const common=(id,time)=>({id,time,evidence:'scenario'});
const hit=(id,time,patch={})=>({...common(id,time),kind:'hit',eligible:true,targetId:'a',...patch});
const bite=(id,time,triggerEventId,ordinal,patch={})=>({...common(id,time),kind:'bite',triggerEventId,ordinal,targetId:'a',targetAlive:true,basis:{amount:100,kind:'independent-observed-base'},...patch});
const target=(id,distance,kind='normal',alive=true)=>({id,distance,kind,alive});
const area=(targets,basis={amount:100,kind:'average-hit'})=>({centerId:'explicit-origin',targets,basis});
const run=(cards,events,mode='ordinary')=>replayEffectHitExtra({schema:EFFECT_HIT_EXTRA_SCHEMA,mode,cards,events:[{...common('start',0),kind:'start'},...events]});
const modeled=(r,kind)=>r.rows.filter(r=>r.status==='modeled'&&r.detail.kind===kind);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+' != '+String(b));

test('4526 count is explicit; exact radius, per-level multiplier, target and source basis; no inferred pair or reset',()=>{
 const targets=[target('a',0),target('b',3,'boss'),target('far',3.1),target('dead',1,'normal',false)];
 const r=run([card(4526,1)],[hit('unknown',1,{areas:{4526:area(targets)}}),hit('below',2,{countsBefore:{4526:8},areas:{4526:area(targets)}}),hit('surge',3,{countsBefore:{4526:9},areas:{4526:area(targets)}}),hit('no-center',4,{countsBefore:{4526:9}}),hit('no-basis',5,{countsBefore:{4526:9},areas:{4526:{centerId:'x',targets}}}),hit('reset-unknown',6,{countsBefore:{4526:10}})]);
 assert.deepEqual(modeled(r,'damage').map(r=>[r.eventId,r.detail.targetId]),[['surge','a'],['surge','b']]);
 close(modeled(r,'damage')[0].detail.amount,587.88);assert.equal(modeled(r,'damage')[0].detail.centerId,'explicit-origin');
 assert.equal(modeled(r,'count')[0].detail.after,9);assert.ok(r.rows.some(r=>r.eventId==='unknown'&&r.status==='unknown'));
 assert.ok(r.rows.some(r=>r.eventId==='no-basis'&&r.status==='eligible'));assert.ok(r.rows.some(r=>r.eventId==='reset-unknown'&&r.status==='unknown'));
 const high=run([card(4526,22)],[hit('high',1,{countsBefore:{4526:9},areas:{4526:area(targets)}})]);close(modeled(high,'damage')[0].detail.amount,6151.49);
 const pair=run([card(4526),card(4591)],[hit('pair',1,{countsBefore:{4526:9},areas:{4526:area(targets)}})]);assert.equal(modeled(pair,'damage').length,0);
});
test('4529 explicit first readiness and independent RNG, rank, radius, minimum CD; missing basis or RNG yields eligibility only',()=>{
 const targets=[target('a',0),target('boss',2,'boss'),target('far',2.1)];
 const r=run([card(4529,1)],[hit('phase',.2,{rolls:{4529:0},areas:{4529:area(targets)}}),hit('fail',1,{readyBefore:{4529:true},rolls:{4529:.05}}),hit('proc',1.1,{rolls:{4529:0},areas:{4529:area(targets)}}),hit('cd',1.5,{readyBefore:{4529:true},rolls:{4529:0},areas:{4529:area(targets)}}),hit('missing-roll',2.1),hit('uncertain-phase',2.2,{rolls:{4529:0},areas:{4529:area(targets)}}),hit('missing-basis',3.1,{rolls:{4529:0},areas:{4529:{centerId:'x',targets}}})]);
 assert.deepEqual(modeled(r,'damage').map(r=>[r.eventId,r.detail.targetId,r.detail.amount]),[['proc','a',360],['proc','boss',360]]);
 assert.ok(r.rows.some(r=>r.eventId==='phase'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='cd'&&r.status==='excluded'));assert.ok(r.rows.some(r=>r.eventId==='uncertain-phase'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='missing-basis'&&r.status==='eligible'));
});
test('4582 count eight, damage and nonboss stun separate from attack haste; no assumed overlapping buff or missing damage basis',()=>{
 const targets=[target('a',3),target('boss',2,'boss'),target('far',3.1),target('dead',1,'elite',false)];
 const r=run([card(4582,1)],[hit('below',1,{countsBefore:{4582:6},areas:{4582:area(targets)}}),hit('quake',2,{countsBefore:{4582:7},areas:{4582:area(targets)}}),hit('overlap',3,{countsBefore:{4582:7},areas:{4582:{centerId:'x',targets}}}),hit('later',7,{countsBefore:{4582:7},areas:{4582:area(targets)}})]);
 assert.deepEqual(modeled(r,'damage').map(r=>r.eventId),['quake','quake','later','later']);
 close(modeled(r,'damage')[0].detail.amount,391.92);assert.deepEqual(modeled(r,'control').map(r=>r.detail.targetId),['a','a','a']);
 assert.equal(modeled(r,'control')[0].detail.until,3);assert.equal(modeled(r,'modifier')[0].detail.additiveRate,.2939);assert.equal(modeled(r,'modifier')[0].detail.until,6);assert.equal(modeled(r,'modifier').length,2);
 assert.ok(r.rows.some(r=>r.eventId==='overlap'&&r.detail.reason?.includes('Overlapping')));
});
test('4592 rank-6 exact four bites, independently supplied per-bite bases; no automatic damage from trigger, no S11 guessed repeat',()=>{
 const r=run([card(4592,6),card(4590)],[hit('phase',.5,{countsBefore:{4592:5}}),hit('roll',1,{countsBefore:{4592:5},readyBefore:{4592:true},s11Roll:0}),bite('b1',1.05,'roll',1),bite('b2',1.25,'roll',2,{basis:{amount:200,kind:'triggering-hit'}}),bite('b3',1.45,'roll',3,{basis:{amount:50,kind:'average-hit'}}),bite('b4',1.65,'roll',4),bite('repeat',1.85,'roll',4)]);
 const dmg=modeled(r,'damage');assert.deepEqual(dmg.map(r=>r.detail.biteOrdinal),[1,2,3,4]);assert.deepEqual(dmg.map(r=>r.detail.base),[100,200,50,100]);
 close(dmg[0].detail.amount,214.87);close(dmg[1].detail.amount,429.74);assert.equal(dmg[0].detail.registeredGap,.2);
 assert.ok(r.rows.some(r=>r.eventId==='roll'&&r.detail.mechanic==='S11 repeat'&&r.status==='eligible'&&r.detail.operands.chance===.25&&r.detail.operands.repeatMult===.6&&r.detail.relatedReference.version==='0.28.40'));
 assert.equal(dmg.filter(r=>r.eventId==='roll').length,0);assert.ok(r.rows.some(r=>r.eventId==='repeat'&&r.status==='unknown'));
 const inconsistent=run([card(4592,6)],[hit('roll',1,{countsBefore:{4592:5},readyBefore:{4592:true}}),bite('one',1.05,'roll',1),bite('two',1.1,'roll',2)]);assert.equal(modeled(inconsistent,'damage').length,1);assert.ok(inconsistent.rows.some(r=>r.eventId==='two'&&r.detail.reason?.includes('spacing')));
});
test('4592 no assumed count, dead/redirected target, absent base or ordinal and repeat outside chance excluded/unknown',()=>{
 const r=run([card(4592),card(4590),card(4591)],[hit('no-count',.1,{readyBefore:{4592:true}}),hit('no-cd',.2,{countsBefore:{4592:5},readyBefore:{4592:false}}),hit('roll',1,{countsBefore:{4592:5},readyBefore:{4592:true},s11Roll:.5}),bite('bad-order',1.1,'roll',2),bite('dead',1.2,'roll',1,{targetAlive:false}),bite('redirect',1.4,'roll',2,{targetId:'other'}),bite('absent',1.6,'roll',3,{basis:undefined}),bite('no-alive',1.8,'roll',4,{targetAlive:undefined}),hit('too-soon',1.9,{countsBefore:{4592:5},readyBefore:{4592:true}})]);
 assert.equal(modeled(r,'damage').length,0);
 assert.ok(r.rows.some(r=>r.eventId==='roll'&&r.detail.mechanic==='S11 repeat'&&r.status==='excluded'&&r.detail.operands.chance===.5));
 assert.ok(r.rows.some(r=>r.eventId==='bad-order'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='dead'&&r.status==='excluded'));assert.ok(r.rows.some(r=>r.eventId==='too-soon'&&r.status==='unknown'));
});
test('ordinary ID/version only, duplicate/scene limitations and malformed event operands',()=>{
 const dup=run([card(4592,6,'x'),card(4592,7,'y'),card(6_004_526)],[hit('hit',1,{countsBefore:{4592:5,4526:9}})]);assert.equal(dup.unresolved.length,3);assert.equal(dup.rows.length,0);
 const restricted=run([card(4592)],[hit('roll',1,{countsBefore:{4592:5},readyBefore:{4592:true}}),bite('b',1.2,'roll',1)],'pvp');assert.equal(modeled(restricted,'damage').length,0);assert.equal(restricted.rows[0].status,'unknown');assert.equal(restricted.referenceOnly,true);assert.equal(restricted.rows[0].provenance.runtimeVerified,false);
 assert.throws(()=>run([card(4592)],[bite('bad',1,'x',5)]),/Invalid/);
 assert.throws(()=>run([card(4529)],[hit('bad',1,{rolls:{4529:1}})]),/Invalid/);
 assert.throws(()=>run([card(4526)],[hit('bad',1,{areas:{4526:area([target('x',0),target('x',1)])}})]),/Invalid/);
});
