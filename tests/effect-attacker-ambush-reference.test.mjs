import test from 'node:test';
import assert from 'node:assert/strict';
import {ATTACKER_AMBUSH_REFERENCE_SCHEMA,replayAttackerAmbush} from '../src/effect-attacker-ambush-reference.ts';
const card=(id,level=1,slotId=String(id))=>({catalogId:id,level,slotId});
const value=amount=>({amount,confirmed:true});
const hurt=(id,time,attackerId,patch={})=>({id,time,kind:'hurt',attackerId,evidence:'scenario',actualHit:true,attackerReadyBefore:true,beforeShield:value(100),hpLoss:value(40),maxHp:value(1000),...patch});
const hit=(id,time,patch={})=>({id,time,kind:'ambush-hit',targetId:'enemy',evidence:'scenario',eligibleHit:true,phase:'opening',readyBefore:true,quietWindowConfirmed:true,quietSeconds:3,beforeAmbush:value(100),...patch});
const run=(cards,events,patch={})=>replayAttackerAmbush({schema:ATTACKER_AMBUSH_REFERENCE_SCHEMA,mode:'ordinary',baseEffectOnlyConfirmed:true,cards,events:[{id:'start',kind:'start',time:0,evidence:'scenario'},...events],...patch});
const detail=(r,kind)=>r.rows.filter(x=>x.detail.kind===kind);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);

