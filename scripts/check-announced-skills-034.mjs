// node scripts/check-announced-skills-034.mjs <directory of the four original files>
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadAnnouncedSkills034 } from '../src/announced-skills-034.ts'

function read(name, expected) {
  const raw = readFileSync(join(process.argv[2], name + '.json'), 'utf8')
  assert.equal(hash('sha256', raw), expected)
  return JSON.parse(raw)
}
const news = read('hans-news-original', '85b98038b0115952c513dcfb1f874bc739647b7e87b0cb6152585e336e30bdde')
const entry = read('official-entry', 'ef7088a9124fdd12e2a1fd325c68029029556cb8a92a96cc529933b25199fd01')
read('old-archive-comparison', '38e6861e7591b829aeaec60c669e021189a1974788631ea5e91421b287107bcd')
assert.equal(entry.ver, 'V0.34.0')
assert.equal(entry.date, '2026-12-24')
assert.deepEqual(news.news.find(n => n.ver === entry.ver && n.title === entry.title), entry)
const data = readFileSync(join(process.argv[2], 'skill-changes.json'), 'utf8')
const resolve = await loadAnnouncedSkills034(data)
await assert.rejects(loadAnnouncedSkills034(data + ' '))
const { rows, source } = JSON.parse(data)
assert.equal(rows.length, 134)
for (const row of rows) {
  assert.equal(hash('sha256', entry.highlights[row.sourceLine]), source.lineSha256[row.sourceLine])
  const target = row.target.includes('boss') ? 'boss' : 'normal'
  const result = resolve({ ...row, target, version: '0.34.0' })
  assert.ok(result.facts.some(f => f.parameter === row.parameter && f.after === row.after))
}
const get = (job, skillId, target = 'normal', opts = {}) =>
  resolve({ version: '0.34.0', job, skillId, target, ...opts })
for (const version of ['0.38', '0.28.31']) assert.equal(get('ranger','warg_strike','boss',{version}), null)
for (const target of ['normal','boss','elite']) {
  const normal = target === 'normal'
  const w = get('ranger','warg_strike',target)
  assert.deepEqual([w.basePerHit,w.nominalHits,w.nominalBaseSum,w.cooldownSeconds],
    [normal ? 210 : 252,3,normal ? 630 : 756,6])
  assert.equal(get('ranger','arrow_storm',target).basePerHit, normal ? 46 : 37)
  assert.equal(get('ranger','aimed_bolt',target).basePerHit, normal ? 230 : 276)
  assert.equal(get('crusader','holy_cross',target).nominalBaseSum, normal ? 1412 : 372)
  assert.equal(get('crusader','grand_cross',target).basePerHit, normal ? 499 : 131)
}
assert.equal(get('hunter','claymore_trap').basePerHit,100)
assert.equal(get('hunter','blitz_beat').basePerHit,38)
assert.equal(get('wizard','jupitel_thunder').nominalHits,6)
assert.match(get('wizard','jupitel_thunder').facts[0].aggregation,/merged-display/)
assert.equal(get('wizard','jupitel_thunder').nominalBaseSum,null)
assert.equal(get('wizard','frost_nova').cooldownFactor,0.5)
assert.equal(get('warlock','tetra_vortex').nominalHits,5)
assert.equal(get('crusader','grand_cross').selfHpCostFraction,0.04)
assert.equal(get('crusader','grand_cross').cooldownFactor,0.5)
assert.equal(get('royal_guard','grand_cross').cooldownFactor,0.67)
assert.equal(get('royal_guard','grand_cross').basePerHit,null)
assert.equal(get('royal_guard','shield_press').nominalHits,2)
assert.equal(get('royal_guard','cannon_spear').shieldPressResetIcdSeconds,1)
for (const [job,id,condition,key,expected] of [
  ['ranger','aimed_bolt','targetBittenWithin1_5s','extraProjectiles',1],
  ['hunter','claymore_trap','trapExplodedWithBlitzBeat','falconFractionOfTrapHit',0.33],
  ['wizard','meteor_storm','frozen','extraHits',1],
  ['wizard','fire_pillar','frozen','extraHits',1],
  ['warlock','comet','nextCometAfterSpheres','castTimeFactor',0.5],
  ['royal_guard','cannon_spear','earthDriveEquipped','earthDriveImpacts',3],
]) {
  for (const flag of [undefined,false,true]) {
    assert.equal(get(job,id,'normal',{[condition]:flag})[key],flag ? expected : null)
  }
}
console.log('PASS: verified four files, 134 fact lookups, six priority jobs and version isolation')

const {createSkillCandidateAdapter} = await import('../src/skill-candidate-adapter.ts')
const adapter = await createSkillCandidateAdapter(data)
function candidate(job,skillId,options={}) {
  return adapter({family:'announcement',input:{version:'0.34.0',target:'normal',job,skillId,...options}})
}
for (const [job,id,option,from,count,expected] of [
  ['hunter','claymore_trap','trapExplodedWithBlitzBeat','claymore_trap',null,33.33],
  ['royal_guard','cannon_spear','earthDriveEquipped','earth_drive',3,35.35],
  ['wizard','meteor_storm','frozen','meteor_storm',1,101],
  ['wizard','fire_pillar','frozen','fire_pillar',1,101],
]) {
  const reference = {skillId:from,version:'0.34.0',amount:101}
  const result = candidate(job,id,{[option]:true,reference})
  assert.equal(result.schedule,null)
  assert.equal(result.followup.count,count)
  assert.ok(Math.abs(result.followup.unroundedPerHit-expected)<1e-10)
  assert.equal(candidate(job,id,{reference}).followup,null)
  for (const invalid of [{version:'0.28.31'},{skillId:'wrong'},{amount:NaN},{amount:-1}]) {
    assert.equal(candidate(job,id,{[option]:true,reference:{...reference,...invalid}}).followup.unroundedPerHit,null)
  }
}
for (const [stigmaStacks,nearbyBoss,expected] of [
  [4,false,false],[5,false,true],[5,true,false],[9,undefined,null],[10,true,true],[11,false,null]
]) {
  const cross = candidate('crusader','grand_cross',{target:'elite',stigmaStacks,nearbyBoss})
  assert.equal(cross.freeRecast,expected)
  assert.equal(cross.stigmaBonus,stigmaStacks<=10?stigmaStacks/10:null)
}
assert.equal(candidate('crusader','grand_cross',{stigmaStacks:7}).stigmaBonus,null)
const guard = candidate('royal_guard','grand_cross',{stigmaStacks:7})
assert.deepEqual([guard.stigmaBonus,guard.freeRecast,guard.rules.basePerHit],[0.7,null,null])
assert.equal(candidate('knight','pierce').rules.nominalHits,5)
assert.equal(candidate('ranger','warg_strike',{version:'0.38'}),null)
assert.equal(candidate('wizard','jupitel_thunder').schedule,null)
console.log('PASS: conditional formula inputs, same-version references, no historical fallback')
