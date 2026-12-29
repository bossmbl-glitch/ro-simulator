import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateEffectV3SurvivalBatch as model,EFFECT_V3_SURVIVAL_SCHEMA as schema,EFFECT_V3_SURVIVAL_IMPLEMENTED} from '../src/effect-v3-survival-batch.ts';
import {resolveEffectV3Card} from '../src/effect-v3-event-contract.ts';
const c=(catalogId,level=1,slotId='card-'+catalogId)=>({catalogId,level,slotId});
const e=(id,time,kind,context={})=>({id,time,kind,evidence:'scenario',...context});
const run=(cards,events,mode='ordinary')=>model({schema,mode,cards,events:[e('start',0,'start'),...events]});
const detail=(r,id,kind,mechanic)=>r.rows.find(row=>row.eventId===id&&row.status==='modeled'&&row.detail.kind===kind&&(mechanic===undefined||row.detail.mechanic===mechanic))?.detail;
const status=(r,id,canonicalId,status)=>r.rows.some(row=>row.eventId===id&&row.canonicalId===canonicalId&&row.status===status);
const t=(id,distance,alive=true,kind='normal')=>({id,distance,alive,kind});

test('4143 strictly low HP, explicit health check, timed mitigation and confirmed capped recovery only',()=>{
 const r=run([c(4143)],[
  e('at-boundary',1,'health-check',{confirmedCheck:true,hpAtCheck:400,maxHp:1000,readyBefore:{4143:true}}),
  e('unknown-ready',2,'health-check',{confirmedCheck:true,hpAtCheck:399,maxHp:1000}),
  e('check',3,'hurt',{hpBefore:450,confirmedHpLoss:100,hpAtCheck:350,maxHp:1000,healthCheckConfirmed:true,readyBefore:{4143:true}}),
  e('tick',4,'heal-tick',{activationEventId:'check',confirmedTick:true,hpAtCheck:990,maxHp:1000}),
  e('duplicate-tick',4.5,'heal-tick',{activationEventId:'check',confirmedTick:true,hpAtCheck:990,maxHp:1000}),
  e('tick-cap-unknown',5,'heal-tick',{activationEventId:'check',confirmedTick:true,maxHp:1000}),
  e('wrong-source',6,'heal-tick',{activationEventId:'other',confirmedTick:true,maxHp:1000}),
  e('expiry-boundary',9,'heal-tick',{activationEventId:'check',confirmedTick:true,maxHp:1000}),
  e('cooldown',10,'health-check',{confirmedCheck:true,hpAtCheck:200,maxHp:1000,readyBefore:{4143:true}}),
  e('ready-again',43,'health-check',{confirmedCheck:true,hpAtCheck:200,maxHp:1000,readyBefore:{4143:true}})
 ]);
 assert.ok(status(r,'at-boundary',4143,'excluded'));
 assert.ok(status(r,'unknown-ready',4143,'unknown'));
 assert.deepEqual(detail(r,'check','survival','mitigation'),{kind:'survival',mechanic:'mitigation',rate:.25,duration:6,until:9});
 assert.equal(detail(r,'check','heal-rate').rate,.03);
 assert.equal(detail(r,'tick','survival','heal').requestedHp,30);
 assert.equal(detail(r,'tick','survival','heal').appliedHp,10);
 assert.ok(status(r,'duplicate-tick',4143,'excluded'));
 assert.equal(detail(r,'tick-cap-unknown','survival','heal').appliedHp,undefined);
 assert.ok(status(r,'wrong-source',4143,'unknown'));
 assert.ok(status(r,'expiry-boundary',4143,'unknown'));
 assert.ok(status(r,'cooldown',4143,'unknown'));
 assert.equal(detail(r,'ready-again','heal-rate').until,49);
});