test('guard uses explicit actual attacker, separate cooldown and two alternative bases; no actual damage or applied shield generated',()=>{
 const r=run([card(4673)],[hurt('one',1,'A'),hurt('two',1.1,'B'),hurt('three',1.2,'A'),hurt('four',1.5,'A'),hurt('five',1.6,'A',{cooldownBoundaryConfirmed:true})]);
 const rows=detail(r,'guard-basis-comparison');
 assert.deepEqual(rows.map(x=>[x.eventId,x.detail.attackerId]),[['one','A'],['two','B'],['five','A']]);
 assert.equal(rows[0].status,'eligible');assert.equal(rows[0].detail.basisUnresolved,true);
 assert.deepEqual(rows[0].detail.alternatives,[{basis:'pre-shield',input:100,projectedAmount:80},{basis:'hp-loss',input:40,projectedAmount:32}]);
 assert.deepEqual(rows[0].detail.nominalShield,{maxHp:1000,fraction:.03,amount:30,notApplied:true});
 assert.ok(r.rows.some(x=>x.eventId==='three'&&x.status==='unknown'));assert.ok(r.rows.some(x=>x.eventId==='four'&&x.status==='unknown'));
 assert.equal(r.referenceOnly,true);assert.equal(rows[0].provenance.runtimeVerified,false);
});
test('full absorption remains eligible without converting zero HP loss into a verified reflection amount',()=>{
 const r=run([card(4673,6)],[hurt('full',1,'A',{hpLoss:value(0),shieldFullyAbsorbed:true}),
 hurt('no-basis',1.1,'B',{beforeShield:undefined,hpLoss:undefined,maxHp:undefined}),
 hurt('ambiguous',1.2,'B'),hurt('unknown-attacker',2,undefined),
 hurt('not-hit',3,'C',{actualHit:false,hpLoss:value(0)}),hurt('cd-unknown',4,'D',{attackerReadyBefore:undefined}),hurt('cd-no',5,'D',{attackerReadyBefore:false}),hurt('contradiction',6,'E',{shieldFullyAbsorbed:true})]);
 const x=detail(r,'guard-basis-comparison');assert.equal(x.length,1);assert.equal(x[0].eventId,'full');
 close(x[0].detail.alternatives[0].projectedAmount,97.46);assert.equal(x[0].detail.alternatives[1].projectedAmount,0);
 close(x[0].detail.nominalShield.amount,36.5);
 for(const id of ['ambiguous','unknown-attacker','cd-unknown','contradiction'])assert.ok(r.rows.some(row=>row.eventId===id&&row.status==='unknown'),id);
 for(const id of ['not-hit','cd-no'])assert.ok(r.rows.some(row=>row.eventId===id&&row.status==='excluded'),id);
 assert.ok(r.rows.some(row=>row.eventId==='no-basis'&&row.status==='eligible'));
});
test('ambush requires independently confirmed opening or rearm, no-damage duration, boundary and explicit before-hit basis',()=>{
 const r=run([card(4678,6)],[hit('unconfirmed',0,{readyBefore:undefined}),hit('short',1,{quietSeconds:1}),hit('border',2.5,{quietSeconds:2.5}),hit('confirmed',3.5,{quietSeconds:2.5,quietBoundaryConfirmed:true}),hit('open-again',4),hit('unknown-rearm',5,{phase:'rearm',readyBefore:undefined}),hit('rearm',6.6,{phase:'rearm',quietSeconds:3}),hit('factor-only',7,{phase:'rearm',beforeAmbush:undefined})]);
 const x=detail(r,'ambush-multiplier');assert.deepEqual(x.map(row=>row.eventId),['confirmed','rearm','factor-only']);
 assert.equal(x[0].detail.factor,2.462);close(x[0].detail.increment,146.2);close(x[0].detail.result,246.2);
 assert.equal(x[0].detail.splashUnmodeled,true);assert.equal(x[2].status,'eligible');assert.equal(x[2].detail.result,undefined);
 for(const id of ['unconfirmed','border','open-again','unknown-rearm'])assert.ok(r.rows.some(row=>row.eventId===id&&row.status==='unknown'),id);
 assert.ok(r.rows.some(row=>row.eventId==='short'&&row.status==='excluded'));
});
test('ambush does not infer whether a shield-absorbed hit counts as effective hurt, including simultaneous order',()=>{
 const r=run([card(4673),card(4678)],[hurt('shield-unknown',1,'A',{hpLoss:value(0),shieldFullyAbsorbed:true}),hit('unknown',3,{quietSeconds:2.8}),
 hurt('hurt-explicit-no',4,'A',{hpLoss:value(0),shieldFullyAbsorbed:true,effectiveHurt:false}),hit('allowed',6.6,{phase:'after-hurt',quietSeconds:2.6,quietBoundaryConfirmed:true}),
 hurt('real-hurt',7,'A',{effectiveHurt:true}),hit('contradicts',8,{phase:'after-hurt',quietSeconds:3}),
 hit('same-before',10.5,{phase:'rearm',quietSeconds:3}),hurt('same-hurt-after',10.5,'A',{effectiveHurt:false}),
 hit('same-known',13,{phase:'rearm',quietSeconds:2.5,quietBoundaryConfirmed:true,orderConfirmed:true}),hurt('same-known-after',13,'A',{effectiveHurt:true})]);
 assert.deepEqual(detail(r,'ambush-multiplier').map(x=>x.eventId),['allowed','same-known']);
 for(const id of ['unknown','contradicts','same-before'])assert.ok(r.rows.some(x=>x.eventId===id&&x.status==='unknown'),id);
 assert.ok(detail(r,'guard-basis-comparison').some(x=>x.eventId==='shield-unknown'));
});
test('unknown mode, modifiers, duplicate or offset fail closed; malformed values rejected',()=>{
 for(const patch of [{mode:'pvp'},{baseEffectOnlyConfirmed:undefined},{baseEffectOnlyConfirmed:false}]){
  const r=run([card(4673),card(4678)],[hurt('hurt',1,'A'),hit('hit',3)],patch);
  assert.equal(r.rows.length,2);assert.ok(r.rows.every(x=>x.status==='unknown'));assert.equal(detail(r,'guard-basis-comparison').length,0);assert.equal(detail(r,'ambush-multiplier').length,0);
 }
 const r=run([card(4673),card(6_004_673),card(4678,1,'one'),card(4678,1,'two')],[hurt('hurt',1,'A'),hit('hit',3)]);
 assert.equal(r.unresolved.length,4);assert.equal(r.rows.length,0);
 assert.throws(()=>run([card(4673)],[hurt('bad',1,'A',{beforeShield:{amount:100,confirmed:false}})]),/Invalid/);
 assert.throws(()=>run([card(4678)],[hit('bad',3,{quietSeconds:NaN})]),/Invalid/);
});
