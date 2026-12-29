import assert from 'node:assert/strict';
import test from 'node:test';
import {EFFECT_V3_SCHEMA} from '../src/effect-v3-event-contract.ts';
import {simulateExtraTimedEffectsV3} from '../src/effect-v3-extra-timed.ts';
const event=(id,time,kind,data={})=>({id,time,kind,evidence:'scenario',...data});
const target=(id,distance=0,kind='normal',alive=true)=>({id,distance,kind,alive});
const start=event('start',0,'start'),card=(catalogId,level=1,slotId='c'+catalogId)=>({catalogId,level,slotId});
const sim=(cards,events,mode='ordinary')=>simulateExtraTimedEffectsV3({schema:EFFECT_V3_SCHEMA,mode,cards,events:[start,...events]});
const hits=(r,id)=>r.rows.filter(x=>x.eventId===id&&x.detail.kind==='damage');
test('27225 exact eight-second interval, 90-degree cone/3m geometry and treasure separate',()=>{
 const targets=[{...target('edge',3),angleFromFacing:45},{...target('angle-out',1),angleFromFacing:45.01},{...target('distance-out',3.01),angleFromFacing:0},{...target('dead',1,'normal',false),angleFromFacing:10}];
 const r=sim([card(27225)],[event('early',7,'time-rift-cast',{damageBase:100,targets}),event('valid',8,'time-rift-cast',{damageBase:100,targets}),event('missing',16,'time-rift-cast',{targets})]);
 assert.equal(r.rows[0].detail.ratio,.03);assert.deepEqual(hits(r,'valid').map(x=>x.detail.targetId),['edge']);
 assert.equal(hits(r,'valid')[0].detail.amount,100*5.8788);assert.equal(hits(r,'valid')[0].formula.inputs.multiplier,5.8788);
 assert.equal(hits(r,'early').length,0);assert.equal(hits(r,'missing').length,0);assert.equal(r.rows.at(-1).status,'unknown');
});
test('27306 only explicit confirmed strongest target times preceding 3s output, no inferred enemy or cadence',()=>{
 const r=sim([card(27306)],[event('early',9,'holy-ray',{target:target('b'),recent3SecDamage:1000,strongestConfirmed:true}),
  event('valid',10,'holy-ray',{target:target('b'),recent3SecDamage:1000,strongestConfirmed:true}),
  event('unknown',20,'holy-ray',{target:target('b'),recent3SecDamage:1000}),event('wrong',30,'holy-ray',{target:target('a'),recent3SecDamage:1000,strongestConfirmed:false})]);
 assert.equal(hits(r,'valid')[0].detail.amount,480);assert.equal(hits(r,'early').length,0);
 assert.equal(r.rows.find(x=>x.eventId==='unknown').status,'unknown');assert.equal(r.rows.at(-1).status,'excluded');
});
test('300145 6-second application creates three-second budget, never a synthetic hit; explicit payments conserve it',()=>{
 const r=sim([card(300145)],[event('early',5,'hex-apply',{target:target('a'),recent3SecDamage:1000}),
  event('application',6,'hex-apply',{target:target('a'),recent3SecDamage:1000}),
  event('unknown',6.1,'hex-payment',{applicationEventId:'application',target:target('a')}),
  event('wrong',6.3,'hex-payment',{applicationEventId:'application',target:target('b'),explicitDamage:100}),
  event('tick1',7,'hex-payment',{applicationEventId:'application',target:target('a'),explicitDamage:200}),
  event('overspend',8,'hex-payment',{applicationEventId:'application',target:target('a'),explicitDamage:401}),
  event('tick2',9,'hex-payment',{applicationEventId:'application',target:target('a'),explicitDamage:400}),
  event('expired',9.1,'hex-payment',{applicationEventId:'application',target:target('a'),explicitDamage:1})]);
 const budget=r.rows.find(x=>x.eventId==='application');assert.equal(budget.detail.kind,'periodic-budget');assert.equal(budget.detail.amount,600);assert.equal(budget.detail.until,9);
 assert.equal(hits(r,'application').length,0);assert.equal(hits(r,'tick1')[0].detail.amount,200);assert.equal(hits(r,'tick2')[0].detail.amount,400);
 assert.equal(r.rows.filter(x=>x.detail.kind==='damage').reduce((n,x)=>n+x.detail.amount,0),600);
 for(const id of ['early','unknown','wrong','overspend','expired'])assert.equal(hits(r,id).length,0);
 assert.equal(r.rows.find(x=>x.eventId==='unknown').status,'unknown');
});
test('all 22 registered levels retain reference identity; unsupported modes, malformed data and duplicate copies do not infer damage',()=>{
 for(const catalogId of [27225,27306,300145])for(let level=1;level<=22;level++){
  const r=sim([card(catalogId,level)],[]);assert.equal(r.cards[0].level,level);assert.equal(r.cards[0].catalogId,catalogId);assert.equal(r.cards[0].provenance.runtimeVerified,false);
 }
 const e=event('ray',10,'holy-ray',{target:target('a'),strongestConfirmed:true,recent3SecDamage:1000});
 assert.equal(hits(sim([card(27306)], [e],'pvp'),'ray').length,0);
 assert.equal(hits(sim([card(27306,1,'1'),card(27306,1,'2')],[e]),'ray').length,0);
 assert.throws(()=>sim([card(27306)],[{...e,recent3SecDamage:-1}]),/operand/);
 assert.throws(()=>sim([card(27306)],[e,e]),/order/);
});
