import assert from 'node:assert/strict';
import {test} from 'node:test';
import {INDEPENDENT_ADDITIONS_SCHEMA,independentAdditionConfigurationKey,independentAdditionalDamage} from '../src/independent-additional-damage.ts';

const card=(catalogId,slotId='slot-'+catalogId,lap=1)=>({slotId,catalogId,key:catalogId+':0:'+lap,lap,plus:0});
const source={captureId:'capture-a',roleId:'role-a',schemeId:'scheme-2',actorId:'player-a',mode:'ordinary',cards:[card(4144),card(4318),card(4994)]};
const targets=(id='live-a')=>[{id,kind:'normal',distance:1,alive:true},{id:'outside-'+id,kind:'normal',distance:20,alive:true}];
const kill=(id,time,frozenAtDeath,roll,ctx={})=>({id,time,evidence:'scenario',kind:'kill',confirmed:true,originId:'dead-'+id,targetId:'dead-'+id,targetKind:'normal',cause:'ordinary',basisId:'avg-a',targetListConfirmed:true,targets:targets(),checks:{'4318':{frozenAtDeath},'4994':{roll}},...ctx});
const revive=(id='revive',time=3)=>({id,time,evidence:'scenario',kind:'revive',confirmed:true,originId:source.actorId,basisId:'avg-a',targetListConfirmed:true,targets:targets(),checks:{'4144':{firstRevivalConfirmed:true}}});
const manifest=(identity=source,events=[kill('k1',1,true,.9),kill('k2',2,false,0),revive()])=>({
 ...identity,schema:INDEPENDENT_ADDITIONS_SCHEMA,duration:10,evidence:'scenario',completeSpecialRosterConfirmed:true,explicitRelevantEventStreamConfirmed:true,noFeedbackConfirmed:true,
 basis:{id:'avg-a',configurationKey:independentAdditionConfigurationKey(identity),amount:100,kind:'average-hit',unit:'damage',confirmedPreEffects:true},events});
const denied=(x,match)=>{const r=independentAdditionalDamage(x);assert.equal(r.status,'rejected',r.reason);assert.equal(r.subtotal,null);assert.equal(r.v2Dps,null);assert.equal(r.fullDamage,null);assert.deepEqual(r.rows,[]);assert.match(r.reason,match);};
test('one manifest with all three independent added-damage effects, same pre-effect basis and genuine handler source rows',()=>{
 const input=manifest(),before=structuredClone(input),r=independentAdditionalDamage(input);
 assert.equal(r.status,'subtotal',r.reason);assert.equal(r.subtotal,1313);assert.equal(r.v2Dps,null);assert.equal(r.fullDamage,null);
 assert.deepEqual(r.rows.map(x=>[x.eventId,x.card.catalogId,x.targetId,x.base,x.multiplier,x.amount]),[
  ['k1',4318,'live-a',100,3,300],['k2',4994,'live-a',100,2.13,213],['revive',4144,'live-a',100,8,800]]);
 assert.ok(r.rows.every(x=>x.basisId==='avg-a'&&x.provenance.runtimeVerified===false));
 assert.equal(r.rows[0].sourceSchema,'jerry-effect-hit-replay-v3.1');
 assert.equal(r.rows[1].sourceSchema,'jerry-effect-events-v3.1');
 assert.ok(r.notCounted.some(x=>x.cardId===4144&&x.kind==='survival'));
 assert.deepEqual(input,before);assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.rows[0]));
});
test('same event/target overlap or simultaneous distinct event/target overlap refuses entire subtotal, no partial rows',()=>{
 denied(manifest(source,[kill('both',1,true,0),revive()]),/Overlapping positive/);
 denied(manifest(source,[kill('a',1,true,.9),kill('b',1,false,0),revive()]),/Overlapping positive/);
});
test('missing roll/frozen state/shared basis, scope mismatch, mixed event evidence and out-of-window are not guessed',()=>{
 const m=manifest();
 denied({...m,events:[kill('valid',1,true,.99),kill('missing',2,false,undefined)]},/roll/);
 denied({...m,events:[kill('missing',1,undefined,.9)]},/frozen-at-death/);
 denied({...m,basis:{...m.basis,amount:undefined}},/basis/);
 denied({...m,basis:{...m.basis,configurationKey:'other-profile'}},/basis/);
 denied({...m,captureId:'other-capture'},/basis/);
 denied({...m,events:[kill('other',1,false,0,{basisId:'other'})]},/out-of-window event/);
 denied({...m,events:[kill('late',10,false,0)]},/out-of-window event/);
 denied({...m,events:[kill('mix',1,false,0,{evidence:'observed'})]},/mixed/);
 denied({...m,mode:'pvp'},/mode/);
});
test('unknown/undeclared or duplicated card, card alias, illegal rank, added undeclared check and wrong rank-key reject',()=>{
 const m=manifest();
 denied({...m,cards:[card(4318),card(4318,'duplicate'),card(4994)]},/duplicate/);
 denied({...m,cards:[card(4318),card(34004318,'raid-alias'),card(4994)]},/alias/);
 denied({...m,cards:[card(4318),card(4995)]},/Unregistered/);
 denied({...m,cards:[card(4318,undefined,7)]},/Illegal ordinary rank/);
 denied({...m,cards:[{...card(4318),key:'4318:0:2'}]},/key\/version mismatch/);
 const onlyFire={...source,cards:[card(4994)]};
 denied(manifest(onlyFire,[kill('not-equipped',1,false,0)]),/undeclared \/ unequipped/);
 denied(manifest(source,[kill('undeclared',1,false,0,{checks:{'4994':{roll:0}}})]),/Missing relevant condition/);
});
test('only ordinary kills and explicit first revival count; missing target geometry, recursion or large-buff kill refuse',()=>{
 const m=manifest();
 denied({...m,events:[kill('recursive',1,false,0,{cause:'firecracker4994'})]},/ordinary cause/);
 denied({...m,events:[kill('elite',1,false,0,{targetKind:'elite'})]},/Large firecracker/);
 denied({...m,events:[kill('not-confirmed',1,false,0,{confirmed:false})]},/Invalid/);
 denied({...m,events:[revive('first',1),revive('again',2)]},/first revival/);
 denied({...m,events:[kill('missing-targets',1,false,0,{targetListConfirmed:false})]},/Invalid/);
 denied({...m,events:[kill('dup-target',1,false,0,{targets:[...targets(),...targets()]})]},/duplicate or inconsistent target/);
 denied({...m,events:[kill('dup-event',1,false,0),kill('dup-event',2,false,0)]},/duplicated/);
 denied({...m,events:[kill('bad-origin',1,false,0,{originId:'wrong'})]},/origin/);
});
test('no positive rows yields null independent subtotal rather than a zero total DPS',()=>{
 const m=manifest(source,[kill('no-proc',1,false,.99)]),r=independentAdditionalDamage(m);
 assert.equal(r.status,'no-positive',r.reason);assert.equal(r.subtotal,null);assert.deepEqual(r.rows,[]);assert.equal(r.notCounted.length,2);assert.equal(r.fullDamage,null);
});
