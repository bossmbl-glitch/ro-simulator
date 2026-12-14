import test from 'node:test';
import assert from 'node:assert/strict';
import history from '../public/data/balance.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import {V0221,OPENING_SKILL_LIMIT_TEXT} from '../src/v0220.ts';

test('V0.22.1 projects 25 effective expedition changes into their career families',()=>{
  const release=history.releases.find(entry=>entry.version===V0221.version);
  assert.ok(release);
  assert.equal(release.version,V0221.version);
  assert.deepEqual(release.changes,[]);
  assert.equal(skills.skills.length,246);
  const sourceIds={kagerou_rank3:'kagerou',rebellion_rank3:'rebellion'};
  const rows=Object.fromEntries(release.families.flatMap(family=>family.jobs.map(job=>[
    sourceIds[job.id]??job.id,job.expeditionBalance
  ])));
  assert.equal(Object.keys(rows).length,25);
  assert.deepEqual(rows,V0221.jobMultipliers);
  assert.deepEqual(rows.merchant,{expedition:[1.74,2.15],raid:1.74});
  assert.deepEqual(rows.sura,{expedition:[1.12,1.81],raid:1.12});
  assert.ok(release.families.find(family=>family.id==='ninja').jobs.some(job=>job.id==='kagerou_rank3'));
  assert.ok(release.families.find(family=>family.id==='gunslinger').jobs.some(job=>job.id==='rebellion_rank3'));
});

test('V0.22.1 distinguishes pickup caps and opening skill modes',()=>{
  assert.deepEqual(V0221.gearPickupCap,{expedition:150,raid:100});
  assert.deepEqual(V0221.openingSkillModes,{
    included:['一般遠征','團本','世界王','無限之塔'],excluded:['PvP','公會戰','主戰場']
  });
  assert.match(OPENING_SKILL_LIMIT_TEXT,/重新連線與無限塔續關都不會重複發放/);
  assert.match(V0221.raidDamageHint,/負百分比/);
});
