// V0.28.31 靜態增量匯入。三份快照均先驗證雜湊，所有檢查完成後逐檔原子替換。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
let source = require('../docs/HANS_SOURCE_AUDIT.json').mechanicsLatest;
while (source && source.version !== '0.28.31') source = source.previous;
assert.ok(source);
const directory = process.argv[2] || path.join(root, 'evidence', source.directory);

function readVerified(entry) {
  const buf = fs.readFileSync(path.join(directory, entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, 'SHA mismatch: ' + entry.file);
  return buf.toString('utf8');
}

const mainText = readVerified(source.main);
const soulText = readVerified(source.soul);
const manifest = JSON.parse(readVerified(source.manifest));
const main = inspect(mainText, source.main.file);
const soul = inspect(soulText, source.soul.file);

const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const putJson = (rel, data, indent = 2) => ({
  dest: path.join(root, rel),
  content: JSON.stringify(data, null, indent) + '\n',
});
function writeAllOutputs(entries) {
  const staged = entries.map(({ dest, content }) => {
    const tmp = dest + '.tmp.' + process.pid;
    fs.writeFileSync(tmp, content, 'utf8');
    return { tmp, dest };
  });
  for (const { tmp, dest } of staged) fs.renameSync(tmp, dest);
}

// Build official zh-TW dictionaries (aA + Object.assign(aA,...) + KI + Object.assign(KI,...))
const zhDict = soul.findLiteral('aA');
const generalDict = soul.findLiteral('KI');
for (const statement of soul.ast.statements) {
  const call = ts.isExpressionStatement(statement) && statement.expression;
  if (!call || !ts.isCallExpression(call) || call.expression.getText(soul.ast) !== 'Object.assign') continue;
  const [target, ...tables] = call.arguments;
  const dest =
    target?.getText(soul.ast) === 'aA'
      ? zhDict
      : target?.getText(soul.ast) === 'KI'
        ? generalDict
        : null;
  if (dest) for (const table of tables) Object.assign(dest, soul.literal(table));
}
const zh = (name) => zhDict[name] || generalDict[name] || name;

function nested(client, ancestor, name) {
  const found = [];
  function visit(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name) {
      found.push(client.literal(n.initializer));
    }
    ts.forEachChild(n, visit);
  }
  visit(client.declarations.get(ancestor));
  assert.equal(found.length, 1, 'Expected single declaration for ' + ancestor + '.' + name);
  return found[0];
}

function findIifeConfig(client, fnName, index = 0) {
  const found = [];
  function visit(n) {
    if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
      const inner = n.expression.expression;
      if (ts.isFunctionExpression(inner) && inner.name?.text === fnName) {
        found.push(client.literal(n.arguments[index]));
      }
    }
    ts.forEachChild(n, visit);
  }
  visit(client.ast);
  assert.equal(found.length, 1, 'Expected single IIFE config for ' + fnName);
  return found[0];
}

const imageRef = (id, officialPath) =>
  officialPath ? { assetId: String(id), officialPath, rights: 'not-cleared', renderAllowed: false } : null;
const evidenceRef = (key) => ({
  file: source.soul.file,
  hash: source.soul.sha256,
  kind: 'hans-static-registration',
  key,
});

const labels = getJson('src/data/hans-stat-labels.json');
const modifierStats = {
  Y: 'damageMult', aa: 'haste', ga: 'speedMult', Ue: 'maxHp', la: 'armor', ca: 'damageReduction',
  Ee: 'critChance', ua: 'flee', ja: 'areaMult', ro: 'projSpeedMult', mt: 'regen', Lt: 'bossUndeadMult',
  Js: 'stunChance', mn: 'zenyMult', zt: 'doubleChance', ls: 'bossEliteMult', Fn: 'expMult',
  Dd: 'potionMult', rl: 'pickupRadius', Ls: 'maxHpPct', Ks: 'castHaste', za: 'critMult',
  _u: 'agi', qd: 'str', Oy: 'vit', Sp: 'int', Uy: 'dex', NA: 'luk', jA: 'extraProjectiles',
  ON: 'pierceChance', HA: 'revives', bu: 'regenMoving', Ld: 'regenStill', Zr: 'lowHpDamage', IA: 'dotDmg',
};
const flatStats = new Set(['maxHp', 'armor', 'str', 'agi', 'vit', 'int', 'dex', 'luk', 'revives', 'extraProjectiles']);
const pointStats = new Set(['haste', 'castHaste']);

