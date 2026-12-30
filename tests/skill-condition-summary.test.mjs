import {test} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {skillConditionSummary as get,skillConditionAudit as audit} from '../src/skill-condition-summary.ts';
const c=JSON.parse(fs.readFileSync(new URL('../public/data/skills.json',import.meta.url)));
test('all 246 skills classified exactly once across owner jobs; no claimed live damage',()=>{
 let rows=c.jobs.flatMap(j=>j.skills.map(id=>get(c,j.id,id)));
 assert.equal(rows.length,246);assert.ok(rows.every(Boolean));assert.equal(new Set(rows.map(r=>r.skillId)).size,246);assert.equal(rows.filter(r=>r.runtimeDamageConfirmed||r.dps!==null||r.actualDamage!==null).length,0);
 assert.equal(audit.missingBase,113);assert.equal(audit.registeredBase,133);assert.equal(rows.filter(r=>r.damageDeclaration==='none-described-not-runtime-zero').length,45);
 assert.equal(get(c,'thief','lightning'),null);assert.equal(get(c,'mage','lightning').cooldownSeconds,2.2);
});
