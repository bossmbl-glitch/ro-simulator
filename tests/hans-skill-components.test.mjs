import assert from 'node:assert/strict';
import {test} from 'node:test';
import snapshot from '../src/data/hans-20261229-skill-components.json' with {type:'json'};
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansSkillComponent} from '../src/hans-skill-components.ts';
test('hash-pinned current HANS numeric reference fields remain separate from legacy catalog and use exact skill identity',()=>{
 assert.deepEqual(snapshot.counts,{identity:246,baseComponents:130,cooldowns:243});
 assert.equal(snapshot.source.catalogSha256,catalog.source.sha256);
 assert.equal(snapshot.source.version,null);
 for(const skill of catalog.skills){
  const row=hansSkillComponent(skill.id,catalog.source.sha256,1);
  assert.ok(row);
  if(row.component){assert.equal(row.component.base,skill.baseDamage);assert.equal(row.value,row.component.base);}
  if(row.cooldown!==null)assert.equal(row.cooldown,skill.cooldown);
 }
 assert.equal(hansSkillComponent('not_registered',catalog.source.sha256,1),null);
 assert.equal(hansSkillComponent('rolling_cutter','wrong-source',1),null);
});
test('isolated skill coefficient uses the recorded positive level only; absent or unsafe stays unknown',()=>{
 const get=level=>hansSkillComponent('rolling_cutter',catalog.source.sha256,level);
 assert.equal(get(1).value,31);
 assert.ok(Math.abs(get(7).value-68.2)<1e-9);
 assert.equal(get(0).value,null);assert.equal(get(undefined).value,null);assert.equal(get(1.5).value,null);
 assert.equal(get(Number.MAX_SAFE_INTEGER).value,null);
 assert.equal(hansSkillComponent('firebolt',catalog.source.sha256,3).value,null);
});
