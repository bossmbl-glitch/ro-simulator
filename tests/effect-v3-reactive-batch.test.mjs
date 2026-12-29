import test from 'node:test';
import assert from 'node:assert/strict';
import {EFFECT_REACTIVE_SCHEMA,replayReactiveBatch} from '../src/effect-v3-reactive-batch.ts';
const card=(id,level=1,slotId=String(id))=>({catalogId:id,level,slotId});
const common=(id,time)=>({id,time,evidence:'scenario'});
const event=(kind,id,time,patch={})=>({...common(id,time),kind,eligible:true,...patch});
const hurt=(id,time,patch={})=>event('hurt',id,time,patch);
const dodge=(id,time,patch={})=>event('dodge',id,time,patch);
const hit=(id,time,patch={})=>event('hit',id,time,{targetId:'a',...patch});
const kill=(id,time,patch={})=>event('kill',id,time,{targetId:'x',...patch});
const copy=(id,time,priorHitEventId,patch={})=>event('sync-copy',id,time,{targetId:'a',triggerEventId:'spawn',priorHitEventId,targetAlive:true,hitBefore:100,fleeFraction:0,copyMode:'damage-fraction',...patch});
const target=(id,distance,kind='normal',alive=true)=>({id,distance,kind,alive});
const area=targets=>({centerId:'confirmed-origin',targets});
const run=(cards,events,mode='ordinary')=>replayReactiveBatch({schema:EFFECT_REACTIVE_SCHEMA,mode,cards,events:[{...common('start',0),kind:'start'},...events]});
const modeled=(r,kind)=>r.rows.filter(r=>r.status==='modeled'&&r.detail.kind===kind);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+' != '+String(b));

