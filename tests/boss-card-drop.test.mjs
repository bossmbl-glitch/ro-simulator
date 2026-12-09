import assert from 'node:assert/strict';
import test from 'node:test';
import {calculateBossCardDrop} from '../src/boss-card-drop.ts';

test('boss chance uses the level, general cap and geometric mean thresholds', () => {
 const low = calculateBossCardDrop(Array(5).fill(100),1,0.1);
 assert.equal(low.normal,1);
 assert.equal(low.boss,1);
 assert.equal(low.chance,0.1);
 const atFirst = calculateBossCardDrop(Array(5).fill(500),5,0.1);
 assert.equal(atFirst.band,1);
 assert.equal(atFirst.boss,20);
 const atSecond = calculateBossCardDrop(Array(5).fill(1000),10,0.1);
 assert.equal(atSecond.band,2);
 assert.ok(Math.abs(atSecond.boss-50)<1e-10);
 const max = calculateBossCardDrop(Array(5).fill(2000),20,0.1);
 assert.equal(max.normal,20);
 assert.equal(max.band,3);
 assert.equal(max.chance,7.5);
 assert.equal(calculateBossCardDrop(Array(5).fill(2000),20,100).chance,100);
});

test('attachment inputs recalculate from the formula', () => {
 const result = calculateBossCardDrop([2000,2000,2000,360,250],1,0.1);
 assert.equal(result.geometricMean.toFixed(2),'6.45');
 assert.equal(result.boss.toFixed(2),'31.02');
 assert.equal(result.chance.toFixed(2),'3.10');
});
