import test from 'node:test';
import assert from 'node:assert/strict';
import {EFFECT_DODGE_SCHEMA,replayEffectDodgeBatch} from '../src/effect-v3-dodge-batch.ts';
const card=(id,level=1,slotId=String(id))=>({slotId,catalogId:id,level});
const common=(id,time)=>({id,time,evidence:'scenario'});
const hurt=(id,time,patch={})=>({...common(id,time),kind:'hurt',eligible:true,...patch});
const dodge=(id,time,patch={})=>({...common(id,time),kind:'dodge',eligible:true,...patch});
const hit=(id,time,patch={})=>({...common(id,time),kind:'hit',eligible:true,targetId:'a',...patch});
const rate=(id,time,cardId,patch={})=>({...common(id,time),kind:'rate-window',cardId,duration:1,activeCount:2,dpsBase:1000,statFraction:.2,confirmedThroughout:true,...patch});
const target=(id,distance,kind='normal',alive=true)=>({id,distance,kind,alive});
const run=(cards,events,patch={})=>replayEffectDodgeBatch({schema:EFFECT_DODGE_SCHEMA,mode:'ordinary',cards,events:[{...common('start',0),kind:'start'},...events],activeKeys:[],...patch});
const modeled=(r,kind)=>r.rows.filter(r=>r.status==='modeled'&&r.detail.kind===kind);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+' != '+String(b));
test('4457 reads display coefficient per rank, requires real damage and active count; known rate but no automatic stack/cap refresh',()=>{
 const r=run([card(4457)],[hurt('no-damage',1,{confirmedHpLoss:0,eclipseStacks:1}),hurt('unknown',2,{confirmedHpLoss:10}),hurt('stack',3,{confirmedHpLoss:10,eclipseStacks:2}),rate('window',3,4457,{duration:2}),rate('overcap',5,4457,{activeCount:7}),rate('missing',6,4457,{statFraction:undefined})]);
 assert.equal(modeled(r,'state').length,1);assert.equal(modeled(r,'state')[0].detail.count,2);
 const row=modeled(r,'rate')[0];close(row.detail.referenceRate,129.4);close(row.detail.referenceAmount,258.8);assert.equal(row.provenance.precision,'display-rounded');assert.equal(row.parameters.coefficient,1.47);
 assert.ok(r.rows.some(r=>r.eventId==='overcap'&&r.status==='excluded'));assert.ok(r.rows.some(r=>r.eventId==='missing'&&r.status==='unknown'));
 const rank22=run([card(4457,22)],[rate('r',1,4457)]);assert.equal(modeled(rank22,'rate')[0].detail.coefficient,135);
 const key=run([card(4457)],[rate('r',1,4457)],{activeKeys:['b1k_spore']});assert.equal(modeled(key,'rate').length,0);
});
test('4509 requires explicit bee count, lifetime/cap and rate window; every-phase not fabricated',()=>{
 const r=run([card(4509,6)],[dodge('initial',1),dodge('bee',2,{activeBeeCount:1,newBeeObserved:true}),dodge('too-many',3,{activeBeeCount:5,newBeeObserved:true}),rate('r',3,4509,{duration:3,activeCount:4,statFraction:.5}),rate('expiry',7,4509,{duration:9})]);
 assert.equal(modeled(r,'state').length,1);assert.equal(modeled(r,'state')[0].detail.count,1);assert.equal(modeled(r,'state')[0].detail.duration,8);
 close(modeled(r,'rate')[0].detail.referenceRate,420);close(modeled(r,'rate')[0].detail.referenceAmount,1260);assert.equal(modeled(r,'rate')[0].parameters.every,2);
 assert.ok(r.rows.some(r=>r.eventId==='initial'&&r.status==='eligible'));assert.ok(r.rows.some(r=>r.eventId==='expiry'&&r.status==='excluded'));
 assert.equal(modeled(run([card(4509)],[rate('key',1,4509)],{activeKeys:undefined}),'rate').length,0);
});
test('4510 first phase unknown, explicit ready grants movement only and next eligible hit; CD, after-window and overlap boundaries',()=>{
 const r=run([card(4510)],[dodge('phase',.1),dodge('ready',1,{readyBefore:{4510:true}}),dodge('cd',1.5,{readyBefore:{4510:true}}),hit('skip',1.6,{eligible:false}),hit('strike',1.7,{damageBeforeEffect:100}),hit('again',1.8,{damageBeforeEffect:100}),dodge('next',3),hit('late',5.1,{damageBeforeEffect:100}),hit('confirmed',5.2,{diveArmedBefore:true,damageBeforeEffect:100})]);
 assert.equal(modeled(r,'state').length,2);close(modeled(r,'state')[0].detail.factor,1.15);
 assert.deepEqual(modeled(r,'modifier').map(r=>r.eventId),['strike','confirmed']);close(modeled(r,'modifier')[0].detail.resultDamage,240);
 assert.ok(r.rows.some(r=>r.eventId==='phase'&&r.status==='unknown'));assert.ok(r.rows.some(r=>r.eventId==='cd'&&r.status==='excluded'));assert.ok(r.rows.some(r=>r.eventId==='late'&&r.status==='unknown'));
 const overlap=run([card(4510)],[dodge('a',1,{readyBefore:{4510:true}}),dodge('b',2),hit('h',2.1,{damageBeforeEffect:100})]);assert.equal(modeled(overlap,'modifier').length,0);
});
test('4516 explicitly confirmed ready/RNG and independently named damage basis; pair effects and unknown basis not assumed',()=>{
 const list=[target('near',2.5),target('boss',1,'boss'),target('far',2.51),target('dead',1,'normal',false)];
 const r=run([card(4516)],[dodge('no-phase',.5,{rolls:{4516:0}}),dodge('failed',1,{readyBefore:{4516:true},rolls:{4516:.3}}),
 dodge('proc',1.1,{rolls:{4516:0},bananaBase:{amount:100,basis:'independent-observed-base'},bananaTargets:list}),
 dodge('cd',1.5,{rolls:{4516:0},bananaBase:{amount:100,basis:'average-hit'},bananaTargets:list}),
 dodge('basis-missing',2.1,{rolls:{4516:0},bananaTargets:list}),dodge('rng-missing',3.1),dodge('rng-uncertain',3.2,{rolls:{4516:0},bananaTargets:list})]);
 assert.deepEqual(modeled(r,'damage').map(r=>r.detail.targetId),['near','boss']);close(modeled(r,'damage')[0].detail.amount,391.92);
 assert.ok(r.rows.some(r=>r.eventId==='basis-missing'&&r.status==='eligible'));assert.ok(r.rows.some(r=>r.eventId==='rng-uncertain'&&r.status==='unknown'));
 const pair=run([card(4516),card(27209)],[dodge('proc',1,{readyBefore:{4516:true},rolls:{4516:0},bananaBase:{amount:100,basis:'average-hit'},bananaTargets:list})]);assert.equal(modeled(pair,'damage').length,0);
});
test('4525 only supplied eligible hit and roll stuns nonbosses in range; cooldown and duration',()=>{
 const targetList=[target('normal',3),target('elite',1,'elite'),target('boss',1,'boss'),target('far',3.1)];
 const r=run([card(4525)],[hurt('false',1,{eligible:false,readyBefore:{4525:true},rolls:{4525:0},inkTargets:targetList}),hurt('proc',2,{readyBefore:{4525:true},rolls:{4525:0},inkTargets:targetList}),hurt('cd',7.9,{rolls:{4525:0},inkTargets:targetList}),hurt('fail',8,{rolls:{4525:.25},inkTargets:targetList})]);
 assert.deepEqual(modeled(r,'control').map(r=>r.detail.targetId),['normal','elite']);assert.equal(modeled(r,'control')[0].detail.until,3.5);
 assert.equal(modeled(r,'damage').length,0);assert.ok(r.rows.some(r=>r.eventId==='cd'&&r.status==='excluded'));assert.equal(modeled(r,'control')[0].provenance.descriptionSource,'local card-abilities.ts template');
});
test('4672 decoy explicitly copied fraction scenario and exact expiry, no synthetic damage or unknown flee composition',()=>{
 const list=[target('a',1),target('boss',2,'boss'),target('far',2.1)];
 const r=run([card(4672)],[dodge('start-decoy',1,{readyBefore:{4672:true}}),hit('copy-unclear',2,{damageBeforeEffect:100}),hit('copy-explicit',2.5,{damageBeforeEffect:100,copyMode:'damage-fraction'}),{...common('early',3),kind:'decoy-expire',averageHit:100,fleeFraction:1,targets:list},
 {...common('expiry',4),kind:'decoy-expire',averageHit:100,fleeFraction:1,fleeComposition:'multiplicative',targets:list}]);
 assert.equal(modeled(r,'state')[0].detail.until,4);assert.equal(modeled(r,'state')[0].provenance.descriptionVersion,'0.28.40');assert.equal(modeled(r,'damage').length,3);close(modeled(r,'damage')[0].detail.amount,30);close(modeled(r,'damage')[1].detail.amount,300);close(modeled(r,'damage')[1].detail.extra,.5);
 const unknown=run([card(4672)],[dodge('spawn',1,{readyBefore:{4672:true}}),{...common('expire',4),kind:'decoy-expire',averageHit:100,fleeFraction:1,targets:list}]);assert.equal(modeled(unknown,'damage').length,0);
});
test('unknown variants, duplicates, restricted scenarios and invalid input do not fabricate state; no V2 output',()=>{
 const r=run([card(4510,1,'a'),card(4510,2,'b'),card(6_004_516)],[dodge('test',1,{readyBefore:{4510:true,4516:true},rolls:{4516:0}})]);
 assert.equal(r.unresolved.length,3);assert.equal(r.rows.length,0);assert.equal(r.referenceOnly,true);
 const pvp=run([card(4525)],[hurt('proc',1,{readyBefore:{4525:true},rolls:{4525:0},inkTargets:[target('a',1)]})],{mode:'pvp'});assert.equal(modeled(pvp,'control').length,0);assert.equal(pvp.rows[0].status,'unknown');
 assert.throws(()=>run([card(4516)],[dodge('bad',1,{rolls:{4516:1}})]),/Invalid/);
 assert.throws(()=>run([card(4457)],[hurt('bad',1,{hpBefore:2,confirmedHpLoss:3})]),/Invalid/);
 assert.throws(()=>run([card(4509)],[rate('bad',1,4509,{duration:0})]),/Invalid/);
});
