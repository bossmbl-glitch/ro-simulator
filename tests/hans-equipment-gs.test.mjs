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
import {estimateGs,gsPerUnit} from '../src/equipment-gs.ts';
import {petEffectText} from '../src/pets.ts';
test('affix calculator matches two in-game T8 legendary items (melee)',()=>{
 assert.equal(estimateGs({cls:'melee',atk:0,matk:0,def:32,tier:8,quality:4,effects:[{stat:'str',value:8},{stat:'vit',value:8},{stat:'areaMult',value:8},{stat:'flee',value:8},{stat:'skill',value:16}]}).total,183);
 const hasteResult=estimateGs({cls:'melee',atk:77,matk:0,def:0,tier:8,quality:4,effects:[{stat:'agi',value:8},{stat:'vit',value:8},{stat:'haste',value:8},{stat:'maxHp',value:40}]});
 assert.equal(hasteResult.total,194);
 assert.ok(hasteResult.parts.some(p=>p.label==='急速 +8'&&Math.abs(p.value-20)<1e-9));
 const castResult=estimateGs({cls:'magic',atk:0,matk:0,def:0,tier:1,quality:0,effects:[{stat:'castHaste',value:10}]});
 assert.ok(castResult.parts.some(p=>p.label==='詠唱速度 +10'&&Math.abs(p.value-18)<1e-9));
 assert.equal(gsPerUnit('magic','haste'),2.5);
 assert.equal(gsPerUnit('magic','castHaste'),1.8);
 const book=item(1553);
 assert.ok(book.bonuses.includes('詠唱速度 +5'));
 const bookGs=equipmentBaseGs(book,{tier:3,raid:false},0);
 assert.equal(bookGs.partial,false);
 assert.ok(bookGs.values.magic<200,'Point-unit bonuses must stay scaled by 1/100');
 assert.equal(petEffectText({stat:'haste',value:0.03},1),'急速 +3');
 assert.equal(petEffectText({stat:'castHaste',value:0.05},1),'詠唱速度 +5');
});
