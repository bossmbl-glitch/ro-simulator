// HANS V0.29.0～V0.33.2（hans-20261223）靜態增量匯入：卡片特殊能力、卡片戰力、卡片敘述、公告與連動說明。
// 只以 TypeScript AST 讀取字面值，不執行上游程式碼；快照先驗 SHA-256，全部檢查通過才寫檔，可重複執行。
// 無際篇章的關卡、怪物屬性與來源稽核由 import-hans-bd1.cjs 匯入，請先執行它。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const source = getJson('docs/HANS_V0332_SOURCE.json');
const directory = process.argv[2] || path.join(root, 'evidence', source.directory);
function readVerified(entry) {
  const buf = fs.readFileSync(path.join(directory, entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, 'SHA mismatch: ' + entry.file);
  return buf.toString('utf8');
}
const main = inspect(readVerified(source.main), source.main.file);
const soul = inspect(readVerified(source.soul), source.soul.file);
const news = JSON.parse(readVerified(source.news)).news;

function nested(client, ancestor, name) {
  const found = [];
  (function visit(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name) found.push(client.literal(n.initializer));
    ts.forEachChild(n, visit);
  })(client.declarations.get(ancestor));
  assert.equal(found.length, 1, 'Expected single declaration for ' + ancestor + '.' + name);
  return found[0];
}
function iife(client, fnName, index) {
  const found = [];
  (function visit(n) {
    if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
      const inner = n.expression.expression;
      if (ts.isFunctionExpression(inner) && inner.name?.text === fnName) found.push(client.literal(n.arguments[index]));
    }
    ts.forEachChild(n, visit);
  })(client.ast);
  assert.equal(found.length, 1, 'Expected single IIFE for ' + fnName);
  return found[0];
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const levels = iife(main, 'cmRuntime', 0);
const heroText = iife(main, 'heroCt', 5);
const meta = nested(soul, 'RO_CMB', 'T');
const abilities = getJson('src/data/hans-card-abilities.json');
const model = getJson('src/data/hans-card-model.json');
const cardSets = getJson('src/data/hans-card-sets.json');
const descriptions = getJson('src/data/hans-mvp-descriptions.json');
const links = getJson('src/data/hans-v02840.json');

// 1. 特殊能力參數：全表比對，只允許已核對的卡片有變動。
assert.deepEqual(Object.keys(levels).sort(), Object.keys(abilities).sort(), 'Ability card list changed');
const changed = [];
for (const [id, entry] of Object.entries(abilities)) {
  assert.equal(levels[id].length, 22, 'Ability levels ' + id);
  assert.equal(meta[id]?.d || 0, entry.discovery, 'Discovery changed ' + id);
  if (same(entry.levels, levels[id])) continue;
  assert.ok(source.abilityCardIds.includes(Number(id)), 'Unreviewed ability change ' + id);
  entry.levels = levels[id];
  changed.push(Number(id));
}

// 2. 卡片戰力係數：只有監視者兩張有變。
for (const key of ['MX', 'MV2', 'CHM', 'RF', 'MC']) {
  const table = nested(main, 'RO_CARDFLOOR', key);
  for (const id of new Set([...Object.keys(table), ...Object.keys(model[key])])) {
    if (same(table[id], model[key][id])) continue;
    assert.ok(source.scoreCardIds.includes(Number(id)) && table[id]?.length === 22, 'Unreviewed card score change ' + key + ' ' + id);
    model[key][id] = table[id];
  }
}

// 3. 小王與節慶卡敘述：用遊戲的說明樣板填入各階數值（與遊戲 heroCt.fill 相同的取位方式）。
const fill = (text, params) => text.replace(/\{(\w+)(%?)\}/g, (all, key, pct) => {
  assert.ok(Number.isFinite(params[key]), 'Missing parameter ' + key);
  return pct ? Number((params[key] * 100).toFixed(2)) + '%' : String(Number(params[key].toFixed(2)));
});
for (const id of source.templateCardIds) {
  const template = (heroText.ft[id] || heroText.ft[cardSets.hero[id]])?.[0];
  assert.ok(template && cardSets.special[id], 'Missing template ' + id);
  const limit = heroText.pf[id]?.[0];
  cardSets.special[id] = levels[id].map((row) => {
    const line = fill(template, row) + (limit ? '。' + limit : '');
    assert.doesNotMatch(line, /\{/);
    return line;
  });
}

// 4. 王卡短敘述（soul RO_CMB.T）。
for (const id of Object.keys(descriptions.descriptions)) {
  assert.equal(meta[id].zh.length, 22, 'Description levels ' + id);
  if (same(descriptions.descriptions[id], meta[id].zh)) continue;
  assert.ok(source.coreCardIds.includes(Number(id)), 'Unreviewed description change ' + id);
  descriptions.descriptions[id] = meta[id].zh;
}
Object.assign(descriptions, { reviewedAt: source.date, version: source.version, soulSha256: source.soul.sha256 });

// 5. 屬性連動說明：遊戲已移除的連動不再附註。
for (const [id, text] of Object.entries(links.links)) {
  const base = heroText.lk[id] || heroText.lk[cardSets.hero[id]];
  if (!base) { assert.ok(source.templateCardIds.includes(Number(id)), 'Unreviewed link removal ' + id); delete links.links[id]; }
  else assert.ok(base[0].includes(text), 'Link text changed ' + id + ': ' + base[0]);
}

// 6. 公告：以官方即時公告檔為準。V0.28.42 移除維基先前自行補寫的無際篇章兩條，改由 V0.29.0 原文呈現。
const releases = news.filter((n) => source.releases.includes(String(n.ver).slice(1))).map((n) => ({
  version: n.ver.slice(1), date: n.date, title: n.title, notes: n.highlights.filter((line) => !line.startsWith('### ')),
  pending: [], changes: [], families: [],
}));
assert.deepEqual(releases.map((r) => r.version), source.releases);
function mergeReleases(file) {
  const doc = getJson(file);
  doc.checkedAt = source.date;
  doc.releases = [...releases, ...doc.releases.filter((r) => !source.releases.includes(r.version))];
  const prior = doc.releases.find((r) => r.version === '0.28.42');
  prior.notes = prior.notes.filter((line) => !line.includes('無際篇章'));
  delete prior.scope;
  assert.equal(prior.notes.length, 4);
  assert.equal(new Set(doc.releases.map((r) => r.version)).size, doc.releases.length);
  return doc;
}

const put = (rel, data) => [path.join(root, rel), JSON.stringify(data, null, 2) + '\n'];
const outputs = [
  put('src/data/hans-card-abilities.json', abilities),
  put('src/data/hans-card-model.json', model),
  put('src/data/hans-card-sets.json', cardSets),
  put('src/data/hans-mvp-descriptions.json', descriptions),
  put('src/data/hans-v02840.json', links),
  put('docs/HANS_BALANCE_RELEASES.json', mergeReleases('docs/HANS_BALANCE_RELEASES.json')),
  put('public/data/balance.json', mergeReleases('public/data/balance.json')),
];
for (const [file, content] of outputs) fs.writeFileSync(file + '.tmp', content);
for (const [file] of outputs) fs.renameSync(file + '.tmp', file);
console.log({ abilityChanged: changed, templates: source.templateCardIds.length, releases: source.releases });
