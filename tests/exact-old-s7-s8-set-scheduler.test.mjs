import {test} from 'node:test';import assert from 'node:assert/strict';
import {OLD_S7_S8_SOURCE as src,exactOldS7S8Tiers as tiers,replayExactOldS7S8 as replay,oldS7S8Factors as factors,oldMadPenaltyScale as penalty,oldMadMaxHp as hp,oldMadChance as chance,oldMadCount as count} from '../src/exact-old-s7-s8-set-scheduler.ts';
const s7=[4462,4352,4679,4242],s8=[4683,4684,4685,4686,4687,4688,4689],base={version:'0.28.31',mainSha:src.mainSha,ids:[...s7,...s8],mode:'ordinary',duration:140,events:[],receipts:[],completeStream:true};
const b=(time,n,cardId=4352,amount=100)=>({kind:'bst',time,id:'b'+n,cardId,parentAmount:amount,radius:3});
const k=(time,n,origin='main')=>({kind:'kill',time,id:'k'+n,origin});
test('distinct exact membership; unknown ID cannot manufacture a proc',()=>{assert.equal(tiers([4352,4352,4679]).s7,0);assert.equal(tiers(s7).s7,4);assert.equal(tiers(s8).s8,7);assert.equal(replay({...base,events:[b(1,0,4354)]}),null);});
test('S7 aftershock only on the callback after reaching 10 stacks; radius and raw/effective distinct',()=>{
 const events=Array.from({length:12},(_,n)=>b(n*.1,n));const r=replay({...base,events,receipts:[{eventId:'b10',contacts:[{target:'a',alive:true,hpBefore:20},{target:'b',alive:true}]}]});
 assert.equal(r.states[9].stacks,10);assert.equal(r.ledger.length,2);assert.equal(r.ledger[0].radius,5);assert.equal(r.ledger[0].raw,50);assert.equal(r.ledger[0].effective,20);assert.equal(r.aggregate.allRaw,100);assert.equal(r.aggregate.allEffective,null);assert.equal(r.final.stacks,0);
 assert.equal(factors(r.states[9],'ordinary',r.tiers,.9).incomingDamageMultiplier,.85);
});
test('S7 strict expiry/cooldown; source receipt already contains prior PVP factor',()=>{
 let ev=Array.from({length:11},(_,n)=>b(n*.1,n,4462,50));const r=replay({...base,mode:'pvp-like',events:ev,receipts:[{eventId:'b10',contacts:[{target:'a',alive:true,hpBefore:100}]}]});assert.equal(r.ledger[0].raw,13);assert.equal(r.ledger[0].effective,13);
 assert.equal(replay({...base,events:[b(0,0),b(8,1)]}).states[1].stacks,1);
 assert.equal(replay({...base,events:[...ev,b(9,99)]}).states.at(-1).stacks,1);
});
test('S8 100 actual unique kill hooks, 8s rage + 3s weak, ignored kills then restarts',()=>{
 const events=[...Array.from({length:100},(_,n)=>k(n*.01,n,n===7?'proc':'main')),k(2,100),k(9.99,101),k(11.99,102)];
 const r=replay({...base,events});const start=.99;assert.deepEqual(r.rageWindows,[{start,end:start+8,weakEnd:start+11}]);assert.equal(r.final.mad,1);
 const state=r.states[99];assert.equal(factors(state,'ordinary',r.tiers,1).normalDamageMultiplier,1.5);assert.equal(factors(state,'pvp-like',r.tiers,1).normalDamageMultiplier,1.25);assert.equal(factors(state,'pvp-like',r.tiers,9).normalDamageMultiplier,.7);assert.equal(factors(state,'ordinary',r.tiers,12).normalDamageMultiplier,1);
 assert.equal(replay({...base,events:[k(0,0),k(0,0)]}),null);
});
test('S8 penalty/cap/callsite guards and one OR reduction, no false hp gain',()=>{
 assert.equal(penalty('cHp',4689,3,.4),.2);assert.equal(penalty('cHp',4689,5,.4),0);assert.equal(penalty('cHp',4684,5,.4),null);
 assert.equal(hp(100,3,.4),80);assert.equal(hp(100,5,.4),85);assert.equal(hp(20,0,0),20);
 assert.equal(chance(.4,4685,true,'ordinary'),.5);assert.equal(chance(.8,4686,false,'ordinary'),.5);assert.equal(chance(.2,4686,true,'pvp-like'),.2);assert.equal(chance(.2,4684,true,'ordinary'),null);
 assert.equal(count(9,4684,true,true,'ordinary'),4);assert.equal(count(9,4688,true,true,'pvp-like'),9);assert.equal(count(9,4242,true,true,'ordinary'),null);
});
