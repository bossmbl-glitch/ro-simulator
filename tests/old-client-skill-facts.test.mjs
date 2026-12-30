import {test} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {exactOldSkillFact as get,exactOldSkillCounts as counts} from '../src/old-client-skill-facts.ts';
const catalog=JSON.parse(fs.readFileSync(new URL('../public/data/skills.json',import.meta.url)));
test('246 exact registrations,149 component refs, not measured DPS',()=>{
 const rows=catalog.jobs.flatMap(j=>j.skills.map(id=>get(catalog,j.id,id)));assert.equal(rows.length,246);assert.ok(rows.every(Boolean));assert.equal(new Set(rows.map(x=>x.id)).size,246);assert.equal(counts.normalized,149);assert.equal(counts.newlyRecovered,16);assert.equal(counts.missing,97);
 assert.equal(rows.filter(x=>x.actualDamage!==null||x.dps!==null).length,0);
 assert.equal(get(catalog,'thief','throw_stone').descriptor.prePowerComponent,36);
 assert.equal(get(catalog,'ninja','lightning_strike').descriptor.powerSelection,'hybrid');
 assert.equal(get(catalog,'mage','lightning').effectiveCD,7);
 assert.equal(get(catalog,'thief','lightning'),null);
 assert.equal(get(catalog,'acolyte','ruwach').descriptor.powerSelection,'max-melee-magic');
});
