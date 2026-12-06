import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getRaidFusionPreview} from '../src/raid-fusion-preview.ts';
test('raid fusion uses its own client fallback, not ordinary fusion or raw GS',()=>{
  assert.deepEqual(getRaidFusionPreview('mvp',1),{baseMultiplier:8.4,unenhancedRatio:2});
  assert.equal(getRaidFusionPreview('mvp',5).baseMultiplier,33.432);
  assert.equal(getRaidFusionPreview('mini',3).baseMultiplier,16.8);
  assert.equal(getRaidFusionPreview('mini',5).baseMultiplier,25.2);
  assert.equal(getRaidFusionPreview('mini',6),null);
  assert.equal(getRaidFusionPreview('mvp',0),null);
  assert.equal(getRaidFusionPreview('mvp',2.5),null);
});