test('4197 exact positive fatal incoming hit after competing mitigation, retained HP and invulnerability separate',()=>{
 const r=run([c(4197)],[
  e('not-fatal',1,'hurt',{hpBefore:50,damageBeforeEffect:49,fatalCheckConfirmed:true,readyBefore:{4197:true}}),
  e('unknown-priority',2,'hurt',{hpBefore:50,damageBeforeEffect:50,readyBefore:{4197:true}}),
  e('fatal',3,'hurt',{hpBefore:50,damageBeforeEffect:50,fatalCheckConfirmed:true,readyBefore:{4197:true}}),
  e('not-ready',4,'hurt',{hpBefore:1,damageBeforeEffect:2,fatalCheckConfirmed:true,readyBefore:{4197:false}}),
  e('ready-again',93,'hurt',{hpBefore:1,damageBeforeEffect:2,fatalCheckConfirmed:true,readyBefore:{4197:true}})
 ]);
 assert.ok(status(r,'not-fatal',4197,'excluded'));
 assert.ok(status(r,'unknown-priority',4197,'unknown'));
 assert.equal(detail(r,'fatal','survival','fatal-protection').retainedHp,1);
 assert.equal(detail(r,'fatal','survival','immunity').until,4.5);
 assert.ok(status(r,'not-ready',4197,'excluded'));
 assert.ok(detail(r,'ready-again','survival','fatal-protection'));
 assert.ok(r.rows.every(row=>row.detail.kind!=='damage'));
});

test('4372 low HP shield capacity separate from player-origin burst, no unqualified/ghost hits',()=>{
 const context={confirmedCheck:true,hpAtCheck:490,maxHp:1000,readyBefore:{4372:true},averageHit:100,targets:[t('near',2),t('boundary',3,true,'boss'),t('far',3.01),t('dead',1,false)]};
 const r=run([c(4372)],[
  e('boundaryHP',1,'health-check',{...context,hpAtCheck:500}),
  e('zero-loss',2,'hurt',{...context,confirmedHpLoss:0,healthCheckConfirmed:true}),
  e('shield',3,'health-check',context),
  e('shield-unknown-damage',28,'health-check',{...context,averageHit:undefined,targets:undefined})
 ]);
 assert.ok(status(r,'boundaryHP',4372,'excluded'));assert.ok(status(r,'zero-loss',4372,'excluded'));
 assert.deepEqual(detail(r,'shield','shield'),{kind:'shield',mechanic:'low HP shield',capacity:250,maxHp:1000,rate:.25,duration:6,until:9});
 assert.deepEqual(r.rows.filter(row=>row.eventId==='shield'&&row.detail.kind==='damage').map(row=>[row.detail.targetId,row.detail.amount]),[['near',200],['boundary',200]]);
 assert.equal(detail(r,'shield-unknown-damage','shield').capacity,250);
 assert.ok(status(r,'shield-unknown-damage',4372,'unknown'));
});

test('4490 exact dodge, buff and charge ledger, triggering-hit chain cap, 4263 pair and refresh uncertainty',()=>{
 const dodge=e('dodge',1,'dodge',{successful:true,readyBefore:{4490:true}});
 const fox=(id,time,chargesBefore,extras={})=>e(id,time,'fox-hit',{activationEventId:'dodge',eligibleHitConfirmed:true,chargesBefore,damageBasis:80,chainTargets:[t('a',1),t('b',4),t('c',1),t('d',1)],...extras});
 const seq=[e('failed',.5,'dodge',{successful:false,readyBefore:{4490:true}}),dodge,
  fox('same-time',1,3),fox('wrong-count',1.1,2),fox('first',2,3),fox('second',3,2),fox('third',4,1),fox('empty',4.1,0),fox('expiry',5,0)];
 const ordinary=run([c(4490)],seq);
 assert.ok(status(ordinary,'failed',4490,'excluded'));
 assert.equal(detail(ordinary,'dodge','modifier').factor,1.1);
 assert.equal(detail(ordinary,'dodge','charges').after,3);
 assert.ok(status(ordinary,'same-time',4490,'unknown'));
 assert.ok(status(ordinary,'wrong-count',4490,'unknown'));
 assert.equal(detail(ordinary,'first','charges').after,2);
 assert.equal(ordinary.rows.filter(r=>r.eventId==='first'&&r.detail.kind==='damage').length,3);
 assert.equal(detail(ordinary,'first','damage').amount,40);
 assert.equal(detail(ordinary,'third','charges').after,0);
 assert.ok(status(ordinary,'empty',4490,'excluded'));assert.ok(status(ordinary,'expiry',4490,'unknown'));
 const paired=run([c(4490),c(4263)],seq);
 assert.equal(detail(paired,'dodge','modifier').factor,1.15);
 assert.equal(detail(paired,'dodge','charges').bounceCap,5);
 assert.equal(paired.rows.filter(r=>r.eventId==='first'&&r.detail.kind==='damage').length,4);
 assert.ok(paired.rows.some(r=>r.relatedSources?.some(c=>c.catalogId===4263)));
 const refresh=run([c(4490)],[dodge,e('again',7,'dodge',{successful:true,readyBefore:{4490:true}}),e('hit',8,'fox-hit',{activationEventId:'again',eligibleHitConfirmed:true,chargesBefore:3,damageBasis:80,chainTargets:[t('a',1)]})]);
 assert.ok(status(refresh,'again',4490,'unknown'));
 assert.ok(status(refresh,'hit',4490,'unknown'));
 const geometry=run([c(4490)],[dodge,fox('hit',2,3,{chainTargets:[t('a',1),t('out',4.1),t('later',1)]})]);
 assert.deepEqual(geometry.rows.filter(r=>r.detail.kind==='damage').map(r=>r.detail.targetId),['a']);
 assert.ok(status(geometry,'hit',4490,'unknown'));
});

