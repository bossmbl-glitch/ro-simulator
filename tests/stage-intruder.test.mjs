import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {intruderTime,intruderLabel} from '../src/stage-intruder.ts';
test('every catalog stage with an intruder boss has a scheduled time',()=>{
 const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
 const stages=catalog.stages.filter(s=>s.intruderBossId);
 assert.equal(stages.length,14);
 assert.equal(intruderTime('c4_biolab3'),'8:00');
 assert.equal(intruderTime('c4f_dongzhi'),'8:00');
 assert.equal(intruderTime('c4f_newyear'),'8:00');
 assert.equal(intruderTime('c5_rift'),'8:00');
 assert.equal(intruderTime('c5f_frost'),'8:00');
 assert.equal(intruderTime('c5f_lunar'),'8:00');
 for(const s of stages)assert.ok(intruderTime(s.id),s.id);
 assert.equal(intruderTime('xmas'),'7:10');
 assert.equal(intruderLabel('c3_gefenia'),'闖入 Boss（約 8:00 出現）');
 assert.equal(intruderLabel('unknown_stage'),'闖入 Boss');
});
