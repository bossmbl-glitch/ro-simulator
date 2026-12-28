import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateTrainingDummy} from '../src/loadout-training-dummy.ts';

const scenario={
 duration:3,gap:4,targetCount:1,targetsHit:1,radius:1,hurtGap:0,
 crit:495,critMultiplier:28.7,dotBonus:0,hpBonus:0,burnMultiplier:1,
 direct:()=>100,abilities:[],newer:false,
};
const ability=(effect,params)=>({effect,params,level:9});
const firework=ability('firework',{cd:.6,bounce:5,mult:8.211,range:4,xK:.475,ov:1,solo:.667,soloN:4});
const close=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-8,`${value} vs ${expected}`);

test('AoE shells track separate burns and finish their ticks within the battle window',()=>{
 const abilities=[ability('ifrit',{pct:.612,xK:4.8501})];
 const options={...scenario,targetCount:4,targetsHit:3,abilities};
 const old=simulateTrainingDummy(options), modern=simulateTrainingDummy({...options,newer:true});
 assert.equal(old.direct.damage,300);
 assert.equal(old.direct.primary,100);
 assert.equal(old.ifrit.activations,3);
 assert.equal(old.ifrit.hits,18);
 close(old.ifrit.primary,61.2);
 close(old.ifrit.damage,183.6);
 close(modern.ifrit.damage/old.ifrit.damage,25.007995);
});

test('fireworks respect nearby targets, chain caps, and modern single-target return damage',()=>{
 const options={...scenario,abilities:[firework]};
 assert.equal(simulateTrainingDummy(options).firework.damage,0);
 const single=simulateTrainingDummy({...options,newer:true}).firework;
 close(single.primary,100*8.211*.667*(1+4.95*.475));
 const crowded={...options,targetCount:10};
 const old=simulateTrainingDummy(crowded).firework;
 assert.equal(old.hits,5);
 assert.equal(old.primary,0);
 assert.equal(simulateTrainingDummy({...crowded,newer:true}).firework.primary,0);
 const distant=simulateTrainingDummy({...crowded,newer:true,radius:20}).firework;
 close(distant.primary,single.primary);
 assert.equal(distant.hits,1);
});

test('ambush counts the extra primary damage and only splashes targets within its radius',()=>{
 const options={...scenario,targetCount:3,abilities:[ability('ambush',{still:2.5,mult:2,r:1.5,splash:.5})]};
 const report=simulateTrainingDummy(options);
 assert.equal(report.direct.damage,100);
 assert.equal(report.ambush.primary,100);
 assert.equal(report.ambush.damage,300);
 const distant=simulateTrainingDummy({...options,radius:2});
 assert.equal(distant.ambush.damage,100);
});

test('low critical chance is distributed across waves for each target',()=>{
 const result=simulateTrainingDummy({...scenario,duration:4,gap:1,targetCount:4,targetsHit:4,
  crit:50,direct:(_,critical)=>critical?100:10});
 assert.equal(result.direct.damage,880);
 assert.equal(result.direct.primary,220);
});
