import test from 'node:test';
import assert from 'node:assert/strict';
import {equipmentNameGroups,equipmentGroupPage} from '../src/equipment-groups.ts';
const rows=[{id:1104,name:'圓月刀',slot:'weapon',source:'失事輪'}, {id:2,name:'長劍',slot:'weapon',source:'初始裝備'}, {id:1105,name:'圓月刀',slot:'weapon',source:'普隆德拉地下水道'}, {id:3,name:'圓月刀',slot:'armor',source:'synthetic'}];
test('same-name groups preserve distinct source identities, first group order, and filtered input only',()=>{
 const groups=equipmentNameGroups(rows);
 assert.deepEqual(groups.map(g=>g.entries.map(x=>x.id)),[[1104,1105],[2],[3]]);
 assert.deepEqual(groups[0].entries.map(x=>x.source),['失事輪','普隆德拉地下水道']);
 assert.equal(groups[0].entries[0],rows[0]);
 assert.deepEqual(equipmentNameGroups(rows.filter(x=>x.source==='失事輪')).map(g=>g.entries.map(x=>x.id)),[[1104]]);
});
test('group paging never splits same-name variants; counts remaining entries and groups separately',()=>{
 const page=equipmentGroupPage(equipmentNameGroups(rows),1);
 assert.deepEqual(page.visible.flatMap(g=>g.entries.map(x=>x.id)),[1104,1105]);
 assert.equal(page.remainingGroups,2);assert.equal(page.remainingEntries,2);
 const all=equipmentGroupPage(equipmentNameGroups(rows),40);assert.equal(all.remainingEntries,0);assert.equal(all.remainingGroups,0);
});
