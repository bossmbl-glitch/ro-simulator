// V0.28.0 掉落表增量（2026-12-12）：只依本機 Git 忽略快照的 soul `UA` 靜態字面值，
// 重建掉落內容有變動之怪物的 monsterDrop 來源；不執行原站 JavaScript，SHA 不符就中止。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const source = require('../docs/HANS_V0280_SOURCE.json');
const buf = fs.readFileSync(path.join(root, 'evidence', source.directory, source.soul.file));
assert.equal(createHash('sha256').update(buf).digest('hex'), source.soul.sha256, 'SHA mismatch: ' + source.soul.file);
const ua = inspect(buf.toString('utf8'), source.soul.file).findLiteral('UA');

const catalogPath = path.join(root, 'public/data/catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const stageChapter = new Map(catalog.stages.map((s) => [s.id, s.chapter]));

// 目前目錄裡每隻怪物的掉落（itemId → rate）與來源範本
const current = new Map();
for (const item of catalog.items) for (const s of item.sources) {
  if (s.sourceType !== 'monsterDrop') continue;
  if (!current.has(s.monsterId)) current.set(s.monsterId, { drops: new Map(), template: s });
  else assert.deepEqual(s.stageRefs, current.get(s.monsterId).template.stageRefs, 'Inconsistent stageRefs for ' + s.monsterId);
  current.get(s.monsterId).drops.set(item.id, s.rawRate);
}
// 目錄原本就不收 39xxx 活動道具（不在裝備目錄），比對與重建時一併略過。
const catalogIds = new Set(catalog.items.map((i) => i.id));
const key = (m) => [...m].map(([id, r]) => id + ':' + r).sort().join(',');
const changed = [];
for (const [mobId, cur] of current) {
  const next = ua[mobId];
  if (!Array.isArray(next)) continue;
  assert.equal(new Set(next.map((d) => d.id)).size, next.length, 'Duplicate UA item for ' + mobId);
  for (const d of next) assert.ok(catalogIds.has(d.id) || d.id >= 39000, 'Unknown non-event item in UA: ' + mobId + ':' + d.id);
  const nextMap = new Map(next.filter((d) => catalogIds.has(d.id)).map((d) => [d.id, d.rate]));
  if (key(cur.drops) !== key(nextMap)) changed.push([mobId, nextMap]);
}
const changedIds = new Set(changed.map(([id]) => id));
if (changed.length === 0) { console.log('UA drops already match ' + source.soul.file); process.exit(0); }
assert.deepEqual(changed.map(([id]) => id).sort(), source.dropMonsters, 'Changed monsters differ from docs/HANS_V0280_SOURCE.json dropMonsters');
for (const [mobId] of changed) {
  const chapters = new Set(current.get(mobId).template.stageRefs.map((r) => stageChapter.get(r.stageId)));
  assert.ok([...chapters].every((c) => c === 4 || c === 5), 'Unexpected chapter for ' + mobId + ': ' + [...chapters]);
}

const itemIds = new Set(catalog.items.map((i) => i.id));
const orphan0 = new Set(catalog.items.filter((i) => i.sources.length === 0).map((i) => i.id));
const add = new Map();
for (const [mobId, nextMap] of changed) {
  const { template } = current.get(mobId);
  for (const [itemId, rate] of nextMap) {
    assert.ok(itemIds.has(itemId), 'Unknown item in UA: ' + mobId + ':' + itemId);
    assert.ok(Number.isFinite(rate) && rate > 0, 'Invalid rate: ' + mobId + ':' + itemId);
    if (!add.has(itemId)) add.set(itemId, []);
    add.get(itemId).push({
      ...template,
      monsterId: mobId,
      rawRate: rate,
      evidence: { file: source.soul.file, hash: source.soul.sha256, kind: 'hans-static-registration', key: 'UA:' + mobId + ':' + itemId },
    });
  }
}
let before = 0, after = 0;
catalog.items = catalog.items.map((item) => {
  const kept = item.sources.filter((s) => !(s.sourceType === 'monsterDrop' && changedIds.has(s.monsterId)));
  before += item.sources.length - kept.length;
  const extra = add.get(item.id) ?? [];
  after += extra.length;
  return extra.length || kept.length !== item.sources.length ? { ...item, sources: [...kept, ...extra] } : item;
});
assert.equal(before, after, 'Drop link count changed: ' + before + ' → ' + after);
const orphan = catalog.items.filter((i) => i.sources.length === 0 && orphan0.has(i.id) === false).map((i) => i.id);
assert.deepEqual(orphan, [], 'Items without any source: ' + orphan);

const tmp = catalogPath + '.tmp';
fs.writeFileSync(tmp, JSON.stringify(catalog, null, 2) + '\n');
fs.renameSync(tmp, catalogPath);
console.log(JSON.stringify({ monsters: changed.length, links: after, items: add.size }));