function parseEffects(row) {
  return row.effectCalls
    .filter((e) => e?.fn !== 'RO_CMB')
    .map((e) => {
      assert.ok(e && modifierStats[e.fn] && Number.isFinite(e.value), 'Unknown modifier: ' + JSON.stringify(e));
      return { stat: modifierStats[e.fn], value: e.value };
    });
}
function formatEffect({ stat, value }) {
  const isPoint = pointStats.has(stat);
  const unit = flatStats.has(stat) || isPoint ? '' : stat.startsWith('regen') ? ' HP/s' : '%';
  const n = Number(((unit === '%' || isPoint ? 100 : 1) * value).toFixed(2));
  return (labels[stat]?.label || stat) + ' ' + (n >= 0 ? '+' : '') + n + unit;
}

const catalog = getJson('public/data/catalog.json');
const equipment = getJson('src/data/hans-equipment-rules.json');
const fusion = getJson('src/data/hans-card-fusion.json');
const live = getJson('src/data/hans-chapter4-live.json');
const abilities = getJson('src/data/hans-card-abilities.json');
const rows = soul.calls(['Me', 'Z', 're', 'wr']);
const floor = key => nested(main, 'RO_CARDFLOOR', key);
const model = Object.fromEntries(['MX','MV2','CHM','RF','MC'].map(k => [k, floor(k)]));
const classes = floor('C4C'), ranks = floor('CL');
const meta = nested(soul, 'RO_CMB', 'T');
const hero = nested(soul, 'RO_CMB', 'HA');
const descriptions = nested(soul, 'RO_CMB', 'ST');
const levels = findIifeConfig(main, 'cmRuntime');
const groups = findIifeConfig(main, 'cmRuntime', 5).G;
assert.deepEqual(hero, findIifeConfig(main, 'cmRuntime', 3).a);
const sets = Object.entries(groups).map(([id, group]) => {
  const text = descriptions[id].zh;
  const name = text.match(/^套裝【(.+?)】/)[1];
  assert.deepEqual(group.members.slice().sort(), Object.keys(meta).filter(i => meta[i].s?.includes(id)).map(Number).sort());
  return { id, name, ...group, text };
});
assert.equal(sets.length, 8);
const stages = catalog.stages.filter(s => s.chapter >= 4);
const stageRules = soul.findLiteral('yW');
function drop(monsterId, key) {
  const stageRefs = [];
  for (const stage of stages) {
    const boss = stage.bossMonsterIds.includes(monsterId);
    if (!boss && !stage.normalMonsterIds.includes(monsterId)) continue;
    const rule = stageRules[stage.id];
    assert.ok(boss ? rule.bosses.some(b => b.id === monsterId) || rule.intruder?.id === monsterId :
      rule.waves.some(w => w.pool.includes(monsterId)), monsterId);
    stageRefs.push({ stageId: stage.id, boss, verified: true, verificationState: 'official' });
  }
  assert.ok(stageRefs.length, monsterId);
  return { sourceType: 'monsterDrop', monsterId, stageRefs, verificationState: 'official', evidence: evidenceRef(key) };
}
function registration(id, asset) {
  const name = zh(asset.name);
  assert.match(name, /[\u3400-\u9fff]/);
  return { id, name, originalName: asset.name, fieldProvenance: { registration: 'official', name: 'official' } };
}
const cardRows = rows.filter(r => r.op === 'Me' && source.cardIds.includes(r.args[0]));
assert.deepEqual(cardRows.map(r => r.args[0]), source.cardIds);
const cards = cardRows.map(row => {
  const [id, monsterId, equipSlot] = row.args;
  const asset = manifest.cards[id];
  const effects = parseEffects(row);
  const bossRank = catalog.monsters.find(m => m.id === monsterId).bossRank;
  const card = registration(id, asset);
  card.fieldProvenance.effects = 'official';
  assert.ok(asset.image && classes[id]);
  live.cards.classes[id] = classes[id];
  assert.ok(['mini','normal'].includes(ranks[id] || 'normal'));
  if (ranks[id] === 'mini' && !fusion.tiers.mini.includes(id)) fusion.tiers.mini.push(id);
  return { ...card, monsterId, equipSlot, bonuses: effects.map(formatEffect), effects,
    bossRank, gsFloorRank: bossRank, tags: [], sources: [drop(monsterId, 'Me:' + id)], image: imageRef(id, asset.image) };
});
fusion.tiers.mini.sort((a,b) => a-b);
const multipliers = floor('C4K');
Object.assign(live.cards.multipliers, multipliers);
const special = {};
for (const id of [...source.cardIds, ...Object.keys(hero).map(Number).filter(id => source.cardIds.includes(hero[id]))]) {
  if (!meta[id]?.zh) continue;
  assert.equal(meta[id].zh.length, 22);
  assert.equal(levels[id].length, 22);
  assert.equal(meta[id].d, 0);
  assert.ok(rows.some(r => r.op === 'Me' && r.args[0] === id && r.effectCalls.some(e => e?.fn === 'RO_CMB' && e.value === id)));
  special[id] = meta[id].zh;
  abilities[id] = { discovery: meta[id].d, levels: levels[id] };
}
assert.equal(Object.keys(special).length, 31);
const fixed = soul.findLiteral('s6');
const ua = soul.findLiteral('UA');
const items = rows.filter(r => r.op !== 'Me' && source.itemIds.includes(r.args[0])).map(row => {
  const [id, slot, , baseStats, extra] = row.args;
  const asset = manifest.items[id];
  assert.ok(asset.art && asset.icon && baseStats && fixed[id]?.length);
  equipment.records[id] = { slot, fixed: fixed[id] };
  if (slot === 'weapon') {
    assert.ok(extra.wtype && extra.jobs.length);
    equipment.records[id].weaponType = extra.wtype;
  }
  const sources = [];
  for (const [mob, list] of Object.entries(ua)) for (const entry of list) {
    if (entry.id !== id) continue;
    const source = drop(mob, 'UA:' + mob + ':' + id);
    assert.ok(entry.rate > 0 && source.stageRefs.every(r => !r.boss));
    if (source.stageRefs.some(r => /^c[45]_/.test(r.stageId)))
      source.detail = '此關英雄模式也可掉落，實際機率未公開。';
    sources.push({ ...source, rawRate: entry.rate });
  }
  assert.ok(sources.length);
  return { ...registration(id, asset), slot, jobs: extra?.jobs || [], gender: extra?.gender ?? null,
    bonuses: [], sources, image: imageRef(id, asset.art), icon: imageRef(id, asset.icon), baseStats, chapterThree: false };
});
assert.deepEqual(items.map(i => i.id), source.itemIds);
for (const chapter of [4,5]) {
  const gear = items.filter(i => i.sources.some(s => s.stageRefs.some(r => r.stageId.startsWith('c' + chapter))));
  assert.equal(gear.length, 21);
  assert.equal(new Set(gear.map(i => equipment.records[i.id].weaponType).filter(Boolean)).size, 17);
}
function merge(old, entries, count) {
  const result = [...old.filter(x => !entries.some(y => y.id === x.id)), ...entries].sort((a,b) => a.id-b.id);
  assert.equal(new Set(result.map(x => x.id)).size, count);
  return result;
}
catalog.cards = merge(catalog.cards, cards, 392);
catalog.items = merge(catalog.items, items, 806);
const { version, date, main: mainFile, soul: soulFile, manifest: manifestFile } = source;
catalog.official.v02831 = { version, date, main: mainFile, soul: soulFile, manifest: manifestFile };
writeAllOutputs([
  putJson('public/data/catalog.json', catalog),
  putJson('src/data/hans-equipment-rules.json', equipment),
  putJson('src/data/hans-chapter4-live.json', live),
  putJson('src/data/hans-card-model.json', model),
  putJson('src/data/hans-card-abilities.json', abilities),
  putJson('src/data/hans-card-fusion.json', fusion),
  putJson('src/data/hans-card-sets.json', { version, hero, sets, special }),
]);
console.log({ cards: cards.length, items: items.length, sets: sets.length, abilities: Object.keys(special).length });
