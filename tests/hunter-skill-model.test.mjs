import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hunterSkillRegistration} from '../src/hunter-skill-model.ts';
import catalog from '../public/data/skills.json' with {type:'json'};
import source from '../src/data/hans-20261229-skill-components.json' with {type:'json'};
const sourceSha=source.source.sha256,catalogSha=catalog.source.sha256;
const row=(job,skill,level=1)=>hunterSkillRegistration({job,skill,level,sourceSha,catalogSha});
test('the exact archer, hunter and ranger lineage registrations are covered without inventing skill damage',()=>{
 const jobs=['archer','hunter','ranger'];
 for (const job of jobs) {
  const j=catalog.jobs.find(x=>x.id===job);
  assert.ok(j);
  for (const id of j.skills) assert.ok(row(job,id),id);
 }
 assert.equal(row('hunter','arrow_shower').scalar,22);
 assert.equal(row('hunter','blitz_beat').base,33);
 assert.equal(row('hunter','claymore_trap').base,69);
 assert.equal(row('hunter','blitz_beat').scalar,null);
 assert.equal(row('hunter','claymore_trap',5).scalar,null);
 assert.equal(row('ranger','warg_strike').base,168);
 assert.equal(row('ranger','warg_strike').scalar,null);
 assert.equal(row('ranger','electric_shocker').base,12);
 assert.equal(row('ranger','electric_shocker').scalar,null);
 assert.ok(Math.abs(row('hunter','double_strafe',2).scalar-44.8)<1e-9);
 assert.equal(row('hunter','beast_strafing',2).scalar,90);
 assert.equal(row('hunter','detecting').kind,'support');
 assert.equal(row('hunter','sandman').scalar,null);
});
test('source identity, ancestry and level guards prevent inference across versions or other jobs',()=>{
 assert.equal(row('archer','beast_strafing'),null);
 assert.equal(row('hunter','aimed_bolt'),null);
 assert.equal(row('sniper','arrow_shower'),null);
 assert.equal(row('unknown','arrow_shower'),null);
 assert.equal(row('ranger','arrow_shower',0).scalar,null);
 assert.equal(row('ranger','arrow_shower',1.5).scalar,null);
 assert.equal(row('ranger','arrow_shower',Number.MAX_SAFE_INTEGER).scalar,null);
 assert.equal(hunterSkillRegistration({job:'hunter',skill:'double_strafe',level:1,sourceSha:'bad',catalogSha}),null);
 assert.equal(hunterSkillRegistration({job:'hunter',skill:'double_strafe',level:1,sourceSha,catalogSha:'bad'}),null);
});
