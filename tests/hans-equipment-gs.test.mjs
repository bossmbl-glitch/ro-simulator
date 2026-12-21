import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {petEffectText} from '../src/pets.ts';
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
test('equipment and pet haste use point units',()=>{
 const book=item(1553);
 assert.ok(book.bonuses.includes('詠唱速度 +5'));
 const bookGs=equipmentBaseGs(book,{tier:3,raid:false},0);
 assert.equal(bookGs.partial,false);
 assert.ok(bookGs.values.magic<200,'Point-unit bonuses must stay scaled by 1/100');
 assert.equal(petEffectText({stat:'haste',value:0.03},1),'急速 +3');
 assert.equal(petEffectText({stat:'castHaste',value:0.05},1),'詠唱速度 +5');
});

test('manual equipment GS keeps the base at zero upgrades and counts known affixes',()=>{
 const weapon=item(1107), version={tier:3,raid:false};
 const base=equipmentBaseGs(weapon,version);
 const preview=(multiplier,affixes=[])=>equipmentBaseGs(weapon,version,0,undefined,'shield',{multiplier,affixes});
 assert.deepEqual(preview(1),base);
 assert.ok(preview(1.5).values.melee>base.values.melee);
 const withStrength=preview(1.5,['STR +8']);
 assert.ok(withStrength.values.melee>preview(1.5).values.melee);
 assert.deepEqual(preview(1.5,['STR +8','STR +1..2','效果待確認']),{...withStrength,partial:true});
});
