import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};import {frozenJerryReference,frozenJerryCatalogBundle} from '../src/jerry-reference-checkpoint.ts';import {prepareLatestExplicitCardEvents} from '../src/latest-explicit-card-events.ts';
const s=frozenJerryReference(index),read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+s.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),s.packs[k].sha256);return JSON.parse(raw)};
const b=frozenJerryCatalogBundle(s,read('catalog'),read('mechanics')),model=prepareLatestExplicitCardEvents(s,b);assert.ok(model);
const base={rank:22,singleCardConfirmed:true,ordinaryModeConfirmed:true,eventConfirmed:true};
const observed={basisConfirmed:true,basis:100,targetIds:['a','b'],targetsConfirmed:true};
const eq=(x,y)=>assert.ok(Math.abs(x-y)<1e-9);
const input={
 4131:{castOrdinalSinceReset:9,countConfirmed:true},
 4137:{sinceEligibleKillSeconds:6,eligibleKillConfirmed:true,orderingConfirmed:true},
 4143:{thresholdTriggeredConfirmed:true,cooldownEligibleConfirmed:true,hpRatio:.01,maxHp:1000},
 4144:{firstReviveConfirmed:true,...observed},
 4145:{nextCastEligibleConfirmed:true,cooldownBasisConfirmed:true,cooldownSeconds:10},
 4197:{lethalDamageConfirmed:true,cooldownEligibleConfirmed:true,priorityConfirmed:true},
 4134:{basicHitConfirmed:true,cooldownEligibleConfirmed:true,roll:0.01,maxHp:1000,...observed},
 4123:{readyConfirmed:true,directBasis:100,splashBasis:100,splashBasisConfirmed:true,...observed},
 4490:{dodgeWindowConfirmed:true,sinceDodgeSeconds:1,hitOrdinal:1,setInactiveConfirmed:true,...observed}};
test('all 9 cards x22 ranks validate explicitly supplied event inputs',()=>{assert.equal(model.ids.length,9);for(const id of model.ids)for(let rank=1;rank<=22;rank++){let r=model.evaluate({...base,id,rank,...input[id]});assert.equal(r.status,'reference',id+':'+rank);assert.equal(r.actualDamage,null);assert.equal(r.dps,null);assert.equal(r.liveGameVerified,false);}});
test('fixed event coefficients and no hidden automatic scheduling or rank extrapolation',()=>{
 const run=(id,extra={})=>model.evaluate({...base,id,...input[id],...extra});
 assert.equal(run(4131).result.guaranteedDoubleCast,true);assert.equal(run(4131,{castOrdinalSinceReset:8}).result.guaranteedDoubleCast,false);
 eq(run(4137).result.damageBonus,2.5472);assert.equal(run(4137,{sinceEligibleKillSeconds:12}).status,'unknown');assert.equal(run(4137,{sinceEligibleKillSeconds:13}).status,'excluded');
 eq(run(4143).result.incomingReduction,.6);eq(run(4143).result.healGrantPerSecond,120);assert.equal(run(4143,{hpRatio:.4}).status,'excluded');
 eq(run(4145).result.cooldownAfter,2.5);assert.equal(run(4145,{cooldownBasisConfirmed:false}).status,'unknown');
 assert.equal(run(4197).result.remainingHp,1);eq(run(4197).result.invulnerabilitySeconds,1.5);assert.equal(run(4197,{priorityConfirmed:false}).status,'unknown');
 assert.equal(run(4144).result.invulnerabilitySeconds,3);eq(run(4144).result.events[0].amount,800);assert.equal(run(4144,{firstReviveConfirmed:false}).status,'unknown');
 eq(run(4134).result.events[0].amount,764.16);assert.equal(run(4134,{roll:.9}).status,'excluded');eq(run(4134).result.healGrantPerTarget,10);
 eq(run(4123).result.directAmount,1373.6);eq(run(4123).result.splashEvents[0].amount,764.16);assert.equal(run(4123,{readyConfirmed:false}).status,'unknown');
 eq(run(4490).result.events[0].amount,636.8);assert.equal(run(4490,{setInactiveConfirmed:false}).status,'unknown');assert.equal(run(4490,{sinceDodgeSeconds:4}).status,'unknown');
 for(const bad of [{rank:23},{singleCardConfirmed:false},{ordinaryModeConfirmed:false},{targetIds:['a','a']}])assert.equal(run(4134,bad).status,'unknown');
});
test('archive mismatch and unavailable schema fail closed',()=>{let broken=structuredClone(b);delete broken['src/data/hans-card-abilities.json']['4134'].levels[0].cd;assert.equal(prepareLatestExplicitCardEvents(s,broken),null);assert.equal(prepareLatestExplicitCardEvents({...s,version:'0.39.0'},b),null);});