test('4242 explicit tenth hit, armor multiplication with independent average hit and radius; set/hero uncertainty',()=>{
 const targets=[target('a',3),target('boss',2,'boss'),target('far',3.01),target('dead',1,'normal',false)];
 const r=run([card(4242,1)],[hurt('unknown',1,{averageHit:100,armor:10,recoilArea:area(targets)}),hurt('below',2,{countBefore4242:8,averageHit:100,armor:10,recoilArea:area(targets)}),
 hurt('recoil',3,{countBefore4242:9,averageHit:100,armor:10,recoilArea:area(targets)}),hurt('missing-armor',4,{countBefore4242:9,averageHit:100,recoilArea:area(targets)})]);
 assert.deepEqual(modeled(r,'damage').map(r=>r.detail.targetId),['a','boss']);close(modeled(r,'damage')[0].detail.amount,360);close(modeled(r,'damage')[0].detail.armorFactor,1.2);
 assert.ok(r.rows.some(r=>r.eventId==='unknown'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='missing-armor'&&r.status==='unknown'));
 const set=run([card(4242),card(4342),card(4354)],[hurt('recoil',1,{countBefore4242:9,averageHit:100,armor:10,recoilArea:area(targets)})]);assert.equal(modeled(set,'damage').length,0);
 const hero=run([card(4643)],[hurt('recoil',1,{countBefore4242:9,averageHit:100,armor:10,recoilArea:area(targets)})]);assert.equal(hero.unresolved.length,1);assert.equal(hero.rows.length,0);
});
test('4342 explicit prior energy and damage basis, cap fill overflow and confirmed discharge separately; no automatic reset or mitigation',()=>{
 const targets=[target('a',2.5),target('far',2.51),target('boss',1,'boss')];
 const basis={amount:400,kind:'actual-hp-loss'};
 const r=run([card(4342)],[hurt('missing',1,{energyDamageBasis:basis,maxHp:1000}),
 hurt('below',2,{energyBefore:0,energyDamageBasis:basis,maxHp:1000}),
 hurt('full-not-confirmed',3,{energyBefore:100,energyDamageBasis:basis,maxHp:1000,chargeArea:area(targets)}),
 hurt('discharge',4,{energyBefore:100,energyDamageBasis:basis,maxHp:1000,dischargeConfirmed:true,chargeArea:area(targets)}),
 hurt('full-before',5,{energyBefore:150,energyDamageBasis:basis,maxHp:1000,dischargeConfirmed:true,chargeArea:area(targets)})]);
 assert.equal(modeled(r,'energy').length,3);const row=modeled(r,'energy')[2];assert.equal(row.detail.capacity,150);assert.equal(row.detail.candidateAdded,120);assert.equal(row.detail.candidateAfter,150);assert.equal(row.detail.overflow,70);
 assert.deepEqual(modeled(r,'damage').map(r=>[r.eventId,r.detail.targetId,r.detail.amount]),[['discharge','a',225],['discharge','boss',225]]);
 assert.ok(r.rows.some(r=>r.eventId==='full-not-confirmed'&&r.status==='eligible'));assert.ok(r.rows.some(r=>r.eventId==='full-before'&&r.status==='unknown'));
});
test('4354 explicit cooldown/window and linked prior hit damage, independent flee composition and 60% cap; no duplicate feedback or unconfirmed copy',()=>{
 const r=run([card(4354)],[dodge('unknown-phase',.5),dodge('spawn',1,{syncReadyBefore:true}),dodge('cd',2,{syncReadyBefore:true}),
 hit('prior1',2,{damageBeforeEffect:100}),copy('copy1',2.1,'prior1'),copy('repeat',2.2,'prior1'),
 hit('prior2',2.4,{damageBeforeEffect:100}),copy('unknown-composition',2.5,'prior2',{fleeFraction:1}),
 copy('confirmed-composition',2.6,'prior2',{fleeFraction:1,fleeComposition:'additive-fraction'}),
 hit('prior3',3.5,{damageBeforeEffect:100}),copy('late',4.1,'prior3'),copy('no-prior',4.2,'invented')]);
 assert.equal(modeled(r,'state').length,1);assert.equal(modeled(r,'state')[0].detail.until,4);
 assert.deepEqual(modeled(r,'damage').map(r=>[r.eventId,r.detail.amount]),[['copy1',30],['confirmed-composition',60]]);
 assert.equal(modeled(r,'damage')[1].detail.copyFraction,.6);assert.ok(modeled(r,'damage')[1].provenance.relatedReference);
 assert.ok(r.rows.some(r=>r.eventId==='unknown-phase'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='cd'&&r.status==='excluded'));assert.ok(r.rows.some(r=>r.eventId==='unknown-composition'&&r.status==='eligible'));assert.ok(r.rows.some(r=>r.eventId==='late'&&r.status==='unknown'));
 const count=run([card(4354,22)],[hit('spawn',1,{damageBeforeEffect:100,countBefore4354:9,syncReadyBefore:true}),copy('same-hit',1.1,'spawn'),hit('prior',2,{damageBeforeEffect:100}),copy('good',2.1,'prior')]);assert.equal(modeled(count,'damage').length,1);assert.equal(modeled(count,'damage')[0].detail.amount,60);
});
test('4407 explicit actual kill count, average-hit area and separate buff; no invented mark/overlap',()=>{
 const targets=[target('a',3),target('boss',1,'boss'),target('far',3.01)];
 const r=run([card(4407,6),card(4485)],[kill('unknown',1,{averageHit:100,judgmentArea:area(targets)}),
 kill('below',2,{killCountBefore:23,averageHit:100,judgmentArea:area(targets)}),
 kill('judge',3,{killCountBefore:24,averageHit:100,judgmentArea:area(targets),markedBy4485:true}),
 kill('overlap',4,{killCountBefore:24,averageHit:100,judgmentArea:area(targets)})]);
 assert.deepEqual(modeled(r,'damage').map(r=>r.detail.amount),[750,750,750,750]);assert.equal(modeled(r,'modifier').length,1);close(modeled(r,'modifier')[0].detail.factor,1.15);assert.equal(modeled(r,'modifier')[0].detail.until,11);
 assert.ok(r.rows.some(r=>r.eventId==='judge'&&r.detail.mechanic==='nightmare pair'&&r.status==='eligible'&&r.detail.operands.markedBefore===1));
 assert.ok(r.rows.some(r=>r.eventId==='overlap'&&r.detail.reason?.includes('Overlapping')));
});
test('4698 exact twentieth count, confirmed ordered forward path at most 3, no area substitution or invented damage basis',()=>{
 const targets=[{...target('side',1),inForwardPath:false},{...target('b',2),inForwardPath:true},{...target('dead',2.2,'normal',false),inForwardPath:true},{...target('a',3,'boss'),inForwardPath:true},{...target('c',5),inForwardPath:true},{...target('extra',5),inForwardPath:true},{...target('far',5.01),inForwardPath:true}];
 const path={originId:'player',confirmedOrderedForwardPath:true,targets,basis:{amount:100,kind:'independent-observed-base'}};
 const r=run([card(4698,1)],[hit('below',1,{countBefore4698:18,drillPath:path}),hit('unknown',2,{countBefore4698:19,drillPath:{...path,confirmedOrderedForwardPath:false}}),hit('drill',3,{countBefore4698:19,drillPath:path}),hit('basis-missing',4,{countBefore4698:19,drillPath:{...path,basis:undefined}})]);
 assert.deepEqual(modeled(r,'damage').map(r=>[r.detail.targetId,r.detail.amount,r.detail.pathOrdinal]),[['b',480,1],['a',480,2],['c',480,3]]);
 assert.equal(modeled(r,'damage')[0].detail.forwardRange,5);assert.ok(r.rows.some(r=>r.eventId==='unknown'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='basis-missing'&&r.status==='eligible'));
});
test('unknown variants, restricted modes and malformed input fail closed',()=>{
 const r=run([card(4242,1,'a'),card(4643,1,'b'),card(6_004_698)],[hurt('hurt',1,{countBefore4242:9,armor:1,averageHit:10,recoilArea:area([target('a',1)])})]);assert.equal(r.unresolved.length,3);assert.equal(r.rows.length,0);
 const pvp=run([card(4242)],[hurt('hurt',1,{countBefore4242:9,armor:1,averageHit:10,recoilArea:area([target('a',1)])})],'pvp');assert.equal(modeled(pvp,'damage').length,0);assert.equal(pvp.rows[0].status,'unknown');assert.equal(pvp.referenceOnly,true);
 assert.throws(()=>run([card(4342)],[hurt('invalid',1,{maxHp:0})]),/Invalid/);
 assert.throws(()=>run([card(4698)],[hit('invalid',1,{countBefore4698:-1})]),/Invalid/);
});
