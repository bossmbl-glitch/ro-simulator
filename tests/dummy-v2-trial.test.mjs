import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions,characterCardMetrics} from '../src/card-loadout.ts';
import {projectedPanel,defaultStatPlan} from '../src/loadout-attributes.ts';
import {runDummyV2Trial} from '../src/dummy-v2-trial.ts';
import {isDummyV2Pair} from '../src/dummy-v2-scene.ts';
import {wrapDummyV2} from '../src/historical-dps.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';

const options=cardOptions(catalog.cards.filter(c=>[4238,4430].includes(c.id)),catalog.lapRules,'guillotine_cross');
const byKey=key=>options.find(c=>c.key===key);
const configuration=cards=>({cards,panel:projectedPanel(defaultStatPlan,characterCardMetrics(cards),new Map(),new Map(),'guillotine_cross')});
const base={level:3,mode:'raid',skillBonus:0,signatureEnabled:false,burnCrit:false,duration:12,gap:1,targetCount:3,targetsHit:1,radius:1,primaryBoss:false};
const values={playerHp:'100',primaryHp:'100',hurtGap:'0',incomingDamage:'0',jerrySignature:'1',
 currentMaxHp:'500',trialMaxHp:'600',currentRawFlee:'10',trialRawFlee:'20'};
const run=(a,b,s,conditions=values)=>runDummyV2Trial(base,configuration(a),configuration(b),s,catalog.lapRules.cardStep,conditions);

test('transient trial recalculates exact current and added-card candidate panels with a 39-effect model, not a measured hit',()=>{
 const thunder=byKey('4238:0:6');
 const result=run([], [thunder], {key:thunder.key,name:thunder.name});
 assert.equal(result.status,'transient-v2-trial');
 assert.deepEqual(result.current.keys,[]);
 assert.deepEqual(result.candidate.keys,['4238:0:6']);
 for(const side of ['jerry','reference']){
  assert.ok(result.current[side].allDps>0);
  assert.equal(result.current[side].report.thunder.damage,0);
  assert.ok(result.candidate[side].report.thunder.damage>0);
  assert.ok(result.candidate[side].report.direct.damage>result.current[side].report.direct.damage);
 }
 assert.equal(isDummyV2Pair(result),false);
 assert.throws(()=>wrapDummyV2(result,CURRENT_MODEL,{job:'guillotine_cross',selected:{}},catalog.lapRules.cardStep),/Invalid v2 history/);
 assert.ok(Object.isFrozen(result));
});

test('replacement removes one exact card version, preserving duplicate copies and comparing chosen level',()=>{
 const old=byKey('4430:0:6'),thunder=byKey('4238:0:5'),other=byKey('4238:0:6');
 const result=run([old,old],[old,thunder],{key:thunder.key,name:thunder.name,replacement:{slotId:'accessory:0',cardKey:old.key}});
 assert.deepEqual(result.candidate.keys,[old.key,thunder.key]);
 assert.throws(()=>run([old,old],[old,other],{key:thunder.key,name:thunder.name,replacement:{slotId:'accessory:0',cardKey:old.key}}),/Unverified trial configuration/);
 assert.throws(()=>run([old,old],[thunder],{key:thunder.key,name:thunder.name,replacement:{slotId:'accessory:0',cardKey:old.key}}),/Unverified trial configuration/);
 const extra=run([old],[old,thunder],{key:thunder.key,name:thunder.name});
 const alt=run([old],[old,other],{key:other.key,name:other.name});
 assert.notEqual(extra.candidate.jerry.report.thunder.damage,alt.candidate.jerry.report.thunder.damage);
 assert.throws(()=>run([old],[old,thunder],{key:thunder.key,name:thunder.name},{...values,trialRawFlee:''}),/Missing trial conditions/);
});
