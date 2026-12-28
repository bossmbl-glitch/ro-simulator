import assert from 'node:assert/strict';
import {test} from 'node:test';
import {skillBonusRows} from '../src/job-skill-bonuses.ts';
test('skill contribution rows combine exact skill IDs and preserve individual sources',()=>{
 const gear=[{id:'rolling_cutter',source:'裝備 A',bonus:12},{id:'rolling_cutter',source:'裝備 B',bonus:8},{id:'comet',source:'裝備 C',bonus:5}];
 const talents=[{key:'skillDamage:rolling_cutter',name:'天賦 A',value:4},{key:'damageMult%',name:'通用傷害',value:99},{key:'skillDamage:comet',name:'天賦 B',value:3},{key:'skillDamage:unknown',name:'未加成',value:0}];
 const rows=skillBonusRows(gear,talents);
 assert.deepEqual(rows.get('rolling_cutter'),{value:24,sources:[{label:'裝備 A',value:12},{label:'裝備 B',value:8},{label:'天賦 · 天賦 A',value:4}]});
 assert.equal(rows.get('comet').value,8);assert.equal(rows.has('unknown'),false);
 assert.equal(rows.has('damageMult%'),false);
 assert.equal(rows.has('rolling_cutter_like'),false);
 assert.equal(skillBonusRows([],[]).size,0);
});
