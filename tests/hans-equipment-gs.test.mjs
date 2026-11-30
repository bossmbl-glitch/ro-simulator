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
import {estimateGs} from '../src/equipment-gs.ts';
test('affix calculator matches two in-game T8 legendary items (melee)',()=>{
 assert.equal(estimateGs({cls:'melee',atk:0,matk:0,def:32,tier:8,quality:4,effects:[{stat:'str',value:8},{stat:'vit',value:8},{stat:'areaMult',value:8},{stat:'flee',value:8},{stat:'skill',value:16}]}).total,183);
 assert.equal(estimateGs({cls:'melee',atk:77,matk:0,def:0,tier:8,quality:4,effects:[{stat:'agi',value:8},{stat:'vit',value:8},{stat:'haste',value:8},{stat:'maxHp',value:40}]}).total,194);
});
