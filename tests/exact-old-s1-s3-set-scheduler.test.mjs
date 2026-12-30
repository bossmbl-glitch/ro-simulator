import {test} from 'node:test';import assert from 'node:assert/strict';
import {replayExactOldS1S3 as replay,oldSetTiers as tiers,oldSetFactors as factors,OLD_SET_SOURCE as source} from '../src/exact-old-s1-s3-set-scheduler.ts';
const base={version:'0.28.31',mainSha:source.mainSha,ids:[4690,4691,4692,4248,4205],mode:'ordinary',basicAttack:'atk',duration:60,events:[],receipts:[],completeStream:true};
const tick=(time,x={})=>({kind:'tick',time,maxHp:1000,shieldBefore:0,...x});
const hit=(time,damage,part)=>({kind:'hit',time,damage,src:'skill',part});
const r=(n,targets=[{target:'a',alive:true,boss:false}])=>({eventId:'e'+n,contacts:targets});
test('distinct IDs and aliases; no hero or duplicate inflation',()=>{
 assert.equal(tiers([4346,4352,4352,4675]).n1,2);assert.equal(tiers([4346,4347,4348,4349,4350,4351]).S1,6);assert.equal(tiers([4392,4392,4640]).n2,1);
});
test('EMA uses main hit only; S3 expiry excludes final boundary and no catch-up',()=>{
 const x=replay({...base,ids:[4690,4691,4692],duration:5,events:[hit(0,100),hit(.1,200),hit(.2,999,'extra'),{kind:'kill',time:.3,id:'b',target:'boss',origin:'main'},tick(.8),tick(1.8),tick(4.3)],receipts:[r(1),r(2)]});
 assert.equal(x.average,103);assert.equal(x.ledger.length,2);assert.deepEqual(x.ledger.map(e=>e.damage),[52,52]);assert.equal(x.aggregate.allProcDamage,104);assert.equal(x.aggregate.actualGameDps,null);
});
test('S3 storm ticks exclusive expiry, global buff independent of proc',()=>{
 const events=[tick(0),hit(1,100),tick(45),...Array.from({length:16},(_,n)=>tick(45.5+n*.5))];
 const x=replay({...base,events,receipts:Array.from({length:15},(_,n)=>r(n+1))});assert.equal(x.ledger.length,15);assert.equal(x.aggregate.allProcDamage,1500);assert.deepEqual(x.windows,[{set:'S3',start:45,end:53}]);
 const p=replay({...base,mode:'pvp-like',events,receipts:Array.from({length:15},(_,n)=>r(n+1))});assert.equal(p.aggregate.allProcDamage,750);assert.equal(factors(p,46,'pvp-like',{baseCapacity:1,baseCd:4,baseCount:5,armorBreakActive:false}).normalDamageMultiplier,1.075);
});
test('S1 random explicit and 6-set queue one skill per tick; buff at final',()=>{
 const ids=[4346,4347,4348,4349,4350,4351],events=[tick(0),hit(1,100),...Array.from({length:6},(_,n)=>tick(20+n*.31))];
 const x=replay({...base,ids,events,receipts:[r(1),r(2),r(3),{eventId:'e4',contacts:[],zoneSelected:false},r(6,[{target:'a',boss:false,alive:true},{target:'b',boss:false,alive:true}])]});
 assert.deepEqual(x.ledger.map(e=>e.kind),['slash','armor-break','cart','blizzard-spawn','shield','arrow-chain','arrow-chain']);assert.equal(x.aggregate.allProcDamage,900);assert.equal(x.windows[0].start,21.55);
 assert.equal(replay({...base,ids:ids.slice(0,3),events:[tick(0),tick(20)]}),null);
 const missing=replay({...base,ids:ids.slice(0,3),events:[tick(0),hit(1,100),tick(20,{s1Choice:0})]});assert.equal(missing.aggregate.allProcDamage,null);
});
test('S2 explicit capacity and time window with PVP suppression; incomplete stream unresolved',()=>{
 const ids=[4392,4354,4669,4242,4342],events=[tick(0),tick(60)],a=replay({...base,ids,events,duration:70});
 const input={baseCapacity:3,baseCd:10,baseCount:5,armorBreakActive:false,capacityCardId:4392,countCardId:4354,cooldownCardId:4354};
 assert.deepEqual(factors(a,65,'ordinary',input),{capacity:4,effectiveCooldown:5,effectiveCount:2,normalDamageMultiplier:1,incomingDamageMultiplier:1,procDamageMultiplier:1,overclock:true});
 assert.equal(factors(a,70,'ordinary',input).effectiveCooldown,10);
 const p=replay({...base,ids,events,duration:70,mode:'pvp-like'});assert.equal(factors(p,65,'pvp-like',input).effectiveCooldown,10);assert.equal(factors(p,65,'pvp-like',input).capacity,4);
 assert.equal(replay({...base,completeStream:false}).aggregate.allProcDamage,null);
});

test('duplicate kill cannot create a second zone; same-tick external kill order remains unknown',()=>{
 const kill={kind:'kill',time:.1,id:'same',target:'elite',origin:'main'};
 assert.equal(replay({...base,ids:[4690,4691,4692],duration:1,events:[hit(0,100),kill,kill,tick(.6)],receipts:[r(1),r(2)]}),null);
 const x=replay({...base,ids:[4690,4691,4692],duration:2,events:[hit(0,100),tick(.1),{kind:'kill',time:.1,id:'proc1',target:'elite',origin:'proc'},tick(.6)],receipts:[r(1)]});
 assert.equal(x.aggregate.allProcDamage,null);assert.equal(x.orderUnresolved,true);
});
test('S2 only affects known historical callsites and not unrelated ordinary skills',()=>{
 const a=replay({...base,ids:[4392,4354,4669,4242,4342],events:[tick(0),tick(60)],duration:70});
 const v=factors(a,65,'ordinary',{baseCapacity:3,baseCd:10,baseCount:5,armorBreakActive:false,capacityCardId:999,countCardId:999,cooldownCardId:999});
 assert.deepEqual([v.capacity,v.effectiveCooldown,v.effectiveCount],[3,10,5]);assert.equal(v.overclock,true);
});