test('4983 successful dodge explicit one-second interval, requested/capped heal; all nonordinary modes unknown',()=>{
 const events=[e('failed',1,'dodge',{successful:false,readyBefore:{4983:true},hpAtCheck:500,maxHp:1000}),
 e('good',2,'dodge',{successful:true,readyBefore:{4983:true},hpAtCheck:995,maxHp:1000}),
 e('too-soon',2.5,'dodge',{successful:true,readyBefore:{4983:true},hpAtCheck:900,maxHp:1000}),
 e('ready',3,'dodge',{successful:true,readyBefore:{4983:true},hpAtCheck:900,maxHp:1000}),
 e('no-max',4,'dodge',{successful:true,readyBefore:{4983:true}})];
 const r=run([c(4983)],events);
 assert.ok(status(r,'failed',4983,'excluded'));
 assert.deepEqual(detail(r,'good','survival','heal'),{kind:'survival',mechanic:'heal',rate:.01,requestedHp:10,appliedHp:5});
 assert.ok(status(r,'too-soon',4983,'unknown'));
 assert.equal(detail(r,'ready','survival','heal').appliedHp,10);
 assert.ok(status(r,'no-max',4983,'unknown'));
 for(const mode of ['pvp','guild-war','battlefield','world-boss']){
  const restricted=run(EFFECT_V3_SURVIVAL_IMPLEMENTED.map(id=>c(id)),events,mode);
  assert.equal(restricted.rows.length,5);assert.ok(restricted.rows.every(r=>r.status==='unknown'&&r.eventId==='start'));
 }
});

test('exact legal ordinary/raid levels, duplicates and invalid inputs fail closed, source level parameters preserved',()=>{
 for(const [id,level] of [[4143,6],[4197,12],[4372,8],[4490,12],[4983,5],[6004143,7],[30004983,13],[6004983,22]]){
  const r=run([c(id,level)],[]);
  assert.equal(r.cards.length,1);
  assert.deepEqual(r.cards[0].params,resolveEffectV3Card(c(id,level)).params);
  assert.equal(r.cards[0].catalogId,id);
  assert.equal(r.cards[0].provenance.runtimeVerified,false);
 }
 for(const [id,level] of [[1004143,1],[6004372,7],[6004143,6],[30004983,14],[4143,7],[4490,22],[4143,99]]){
  const r=run([c(id,level)],[]);assert.equal(r.unresolved.length,1);assert.equal(r.cards.length,0);
 }
 const dup=run([c(4143,1),c(6004143,7)],[]);
 assert.equal(dup.rows.length,2);assert.ok(dup.rows.every(r=>r.status==='unknown'));
 const partnerDup=run([c(4490),c(4263,1,'p1'),c(4263,5,'p2')],[]);
 assert.ok(status(partnerDup,'start',4490,'unknown'));
 assert.throws(()=>run([c(4983)],[e('bad',1,'dodge',{successful:true,maxHp:0})]),/Invalid max HP/);
 assert.throws(()=>run([c(4372)],[e('bad',1,'health-check',{targets:[t('a',1),t('a',2)]})]),/Invalid target list/);
});
