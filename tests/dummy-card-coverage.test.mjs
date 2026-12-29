import assert from 'node:assert/strict';
import test from 'node:test';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {cardCoverage,effectGroups,setCoverage} from '../src/dummy-card-coverage.ts';
import {captureDummyV2Run,captureDummyV2} from '../src/dummy-v2-adapter.ts';
import {dummyV2Sources} from '../src/dummy-v2-report.ts';
const options=cardOptions(catalog.cards,catalog.lapRules,'guillotine_cross'),step=catalog.lapRules.cardStep;
const get=id=>options.find(c=>c.card.id%step===id&&c.lap===6&&c.plus===0);
test('catalog exposes all exact special-card IDs including hero variants, and separates model coverage',()=>{
 const groups=effectGroups(options,step);
 assert.equal(groups.length,141);
 assert.equal(new Set(groups.map(g=>g.base)).size,124);
 const modeled=groups.filter(g=>cardCoverage(g.defaultCard,step).status==='modeled-partial');
 assert.equal(modeled.length,48);assert.equal(new Set(modeled.map(g=>g.base)).size,39);
 assert.equal(cardCoverage(get(4145),step).status,'missing');
 assert.match(cardCoverage(get(4145),step).reason,/冷卻/);
 assert.ok(groups.every(g=>g.versions.length&&g.defaultCard.special.length));
});
test('all 27 sets visible, count exact memberships not duplicate copies and flag partial model',()=>{
 const ids=[4430,4487,4487,4346,4352,4347,4348].map(get);
 const sets=setCoverage(ids,step);
 assert.equal(sets.length,27);assert.equal(sets.filter(x=>x.kind==='group').length,17);
 const fire=sets.find(x=>x.id==='K4487');assert.equal(fire.count,2);assert.deepEqual(fire.eligible,[2]);assert.equal(fire.status,'modeled-partial');
 const group=sets.find(x=>x.id==='S1');assert.equal(group.count,3);assert.deepEqual(group.eligible,[3]);assert.equal(group.status,'missing');
});
test('single version capture invokes engine once, unlike explicit paired comparison',()=>{
 let calls=[];
 const engine={dummySources:dummyV2Sources,simulateTrainingDummy(s){calls.push(s.newer);return Object.fromEntries(dummyV2Sources.map(k=>[k,{damage:0,primary:0,hits:0,activations:0}]))}};
 const scene={modelId:'fixture',job:'guillotine_cross',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,
  trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:[],duration:1,gap:1,targetCount:1,targetsHit:1,radius:1,hurtGap:0,
  crit:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,
  playerMaxHp:100,rawGearCardFlee:0,catalogIds:[],abilities:[],direct:{basis:'model-input-estimate',baseBeforeSignature:10,bossFactor:1,overflow:0}};
 const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'100',primaryHp:'100',measured:'',jerrySignature:'1'};
 assert.equal(captureDummyV2Run(engine,scene,controls,'jerry').newer,false);assert.deepEqual(calls,[false]);
 calls=[];assert.equal(captureDummyV2Run(engine,scene,controls,'reference').newer,true);assert.deepEqual(calls,[true]);
 calls=[];captureDummyV2(engine,scene,controls);assert.deepEqual(calls,[false,true]);
});
