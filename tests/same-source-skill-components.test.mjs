import {test} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {sameSourceSkillComponent as get} from '../src/same-source-skill-components.ts';
const c=JSON.parse(fs.readFileSync(new URL('../public/data/skills.json',import.meta.url)));
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('same SHA, direct components and cooldown: no silent live DPS',()=>{
 for(const [id,raw,base,cd] of [['lightning',41.382,62.073,7],['firebolt',39.51,59.265,6],['coldbolt',34.2,51.3,6],['soul_strike',18.63,26.73144381127391,3.5],['napalm',36,54,6],['fire_wall',14.49,21.735,14],['frost_diver',36,54,7],['sight',17.71,17.71,14],['thunderstorm',93.15,139.725,12]]){
  let r=get(c,'mage',id);assert.ok(r,id);approx(r.raw,raw);approx(r.base,base);assert.equal(r.cd,cd);assert.equal(r.dps,null);assert.equal(r.actualDamage,null);assert.ok(get(c,'warlock',id),id);
 }
 const t=get(c,'thief','throw_stone');assert.equal(t.raw,24);assert.equal(t.base,36);assert.equal(t.cd,6);assert.equal(t.kind,'melee');assert.ok(get(c,'guillotine_cross','throw_stone'));
});
test('reject wrong job or changed provenance/registry',()=>{
 assert.equal(get(c,'thief','lightning'),null);assert.equal(get({...c,source:{...c.source,sha256:'bad'}},'mage','lightning'),null);
 const copy=structuredClone(c);copy.skills.find(x=>x.id==='lightning').baseDamage=7;assert.equal(get(copy,'mage','lightning'),null);
});
