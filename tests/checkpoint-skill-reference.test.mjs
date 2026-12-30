import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createCheckpointSkillRegister} from '../src/checkpoint-skill-reference.ts';
const index=JSON.parse(readFileSync(new URL('../public/data/game-releases/index.json',import.meta.url)));
const snapshot=index.snapshots.find(s=>s.version==='0.38.0');
const bundle=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/game-releases/'+snapshot.packs.profession.file,import.meta.url))));
const register=await createCheckpointSkillRegister(snapshot,bundle);
assert.ok(register);
test('exact 0.38 pack and 40 owner jobs/246 unique skills, no live inference',()=>{
 assert.equal(register.jobs.length,40);assert.equal(register.skillCount,246);
 const seen=new Set();let missing=0;
 for(const j of register.jobs)for(const r of register.list(j.id)){
  assert.equal(r.jobId,j.id);assert.equal(r.actualLearned,null);assert.equal(r.live.verification,'unknown');assert.equal(r.live.damage,null);assert.equal(r.live.dps,null);assert.equal(r.archive.powerSelection,null);
  if(r.ownerJobId===j.id){seen.add(r.skillId);if(r.archive.registeredBase===null)missing++;}
 }
 assert.equal(seen.size,246);assert.equal(missing,113);
 assert.equal(register.get('warlock','rolling_cutter'),null);assert.equal(register.get('fake','comet'),null);
});
test('layers remain separate, archive may lack base despite public evidence',()=>{
 const soul=register.get('soul_reaper','soul_explosion');
 assert.equal(soul.archive.registeredBase,null);assert.equal(soul.archive.sourceVersion,'0.28.31');assert.equal(soul.checkpointVersion,'0.38.0');
 assert.equal(soul.publicCondition.shownBase,133);assert.equal(soul.legacyJerry,null);
 const jack=register.get('warlock','jack_frost');
 assert.equal(jack.archive.registeredBase,43);assert.equal(jack.legacyJerry.base,43);assert.equal(jack.legacyJerry.scope,'isolated-legacy-reference-not-current-runtime');
 assert.ok(jack.publicCalculator.powerSelections.includes('magic'));assert.equal(jack.live.base,null);
 const inherited=register.get('warlock','firebolt');assert.equal(inherited.ownerJobId,'mage');
});
test('archive/base mutation or wrong version/hash/order rejected; register independent of original bundle',async()=>{
 const modified=structuredClone(bundle);modified['public/data/skills.json'].skills[0].baseDamage=1;
 assert.equal(await createCheckpointSkillRegister(snapshot,modified),null);
 assert.equal(await createCheckpointSkillRegister(index.snapshots[0],bundle),null);
 assert.equal(await createCheckpointSkillRegister({...snapshot,packs:{...snapshot.packs,profession:{...snapshot.packs.profession,sha256:'0'.repeat(64)}}},bundle),null);
 const jack=register.get('warlock','jack_frost');assert.ok(Object.isFrozen(jack));assert.ok(Object.isFrozen(jack.archive.tags));
 assert.throws(()=>jack.archive.tags.push('faked'));
 bundle['public/data/skills.json'].skills.find(s=>s.id==='jack_frost').baseDamage=999;
 assert.equal(register.get('warlock','jack_frost').archive.registeredBase,43);
});
