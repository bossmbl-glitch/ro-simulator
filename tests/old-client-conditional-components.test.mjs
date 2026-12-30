import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {conditionalSkillComponents as get,conditionalSourceCounts as counts} from '../src/old-client-conditional-components.ts';
const catalog=JSON.parse(fs.readFileSync(new URL('../public/data/skills.json',import.meta.url)));
const data=JSON.parse(fs.readFileSync(new URL('../src/data/old-client-conditional-components.json',import.meta.url)));
test('28 exact-source component references, 26 direct and 2 pure status; do not invent total or DPS',()=>{
 assert.deepEqual(counts,{all:28,direct:26,status:2});
 for(const [id,owner] of data.rows){const result=get(catalog,owner,id);assert.ok(result,id);assert.equal(result.actualDamage,null);}
 assert.equal(get(catalog,'assassin','poison_smoke'),null);
 assert.equal(get(catalog,'guillotine_cross','poison_smoke').power,'status');
 assert.deepEqual(get(catalog,'star_emperor','flash_kick').components.map(x=>x.base),[308,78,39]);
 assert.equal(get({...catalog,source:{...catalog.source,version:'0.38.0'}},'rogue','back_stab'),null);
});
