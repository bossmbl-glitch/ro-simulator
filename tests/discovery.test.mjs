import test from 'node:test';
import assert from 'node:assert/strict';
import {discoveryProbabilities} from '../src/discovery.ts';
test('HANS discovery base legendary chance and diminishing returns',()=>{
 const p=x=>Number((discoveryProbabilities(x)[4]*100).toFixed(2));
 assert.deepEqual([0,50,100,200,300,500,1000].map(p),[1.48,3.60,5.01,6.62,7.48,8.38,9.23]);
 for(const n of [0,100,1000])for(let m=0;m<5;m++){
  const a=discoveryProbabilities(n,m);
  assert.ok(Math.abs(a.reduce((x,y)=>x+y,0)-1)<1e-12);
  assert.ok(a.slice(0,m).every(x=>x===0));
 }
 assert.equal(discoveryProbabilities(100,4)[4],1);
});

import {averageDifficultyMultiple,bossDropChance,bossDropFromSliders,sliderDisplayValue,sliderMultiplierFromDisplay} from '../src/discovery.ts';
test('boss card drop anchors, six-slider geometric mean and HANS RO_LCF.Bc curve',()=>{
 assert.equal(averageDifficultyMultiple([500,500,500,500,500,500]),5);
 assert.ok(Math.abs(averageDifficultyMultiple([100,100,100,100,100,1000])-Math.pow(10,1/6))<1e-9);
 assert.deepEqual(bossDropChance(1),{chance:.001,estimated:false,capped:false});
 assert.deepEqual(bossDropChance(5),{chance:.02,estimated:false,capped:false});
 assert.deepEqual(bossDropChance(10),{chance:.05,estimated:false,capped:false});
 assert.deepEqual(bossDropChance(20),{chance:.075,estimated:false,capped:false});
 assert.equal(bossDropChance(50).capped,true);
 const mid=bossDropChance(7.5);
 assert.equal(mid.estimated,true);
 assert.ok(Math.abs(mid.chance-(20+30*Math.log2(7.5/5))*.001)<1e-12);
 const lowHp6=bossDropFromSliders([20,20,3,20,20,11]);
 assert.ok(Math.abs(lowHp6.chance-0.060002241373265534)<1e-12);
 assert.equal(lowHp6.official,false);
 const alt6=bossDropFromSliders([20,20,9.9,6.7,20,10]);
 assert.ok(Math.abs(alt6.chance-0.060032222629116394)<1e-12);
 const asymLow=bossDropFromSliders([20,1,1,1,20,20]);
 assert.ok(Math.abs(asymLow.chance-.02)<1e-12);
 const asymAt5=bossDropFromSliders([20,1,1,1,1,5**6/20]);
 assert.ok(asymAt5.average<=5&&asymAt5.chance<=.02);
 assert.equal(sliderDisplayValue(9.9,2),990);
 assert.equal(sliderDisplayValue(11,5),11);
 assert.equal(sliderMultiplierFromDisplay(990,2),9.9);
 assert.equal(sliderMultiplierFromDisplay(101,0),1);
 assert.equal(sliderMultiplierFromDisplay(333,2),3.35);
 assert.equal(sliderMultiplierFromDisplay(2500,0),20);
 assert.equal(sliderMultiplierFromDisplay(50,0),1);
 assert.equal(sliderMultiplierFromDisplay(Number.NaN,0),1);
 assert.equal(sliderMultiplierFromDisplay(10.6,5),11);
});
