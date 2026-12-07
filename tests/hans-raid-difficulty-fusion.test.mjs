import {test} from 'node:test';
import assert from 'node:assert/strict';
import {difficultyFusionPlan} from '../src/raid-difficulty-fusion.ts';
test('difficulty card fusion chain from the card synthesizer window',()=>{
  const one=difficultyFusionPlan('mvp',0,1);
  assert.equal(one.cardsNeeded,3);assert.equal(one.totalFee,100000);assert.equal(one.multiplier,8.4);
  const top=difficultyFusionPlan('mvp',0,4);
  assert.equal(top.cardsNeeded,81);assert.equal(top.multiplier,14);
  assert.equal(top.totalFee,100000*27+200000*9+400000*3+600000);
  assert.equal(difficultyFusionPlan('mini',0,2).cardsNeeded,25);
  assert.equal(difficultyFusionPlan('mvp',3,3),null);
  assert.equal(difficultyFusionPlan('mvp',0,5),null);
});
