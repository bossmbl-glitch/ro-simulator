import assert from 'node:assert/strict';
import test from 'node:test';
import {REFINE_STEPS,STAR_STEP,refineMultiplier,starMultiplier} from '../src/equipment-upgrade.ts';

test('refine levels add the client step table and stars multiply by 1.05 each',()=>{
 assert.deepEqual([...REFINE_STEPS],[.04,.04,.04,.04,.06,.06,.06,.12,.12,.12]);
 assert.deepEqual([0,1,4,5,7,8,10,11].map(level=>Number(refineMultiplier(level).toFixed(2))),[1,1.04,1.16,1.22,1.34,1.46,1.7,1.7]);
 assert.equal(STAR_STEP,1.05);
 assert.equal(starMultiplier(0),1);
 assert.equal(Number(starMultiplier(10).toFixed(3)),1.629);
 assert.equal(starMultiplier(12),starMultiplier(10));
 assert.equal(Number((refineMultiplier(10)*starMultiplier(10)).toFixed(2)),2.77);
});
