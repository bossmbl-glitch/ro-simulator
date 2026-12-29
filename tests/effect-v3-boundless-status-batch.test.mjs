import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateEffectV3BoundlessStatus as model,EFFECT_V3_BOUNDLESS_STATUS_SCHEMA as schema,EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED as ids} from '../src/effect-v3-boundless-status-batch.ts';
import {resolveEffectV3Card} from '../src/effect-v3-event-contract.ts';
const c=(catalogId,level=1,slotId='card-'+catalogId)=>({catalogId,level,slotId});
const e=(id,time,kind,ctx={})=>({id,time,kind,evidence:'scenario',...ctx});
const run=(cards,events,mode='ordinary')=>model({schema,mode,cards,events:[e('start',0,'start'),...events]});
const op=(r,id,kind)=>r.rows.find(x=>x.eventId===id&&x.status==='modeled'&&x.detail.kind===kind)?.detail;
const status=(r,id,canonicalId,status)=>r.rows.some(x=>x.eventId===id&&x.canonicalId===canonicalId&&x.status===status);
const b={amount:100,basis:'average-hit',confirmed:true};
const t=(id,distance=0,alive=true)=>({id,distance,kind:'normal',alive});
const near=[t('near',2),t('boundary',2.5),t('far',2.51),t('dead',1,false)];
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);

test('27025 explicit kill/RNG/cap, summon identity/lifetime and confirmed per-attack source',()=>{
 const kill={targetId:'killed',confirmedKill:true,roll:.19,liveSummons:2,summonId:'skeleton-1'};
 const hit={summonId:'skeleton-1',activationEventId:'summon',confirmedAttack:true,target:t('enemy'),lastAttackAt:1,basis:b};
 const r=run([c(27025)],[
  e('failed-roll',.1,'kill',{...kill,roll:.2}),
  e('cap',.2,'kill',{...kill,liveSummons:3}),
  e('unknown-roll',.3,'kill',{...kill,roll:undefined}),
  e('summon',1,'kill',kill),
  e('early',1.9,'skeleton-hit',hit),
  e('bite',2,'skeleton-hit',hit),
  e('dead',3,'skeleton-hit',{...hit,lastAttackAt:2,target:t('enemy',0,false)}),
  e('unknown-basis',4,'skeleton-hit',{...hit,lastAttackAt:3,basis:undefined}),
  e('expiry',11,'skeleton-hit',{...hit,lastAttackAt:10}),
  e('expired',11.1,'skeleton-hit',{...hit,lastAttackAt:10})
 ]);
 assert.ok(status(r,'failed-roll',27025,'excluded'));assert.ok(status(r,'cap',27025,'excluded'));assert.ok(status(r,'unknown-roll',27025,'unknown'));
 assert.equal(op(r,'summon','summon').until,11);assert.equal(op(r,'summon','summon').maxLive,3);
 assert.ok(status(r,'early',27025,'excluded'));close(op(r,'bite','damage').amount,97.98);
 assert.equal(op(r,'bite','damage').radius,null);assert.ok(status(r,'dead',27025,'excluded'));
 assert.ok(status(r,'unknown-basis',27025,'unknown'));assert.ok(status(r,'expiry',27025,'unknown'));assert.ok(status(r,'expired',27025,'excluded'));
 assert.equal(op(r,'start','discovery').fraction,.03);assert.equal(op(r,'start','discovery').alreadyInCardPanel,true);
});

test('27125 confirmed positive hurt/roll/readiness, explicit maximum HP owner and actual nearby targets',()=>{
 const hurt={confirmedHit:true,confirmedHpLoss:10,readyBefore:{27125:true},roll:.049,flameBasis:{amount:1000,owner:'player',confirmed:true},targets:near};
 const r=run([c(27125)],[
  e('zero',.1,'hurt',{...hurt,confirmedHpLoss:0}),
  e('failed',.2,'hurt',{...hurt,roll:.05}),
  e('flame',1,'hurt',hurt),
  e('contradict-cd',1.5,'hurt',hurt),
  e('missing-owner',2,'hurt',{...hurt,flameBasis:undefined}),
  e('target-only',3,'hurt',{...hurt,flameBasis:{amount:2000,owner:'target',targetId:'near',confirmed:true}})
 ]);
 assert.ok(status(r,'zero',27125,'unknown'));assert.ok(status(r,'failed',27125,'excluded'));
 assert.deepEqual(r.rows.filter(x=>x.eventId==='flame'&&x.detail.kind==='damage').map(x=>[x.detail.targetId,x.detail.amount]),[['near',24],['boundary',24]]);
 assert.ok(status(r,'contradict-cd',27125,'unknown'));assert.ok(status(r,'missing-owner',27125,'unknown'));
 assert.equal(op(r,'target-only','damage').amount,48);assert.ok(status(r,'target-only',27125,'unknown'));
 assert.equal(r.rows.filter(x=>x.eventId==='target-only'&&x.detail.kind==='damage').length,1);
});

