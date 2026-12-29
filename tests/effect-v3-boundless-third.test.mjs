import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateEffectV3BoundlessThird as model,EFFECT_V3_BOUNDLESS_THIRD_SCHEMA as schema,EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED as supported,EFFECT_V3_BOUNDLESS_THIRD_KNOWN_UNSUPPORTED as unsupported} from '../src/effect-v3-boundless-third.ts';
import {resolveEffectV3Card} from '../src/effect-v3-event-contract.ts';
const c=(catalogId,level=1,slotId='card-'+catalogId)=>({catalogId,level,slotId});
const e=(id,time,kind,ctx={})=>({id,time,kind,evidence:'scenario',...ctx});
const run=(cards,events,mode='ordinary')=>model({schema,mode,cards,events:[e('start',0,'start'),...events]});
const op=(r,id,kind,status='modeled')=>r.rows.find(x=>x.eventId===id&&x.status===status&&x.detail.kind===kind)?.detail;
const status=(r,id,canonicalId,status)=>r.rows.some(x=>x.eventId===id&&x.canonicalId===canonicalId&&x.status===status);
const b={amount:100,kind:'average-hit',confirmed:true};
const t=(id,distance=0,alive=true,forwardConfirmed=true)=>({id,distance,kind:'normal',alive,forwardConfirmed});
const ctx={basis:b,originConfirmed:true,targets:[t('near',2),t('boundary',3),t('far',3.01),t('dead',1,false)]};
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);

test('27360 explicit hit readiness/RNG, actual origin and radius, exact paired conditional multiplier',()=>{
 const hit={...ctx,confirmedHit:true,readyBefore:true,roll:.099};
 const seq=[e('failed',.1,'scythe-hit',{...hit,roll:.1}),e('unknown-ready',.2,'scythe-hit',{...hit,readyBefore:undefined}),e('good',1,'scythe-hit',hit),e('early',1.5,'scythe-hit',hit),e('missing-base',2,'scythe-hit',{...hit,basis:undefined})];
 const r=run([c(27360)],seq);
 assert.ok(status(r,'failed',27360,'excluded'));assert.ok(status(r,'unknown-ready',27360,'unknown'));
 assert.deepEqual(r.rows.filter(x=>x.eventId==='good'&&x.detail.kind==='damage').map(x=>x.detail.targetId),['near','boundary']);
 close(op(r,'good','damage').amount,489.9);assert.ok(status(r,'early',27360,'unknown'));assert.ok(status(r,'missing-base',27360,'unknown'));
 assert.equal(op(r,'start','discovery').fraction,.05);
 const paired=run([c(27360),c(27225)],[e('pair',1,'scythe-hit',{...hit,pairBonusConfirmed:true})]);
 close(op(paired,'pair','damage').amount,636.87);assert.ok(paired.rows.some(x=>x.relatedSources?.[0]?.catalogId===27225));
 const missing=run([c(27360)],[e('pair',1,'scythe-hit',{...hit,pairBonusConfirmed:true})]);
 assert.ok(status(missing,'pair',27360,'unknown'));
 const ambiguous=run([c(27360),c(27225)],[e('pair',1,'scythe-hit',hit)]);
 assert.ok(status(ambiguous,'pair',27360,'unknown'));
});

test('300019 observed 8s opportunity, explicit forward geometry and max 4 selected targets, exact serpent partner',()=>{
 const event={observedOpportunity:true,lastOpportunityAt:0,basis:b,originConfirmed:true,targets:[t('front',1),t('edge',6),t('behind',2,true,false),t('far',6.01)]};
 const r=run([c(300019)],[
  e('early',7.9,'dragon-opportunity',event),
  e('dragon',8,'dragon-opportunity',event),
  e('unknown-phase',16,'dragon-opportunity',{...event,lastOpportunityAt:undefined}),
  e('too-many',16,'dragon-opportunity',{...event,lastOpportunityAt:8,targets:[1,2,3,4,5].map(i=>t(String(i),1))}),
  e('missing-forward',24,'dragon-opportunity',{...event,lastOpportunityAt:16,targets:[{...t('x'),forwardConfirmed:undefined}]})
 ]);
 assert.ok(status(r,'early',300019,'excluded'));
 assert.deepEqual(r.rows.filter(x=>x.eventId==='dragon'&&x.detail.kind==='damage').map(x=>x.detail.targetId),['front','edge']);
 close(op(r,'dragon','damage').amount,1175.76);
 assert.ok(status(r,'unknown-phase',300019,'unknown'));assert.ok(status(r,'too-many',300019,'unknown'));assert.ok(status(r,'missing-forward',300019,'unknown'));
 const paired=run([c(300019),c(300195)],[e('dragon',8,'dragon-opportunity',{...event,pairBonusConfirmed:true})]);
 close(op(paired,'dragon','damage').amount,1175.76*1.3);
 assert.equal(op(paired,'dragon','damage').basisKind,'average-hit');
});

