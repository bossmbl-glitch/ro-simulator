// Compare two SHA-pinned HANS snapshots without executing either client.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {inspect} = require('./hans-static.cjs');
const {readSkillSnapshot} = require('./import-hans-skills.cjs');
const previous = require('../docs/HANS_V0220_SOURCE.json');
const current = require('../docs/HANS_V0221_SOURCE.json');
const wiki = require('../src/data/hans-v0221.json');

function snapshot(meta, position) {
  const directory = process.argv[position] ?? path.resolve(__dirname,'../evidence',meta.directory);
  const files = Object.fromEntries(['main','soul','manifest'].map(key => {
    const file = path.join(directory,meta[key].file);
    const bytes = fs.readFileSync(file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),meta[key].sha256,key);
    return [key,file];
  }));
  return {
    main:inspect(fs.readFileSync(files.main,'utf8'),files.main),
    soul:files.soul,
    manifest:fs.readFileSync(files.manifest)
  };
}

const old = snapshot(previous,2);
const latest = snapshot(current,3);
assert.deepEqual(latest.manifest,old.manifest);
const before = old.main.findLiteral('RO_JOBMULT');
const after = latest.main.findLiteral('RO_JOBMULT');
for (const key of ['ER','M','S','B','K']) assert.deepEqual(after[key],before[key],key);
const jobIds = new Set([...Object.keys(before.ES),...Object.keys(after.ES)]);
const changed = Object.fromEntries([...jobIds].flatMap(id => {
  const base = before.M[id] ?? 1;
  const from = before.ES[id] ?? base;
  const to = after.ES[id] ?? base;
  return from === to ? [] : [[id,{expedition:[from,to],raid:after.ER[id] ?? base}]];
}));
assert.equal(Object.keys(changed).length,25);
assert.deepEqual(changed,wiki.jobMultipliers);

const oldSkills = readSkillSnapshot(previous.soul,1,old.soul);
const newSkills = readSkillSnapshot(current.soul,1,latest.soul);
assert.equal(newSkills.skills.length,244);
assert.deepEqual(newSkills.jobs,oldSkills.jobs);
assert.deepEqual(newSkills.skills,oldSkills.skills);

const osk = latest.main.declarations.get('RO_OSK');
const config = latest.main.literal(osk.arguments[0]);
const text = osk.getText(latest.main.ast);
assert.deepEqual([config.card,config.reb,config.max],[4001,10,2]);
assert.match(text,/hasCard\(a\) \? 1 : 0/);
assert.match(text,/g\.roVsP/);
assert.match(text,/E\.hckLast \|\| \(E\.cleared \| 0\) > 0/);
assert.match(text,/load\(g, e\)/);
assert.equal([...latest.main.ast.text.matchAll(/osk:g=>\{try\{return RO_OSK\.claim\(g\)/g)].length,2);
assert.match(latest.main.ast.text,/遠程 −90%、魔法 −90%/);
const announcement = latest.main.declarations.get('Kx').getText(latest.main.ast).split('## V0.22.0')[0];
for (const term of ['提高到 '+wiki.gearPickupCap.expedition+' 件','維持 '+wiki.gearPickupCap.raid+' 件','首領掉的裝備和卡片','主戰場被誤判','連線改善'])
  assert.ok(announcement.includes(term),term);
console.log('PASS V0.22.1 hashes, 25 ES multipliers, five other layers, 244 skill registrations and client rules');