test('27209 explicit target-specific poison stacks and confirmed per-second ticks; refresh/expiry unknown',()=>{
 const hit={targetId:'target-a',confirmedHit:true,activeStacksBefore:4,stackStateConfirmed:true};
 const tick={targetId:'target-a',confirmedTick:true,activeStacks:5,stackStateConfirmed:true,basis:b};
 const r=run([c(27209)],[
  e('unconfirmed',.1,'poison-hit',{...hit,confirmedHit:undefined}),
  e('max',1,'poison-hit',hit),
  e('capped',2,'poison-hit',{...hit,activeStacksBefore:5}),
  e('tick',3,'poison-tick',tick),
  e('duplicate',3.5,'poison-tick',tick),
  e('other-target',3.5,'poison-tick',{...tick,targetId:'target-b',activeStacks:2}),
  e('zero',4,'poison-tick',{...tick,activeStacks:0}),
  e('unknown-basis',5,'poison-tick',{...tick,basis:undefined})
 ]);
 assert.ok(status(r,'unconfirmed',27209,'unknown'));
 assert.deepEqual(op(r,'max','stack'),{kind:'stack',mechanic:'女王之針',targetId:'target-a',before:4,after:5,documentedDurationSeconds:5,expiresAt:null});
 assert.ok(status(r,'capped',27209,'unknown'));
 close(op(r,'tick','damage').amount,146.95);assert.ok(status(r,'duplicate',27209,'unknown'));
 close(op(r,'other-target','damage').amount,58.78);
 assert.ok(status(r,'zero',27209,'excluded'));assert.ok(status(r,'unknown-basis',27209,'unknown'));
});

test('27224 shield capacity is not damage; exact confirmed break once with explicit basis and targets',()=>{
 const hurt={confirmedHit:true,confirmedHpLoss:10,readyBefore:{27224:true},maxHp:1000,shieldId:'shield-1',existingShield:false};
 const broken={shieldId:'shield-1',activationEventId:'shield',confirmedBreak:true,basis:b,targets:[t('near',3),t('far',3.01),t('dead',2,false)]};
 const r=run([c(27224)],[
  e('refresh',.1,'hurt',{...hurt,existingShield:true}),
  e('shield',1,'hurt',hurt),
  e('same-time',1,'shield-break',broken),
  e('wrong-source',1.5,'shield-break',{...broken,activationEventId:'wrong'}),
  e('break',2,'shield-break',broken),
  e('again',3,'shield-break',broken),
  e('shield2',7,'hurt',{...hurt,shieldId:'shield-2'}),
  e('unknown-basis',8,'shield-break',{...broken,shieldId:'shield-2',activationEventId:'shield2',basis:undefined})
 ]);
 assert.ok(status(r,'refresh',27224,'unknown'));
 close(op(r,'shield','shield').capacity,98);assert.equal(op(r,'shield','damage'),undefined);
 assert.ok(status(r,'same-time',27224,'unknown'));assert.ok(status(r,'wrong-source',27224,'unknown'));
 close(op(r,'break','damage').amount,391.92);
 assert.equal(r.rows.filter(x=>x.eventId==='break'&&x.detail.kind==='damage').length,1);
 assert.ok(status(r,'again',27224,'excluded'));assert.ok(status(r,'unknown-basis',27224,'unknown'));
});

test('27298 exact level display-rounded formula on explicitly counted tenth triggering hit and armor points',()=>{
 const hit={targetId:'target',confirmedHit:true,counterBefore:9,armorPoints:10,basis:{...b,basis:'triggering-hit'}};
 const r=run([c(27298)],[
  e('no-count',.1,'armor-hit',{...hit,counterBefore:undefined}),
  e('not-tenth',.2,'armor-hit',{...hit,counterBefore:8}),
  e('trigger',1,'armor-hit',hit),
  e('unknown-armor',2,'armor-hit',{...hit,armorPoints:undefined}),
  e('wrong-basis',3,'armor-hit',{...hit,basis:b})
 ]);
 assert.equal(r.cards[0].precision,'display-rounded');assert.equal(r.cards[0].params.armorCoefficient,3.66);
 assert.ok(status(r,'no-count',27298,'unknown'));
 assert.deepEqual(op(r,'not-tenth','counter'),{kind:'counter',mechanic:'岩甲重擊',before:8,after:9,required:10,triggers:false});
 assert.equal(op(r,'not-tenth','damage'),undefined);
 close(op(r,'trigger','damage').amount,100*3*(1+.1*3.66));
 assert.equal(op(r,'trigger','counter').after,0);
 assert.ok(status(r,'unknown-armor',27298,'unknown'));assert.ok(status(r,'wrong-basis',27298,'unknown'));
 const high=run([c(27298,12)],[e('high',1,'armor-hit',hit)]);
 close(high.cards[0].params.armorCoefficient,344.5);
 close(op(high,'high','damage').amount,100*3*(1+.1*344.5));
});

test('exact ordinary boundless identity/level, duplicate handling and unsupported modes',()=>{
 for(const id of ids)for(const level of [1,6,8,12]){
  const r=run([c(id,level)],[]);
  assert.equal(r.cards.length,1);assert.equal(r.cards[0].registryId,id);assert.equal(r.cards[0].level,level);
  if(id!==27298)assert.deepEqual(r.cards[0].params,resolveEffectV3Card(c(id,level)).params);
  assert.equal(r.cards[0].provenance.runtimeVerified,false);
 }
 for(const [id,level] of [[6027025,7],[27025,7],[27025,22],[27298,99]])assert.equal(run([c(id,level)],[]).unresolved.length,1);
 const dup=run([c(27209,1,'copy1'),c(27209,6,'copy2')],[]);
 assert.equal(dup.rows.length,2);assert.ok(dup.rows.every(r=>r.status==='unknown'));
 for(const mode of ['pvp','guild-war','battlefield','world-boss']){
  const r=run(ids.map(id=>c(id)),[],mode);assert.equal(r.rows.length,5);assert.ok(r.rows.every(x=>x.status==='unknown'));
 }
 assert.throws(()=>run([c(27125)],[e('bad',1,'hurt',{roll:1})]),/Invalid boundless evidence/);
});