test('300195 explicit cycle and four half-second ticks with observed phase, no automatic DPS or replay',()=>{
 const cycle={observedOpportunity:true,lastOpportunityAt:0,cycleId:'cycle1'};
 const tick=(id,time,index,extra={})=>e(id,time,'serpent-tick',{activationEventId:'cycle',cycleId:'cycle1',confirmedTick:true,tickIndex:index,firstTickAt:10.5,...ctx,...extra});
 const r=run([c(300195)],[
  e('early',9.9,'serpent-opportunity',cycle),e('cycle',10,'serpent-opportunity',cycle),
  tick('first',10.5,1),tick('bad-phase',10.9,2),tick('second',11,2),tick('duplicate',11,2),
  tick('third',11.5,3,{basis:undefined}),tick('fourth',12,4),tick('fifth',12.5,5)
 ]);
 assert.ok(status(r,'early',300195,'excluded'));
 assert.equal(op(r,'cycle','cycle').tickCount,4);
 assert.equal(op(r,'cycle','damage'),undefined);
 close(op(r,'first','damage').amount,235.15);
 assert.ok(status(r,'bad-phase',300195,'unknown'));assert.ok(status(r,'duplicate',300195,'excluded'));
 assert.ok(status(r,'third',300195,'unknown'));assert.equal(op(r,'third','tick').index,3);
 assert.equal(op(r,'fourth','tick').index,4);assert.ok(status(r,'fifth',300195,'unknown'));
 const noTicks=run([c(300195)],[e('cycle',10,'serpent-opportunity',cycle)]);
 assert.equal(noTicks.rows.filter(x=>x.detail.kind==='damage').length,0);
});

test('300148 exact displayed level formula with 8th-hit counter, explicit range stat unit, key effect inactive and cap',()=>{
 const hit={...ctx,confirmedHit:true,counterBefore:7,rangeStat:.2,rangeStatUnitConfirmed:true,keyEffectState:'inactive',targets:[t('inside',1),t('boundary',2),t('outside',2.1)]};
 const r=run([c(300148)],[
  e('earlier',.1,'tidal-hit',{...hit,counterBefore:6}),e('hit',1,'tidal-hit',hit),
  e('unknown-unit',2,'tidal-hit',{...hit,rangeStatUnitConfirmed:false}),
  e('key-active',3,'tidal-hit',{...hit,keyEffectState:'active'}),
  e('cap',4,'tidal-hit',{...hit,targets:[1,2,3,4,5,6].map(i=>t(String(i),1))})
 ]);
 assert.equal(r.cards[0].precision,'display-rounded');assert.equal(r.cards[0].params.rangeCoefficient,2.35);
 assert.equal(op(r,'earlier','counter').triggers,false);
 assert.equal(op(r,'hit','counter').after,0);
 close(op(r,'hit','damage').amount,100*2*(1+.2*2.35));
 assert.deepEqual(r.rows.filter(x=>x.eventId==='hit'&&x.detail.kind==='damage').map(x=>x.detail.targetId),['inside','boundary']);
 assert.ok(status(r,'unknown-unit',300148,'unknown'));assert.ok(status(r,'key-active',300148,'unknown'));assert.ok(status(r,'cap',300148,'unknown'));
 const high=run([c(300148,12)],[e('hit',1,'tidal-hit',hit)]);
 assert.equal(high.cards[0].params.rangeCoefficient,220.6);
 close(op(high,'hit','damage').amount,100*2*(1+.2*220.6));
});

test('300009 accepts only registered display-rounded rule and explicit eligible cast, never numerical DPS or damage',()=>{
 const cast={skillId:'synthetic-skill',confirmedCast:true,target:t('target',8),keyEffectState:'inactive'};
 const r=run([c(300009)],[
  e('unconfirmed',.1,'time-cast',{...cast,confirmedCast:undefined}),
  e('failed',.2,'time-cast',{...cast,confirmedCast:false}),
  e('eligible',1,'time-cast',cast),
  e('far',2,'time-cast',{...cast,target:t('far',8.1)})
 ]);
 assert.equal(r.cards[0].support,'known-unsupported');assert.equal(r.cards[0].precision,'display-rounded');
 assert.equal(r.cards[0].params.doubleCastCoefficient,9.8);
 assert.ok(status(r,'unconfirmed',300009,'unknown'));assert.ok(status(r,'failed',300009,'excluded'));
 assert.deepEqual(op(r,'eligible','displayed-rule','eligible'),{kind:'displayed-rule',mechanic:'時間支配 displayed coefficient only',skillId:'synthetic-skill',targetId:'target',coefficient:9.8,baseRate:.1,targetCap:1,range:8});
 assert.ok(status(r,'eligible',300009,'unknown'));assert.ok(status(r,'far',300009,'excluded'));
 assert.ok(r.rows.every(x=>x.detail.kind!=='damage'));
 const high=run([c(300009,12)],[e('eligible',1,'time-cast',cast)]);
 assert.equal(high.cards[0].params.doubleCastCoefficient,922);
});

test('all exact ordinary catalog levels; no fake raid ids, duplicate priorities or unsupported mode results',()=>{
 const ids=[...supported,...unsupported];
 for(const id of ids)for(const level of [1,6,8,12]){
  const r=run([c(id,level)],[]);assert.equal(r.cards.length,1);assert.equal(r.cards[0].registryId,id);
  if(![300009,300148].includes(id))assert.deepEqual(r.cards[0].params,resolveEffectV3Card(c(id,level)).params);
  assert.equal(r.cards[0].provenance.runtimeVerified,false);
 }
 for(const [id,level] of [[6027360,7],[300009,7],[300148,22],[300195,99]])assert.equal(run([c(id,level)],[]).unresolved.length,1);
 const dup=run([c(300195,1,'a'),c(300195,6,'b')],[]);
 assert.equal(dup.rows.length,2);assert.ok(dup.rows.every(x=>x.status==='unknown'));
 for(const mode of ['pvp','guild-war','battlefield','world-boss']){
  const r=run(ids.map(id=>c(id)),[],mode);assert.equal(r.rows.length,5);assert.ok(r.rows.every(x=>x.status==='unknown'));
 }
 assert.throws(()=>run([c(27360)],[e('bad',1,'scythe-hit',{roll:1})]),/Invalid third roll/);
});
