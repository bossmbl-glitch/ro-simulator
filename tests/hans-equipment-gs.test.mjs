import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {equipmentBaseGs} from '../src/equipment-gs.ts';
import {equipmentBaseStats} from '../src/equipment-stats.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const item=id=>catalog.items.find(x=>x.id===id);
test('base GS follows tier and quality, magic weights differ',()=>{
 const t3=equipmentBaseGs(item(1107),{tier:3,raid:false},0),t3e=equipmentBaseGs(item(1107),{tier:3,raid:false},4),t5=equipmentBaseGs(item(1107),{tier:5,raid:false},0);
 assert.ok(t3e.values.melee>t3.values.melee&&t5.values.melee>t3.values.melee);
 assert.ok(t3.values.melee>t3.values.magic);
 assert.equal(t3.partial,false);
});
test('starter gear has no flat or base score; stats text unchanged',()=>{
 assert.equal(equipmentBaseGs(item(1101),{tier:1,raid:false},0).values.melee,0);
 assert.deepEqual(equipmentBaseStats(item(1107),{tier:3,raid:false},0).length>0,true);
});
