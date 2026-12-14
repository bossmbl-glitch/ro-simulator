// Chapter 5 incremental static importer (2026-12-10).
// Verifies SHA-256 of local gitignored snapshots and never executes upstream JS.
// Writes all outputs via temporary files and rename only after every assertion succeeds.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const source = require('../docs/HANS_CHAPTER5_SOURCE.json');

function readVerified(entry) {
  const buf = fs.readFileSync(path.join(root, 'evidence', source.directory, entry.file));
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

function findIifeConfig(client, fnName) {
  const found = [];
  function visit(n) {
    if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
      const inner = n.expression.expression;
      if (ts.isFunctionExpression(inner) && inner.name?.text === fnName) {
        found.push(client.literal(n.arguments[0]));
      }
    }
    ts.forEachChild(n, visit);
  }
  visit(client.ast);
  assert.equal(found.length, 1, 'Expected single IIFE config for ' + fnName);
  return found[0];
}

function extractBalanced(text, marker, openChar, closeChar) {
  const idx = text.indexOf(marker);
  assert.ok(idx >= 0, 'Marker not found: ' + marker);
  const start = text.indexOf(openChar, idx);
  assert.ok(start >= 0, 'Open char not found for: ' + marker);
  let depth = 0;
  let inStr = null;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === inStr) {
        inStr = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  throw new Error('Unbalanced block for: ' + marker);
}

const imageRef = (id, officialPath) =>
  officialPath ? { assetId: String(id), officialPath, rights: 'not-cleared', renderAllowed: false } : null;
const evidenceRef = (key) => ({
  file: source.soul.file,
  hash: source.soul.sha256,
  kind: 'hans-static-registration',
  key,
});

// =========================================================================
// 1. Chapter 5 stages (xe, yW, RO_C2T, RO_CHAPTER5, RO_CHAPTER5BOSS)
// =========================================================================
const stageRules = soul.findLiteral('yW');
const later = main.findLiteral('RO_C2T');
const allXe = main.findLiteral('xe');
const c5Config = findIifeConfig(main, 'c5Client');
const c5BossConfig = findIifeConfig(main, 'c5BossClient');
const roDgc = main.findLiteral('RO_DGC');
assert.ok(roDgc?.c5?.sfx === '・T10・第五章', 'Missing RO_DGC.c5');

const c5Defs = allXe.filter((s) => s.chapter === 5);
assert.deepEqual(c5Defs.map((s) => s.id), source.stageIds, 'Chapter 5 stage IDs mismatch');

const newStages = c5Defs.map((def, i) => {
  const rule = stageRules[def.id];
  const laps = later[def.id];
  assert.equal(rule.chapter, 5, 'yW chapter mismatch: ' + def.id);
  assert.equal(laps.length, 6, 'RO_C2T laps mismatch: ' + def.id);
  assert.ok(laps.every((l) => l.tier === 10 && l.mult === 2), 'RO_C2T tier/mult mismatch: ' + def.id);
  assert.equal(manifest.maps[rule.map], 'maps/' + rule.map + '/map.json', 'Manifest map missing: ' + rule.map);
  const normalMonsterIds = [...new Set(rule.waves.flatMap((w) => w.pool))];
  const bossMonsterIds = [...rule.bosses.map((b) => b.id), ...(rule.intruder ? [rule.intruder.id] : [])];
  const stageName = zh(def.name);
  assert.notEqual(stageName, def.name, 'Missing zh stage name for ' + def.id);
  return {
    id: def.id,
    name: stageName,
    tier: def.tier,
    gsMin: def.gsMin,
    levels: def.levels,
    chapter: 5,
    image: imageRef(rule.map, 'maps/' + rule.map + '/minimap.png'),
    lapTiers: laps.map((l) => l.tier),
    lapGS: laps.map((l) => l.gate),
    lapHp: laps.map((l) => l.hp),
    lapDamage: laps.map((l) => l.dmg),
    open: true,
    season: false,
    story: false,
    planned: false,
    normalMonsterIds,
    bossMonsterIds,
    ...(rule.intruder && { intruderBossId: rule.intruder.id }),
    ...(rule.duo && { duoBossIds: rule.duo.ids, duoName: zh(rule.duo.name) }),
    runLengthSeconds: rule.runLength,
    unlockAfterStageId: i ? c5Defs[i - 1].id : 'c4_biolab3',
    candidatePoolCount: normalMonsterIds.length,
    candidateBossCount: bossMonsterIds.length,
    provenance: { stage: 'official', monsterPool: 'official' },
  };
});

const c5StageIdSet = new Set(source.stageIds);
const membership = new Map();
for (const stage of newStages) {
  for (const [ids, boss] of [
    [stage.normalMonsterIds, false],
    [stage.bossMonsterIds, true],
  ]) {
    for (const id of ids) {
      if (!membership.has(id)) membership.set(id, []);
      membership.get(id).push({ stageId: stage.id, boss, verified: true, verificationState: 'official' });
    }
  }
}
assert.equal(membership.size, 41, 'Expected 41 unique Chapter 5 monsters');
assert.deepEqual([...membership.keys()].sort(), [...c5Config.mobs].sort(), 'RO_CHAPTER5.mobs mismatch');

// =========================================================================
// 2. Chapter 5 monsters (be)
// =========================================================================
const monsterDefs = new Map(soul.calls(['be'], ts.isObjectLiteralExpression).map((r) => [r.args[0].id, r.args[0]]));
const newMonsters = [...membership].map(([id, refs]) => {
  const m = monsterDefs.get(id);
  assert.ok(m, 'Missing monster def: ' + id);
  assert.ok([m.level, m.hp, m.damage, m.exp].every(Number.isFinite), 'Invalid monster stats: ' + id);
  const name = zh(m.name);
  assert.notEqual(name, m.name, 'Missing zh monster name for ' + id + ' (' + m.name + ')');
  return {
    id,
    name,
    originalName: m.name,
    boss: !!m.boss,
    stages: refs.map((r) => ({ id: r.stageId, boss: r.boss, verified: true })),
    sprite: null,
    stats: { level: m.level, hp: m.hp, damage: m.damage, exp: m.exp },
    bossRank: m.boss === 'mvp' ? 'mvp' : m.boss === 'mini' ? 'mini' : 'normal',
    fieldProvenance: { name: 'official', stage: 'official', stats: 'official' },
  };
});

// =========================================================================
// 3. Chapter 5 equipment (8 new items + UA drops + fixed affixes + Sand Dynasty set)
// =========================================================================
const catalog = getJson('public/data/catalog.json');
for (const stage of catalog.stages) {
  if (stage.chapter === 5) continue;
  for (const mobId of [...stage.normalMonsterIds, ...stage.bossMonsterIds]) {
    assert.ok(!membership.has(mobId), `Chapter 5 monster ${mobId} overlaps non-Chapter 5 stage ${stage.id}`);
  }
}
const ua = soul.findLiteral('UA');
const newItemSources = new Map();
for (const [mobId, refs] of membership) {
  const drops = ua[mobId];
  assert.ok(Array.isArray(drops) && drops.length > 0, 'Missing UA drops for ' + mobId);
  for (const { id: itemId, rate } of drops) {
    assert.ok(Number.isFinite(rate), 'Invalid rate for ' + mobId + ':' + itemId);
    if (!newItemSources.has(itemId)) newItemSources.set(itemId, []);
    newItemSources.get(itemId).push({
      sourceType: 'monsterDrop',
      monsterId: mobId,
      stageRefs: refs,
      rawRate: rate,
      verificationState: 'official',
      evidence: evidenceRef('UA:' + mobId + ':' + itemId),
    });
  }
}
assert.equal(newItemSources.size, 210, 'Expected 210 unique items dropped in Chapter 5');
assert.equal([...newItemSources.values()].flat().length, 224, 'Expected 224 Chapter 5 drop links');

const registrations = soul.calls(['Me', 'Z', 're', 'wr']);
const itemRegMap = new Map(registrations.filter((r) => r.op !== 'Me').map((r) => [r.args[0], r]));
const newEquipIdSet = new Set(source.itemIds);

const newEquipItems = source.itemIds.map((itemId) => {
  const reg = itemRegMap.get(itemId);
  assert.ok(reg, 'Missing re/Z/wr registration for item ' + itemId);
  const [, slot, , baseStats, meta] = reg.args;
  const asset = manifest.items[String(itemId)];
  assert.ok(asset?.name && asset.art && asset.icon, 'Missing manifest item ' + itemId);
  const translated = zh(asset.name);
  assert.notEqual(translated, asset.name, 'Missing zh translation for item ' + itemId + ' (' + asset.name + ')');
  const sources = newItemSources.get(itemId);
  assert.ok(sources?.length > 0, 'New item has no Chapter 5 UA drop source: ' + itemId);
  return {
    id: itemId,
    name: translated,
    originalName: asset.name,
    slot,
    jobs: Array.isArray(meta?.jobs) ? meta.jobs : [],
    gender: meta?.gender ?? null,
    bonuses: [],
    sources,
    image: imageRef(itemId, asset.art),
    icon: imageRef(itemId, asset.icon),
    fieldProvenance: { registration: 'official', name: 'official' },
    baseStats,
    chapterThree: false,
  };
});

const existingItemsMap = new Map(catalog.items.map((i) => [i.id, i]));
for (const itemId of newItemSources.keys()) {
  assert.ok(
    (existingItemsMap.has(itemId) || newEquipIdSet.has(itemId)) && itemRegMap.has(itemId) && manifest.items[String(itemId)],
    'Unknown item in Chapter 5 UA: ' + itemId
  );
}

const updatedItems = catalog.items
  .filter((i) => !newEquipIdSet.has(i.id))
  .map((i) => {
    const cleaned = i.sources.filter((s) => !membership.has(s.monsterId));
    return newItemSources.has(i.id) ? { ...i, sources: [...cleaned, ...newItemSources.get(i.id)] } : { ...i, sources: cleaned };
  });
updatedItems.push(...newEquipItems);
updatedItems.sort((a, b) => a.id - b.id);
assert.equal(updatedItems.length, 752, 'Expected 752 total equipment items');

// Equipment fixed affixes (extract from soul fixed-affix map with boundary checks)
const eqRules = getJson('src/data/hans-equipment-rules.json');
const expectedFixed = {
  5166: { slot: 'head_top', fixed: ['str'] },
  2388: { slot: 'armor', fixed: ['agi'] },
  2577: { slot: 'garment', fixed: ['flee'] },
  2459: { slot: 'shoes', fixed: ['hp'] },
  2675: { slot: 'acc', fixed: ['str'] },
  2153: { slot: 'shield', fixed: ['dr'] },
  13035: { slot: 'weapon', fixed: ['proj'], weaponType: '단검' },
  1539: { slot: 'weapon', fixed: ['boss'], weaponType: '클럽' },
};
for (const [idStr, rule] of Object.entries(expectedFixed)) {
  const reg = itemRegMap.get(Number(idStr));
  assert.ok(reg && reg.args[1] === rule.slot, 'Slot mismatch for fixed affix item: ' + idStr);
  const escaped = JSON.stringify(rule.fixed).replace(/[[\]"]/g, '\\$&');
  assert.ok(new RegExp(`[{,]${idStr}:${escaped}`).test(soulText), 'Soul fixed affix mismatch: ' + idStr);
  eqRules.records[idStr] = rule;
}

// Sand Dynasty gear set from RO_GSET (AST-extracted from gsetClient IIFE SETS argument)
const gsetTables = [];
(function findGset(n) {
  if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
    const inner = n.expression.expression;
    if (ts.isFunctionExpression(inner) && inner.name?.text === 'gsetClient') {
      gsetTables.push(main.literal(n.arguments[2]));
    }
  }
  ts.forEachChild(n, findGset);
})(main.ast);
assert.equal(gsetTables.length, 1, 'Expected single gsetClient IIFE for RO_GSET');
const sandRaw = gsetTables[0].find((s) => s.id === 'sand_dynasty');
assert.ok(sandRaw, 'Missing sand_dynasty in RO_GSET SETS');
assert.equal(sandRaw.id, 'sand_dynasty');
assert.equal(sandRaw.tier, 10);
assert.equal(sandRaw.needT11, true);
const itemById = new Map(updatedItems.map((i) => [i.id, i]));
const sandSet = {
  id: sandRaw.id,
  name: sandRaw.name,
  tier: sandRaw.tier,
  needT11: true,
  source: sandRaw.src,
  get: sandRaw.get,
  pieces: sandRaw.pieces.map((group) =>
    group.map((id) => {
      const it = itemById.get(id);
      assert.ok(it, 'Sand Dynasty piece missing: ' + id);
      return { id, name: it.name, slot: it.slot };
    })
  ),
  bonuses: [
    { pieces: 2, effects: ['暴擊率 +5%'] },
    { pieces: 3, effects: ['暴擊傷害 +15%'] },
    { pieces: 4, effects: ['傷害 +12%', '對頭目與菁英的傷害 +8%'] },
    { pieces: 5, effects: ['傷害 +10%', '對頭目與菁英的傷害 +8%'] },
  ],
};
assert.deepEqual(sandRaw.bonus, {
  2: { crit: 0.05 },
  3: { critDmg: 0.15 },
  4: { dmg: 0.12, boss: 0.08 },
  5: { dmg: 0.1, boss: 0.08 },
});
const gearSets = getJson('src/data/hans-gear-sets.json');
gearSets.sets = [...gearSets.sets.filter((s) => s.id !== 'sand_dynasty'), sandSet];
gearSets.reviewedAt = source.date;
gearSets.version = source.version;
gearSets.source = { file: source.main.file, sha256: source.main.sha256, symbol: 'RO_GSET' };
gearSets.policy =
  'HANS 客戶端套裝表：同一格任一物品即可；終局套裝要求物品 ID 與最低 Tier（副本品級、難度、品質不影響計件），第五章「沙之王朝套裝」另要求每件均為伺服器升級之「T10・第五章」精良品（needT11）。';

// =========================================================================
// 4. Chapter 5 cards (17 cards), abilities (7 MVP), card model, fusion, C4C/C4K
// =========================================================================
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

const allCards = registrations.filter((r) => r.op === 'Me');
assert.equal(allCards.length, 297, 'Expected 297 total card registrations in soul');
const c5CardRows = allCards.filter((r) => membership.has(r.args[1]));
assert.deepEqual(
  c5CardRows.map((r) => r.args[0]).sort((a, b) => a - b),
  source.cardIds,
  'Chapter 5 card IDs mismatch'
);

const floorRank = new Map();
for (const stage of allXe) {
  const bosses = stageRules[stage.id]?.bosses || [];
  for (const b of bosses.slice(0, -1)) if (!floorRank.has(b.id)) floorRank.set(b.id, 'mini');
  if (bosses.length) floorRank.set(bosses.at(-1).id, 'mvp');
}
// Duo bosses: both are MVPs in c5_sphinx / c5_rift
for (const sid of source.stageIds) {
  const duo = stageRules[sid]?.duo;
  if (duo?.ids) for (const id of duo.ids) floorRank.set(id, 'mvp');
}

const newCardIdSet = new Set(source.cardIds);
const newCards = c5CardRows.map((row) => {
  const [id, monsterId, equipSlot] = row.args;
  const asset = manifest.cards[String(id)];
  assert.ok(asset?.name && asset.image, 'Missing manifest card ' + id);
  const m = monsterDefs.get(monsterId);
  assert.ok(m, 'Missing monster def for card ' + id);
  const numerical = parseEffects(row);
  const translated = zh(asset.name);
  const name = translated !== asset.name ? translated : zh(m.name) + '卡片';
  assert.match(name, /[\u3400-\u9fff]/, 'Missing zh card name for ' + id);
  return {
    id,
    name,
    originalName: asset.name,
    monsterId,
    equipSlot,
    bonuses: numerical.map(formatEffect),
    effects: numerical,
    bossRank: m.boss === 'mvp' ? 'mvp' : m.boss === 'mini' ? 'mini' : 'normal',
    gsFloorRank: floorRank.get(monsterId) || (m.boss === 'mvp' ? 'mvp' : m.boss === 'mini' ? 'mini' : 'normal'),
    tags: [],
    sources: [
      {
        sourceType: 'monsterDrop',
        monsterId,
        stageRefs: membership.get(monsterId),
        verificationState: 'official',
        evidence: evidenceRef('Me:' + id),
      },
    ],
    image: imageRef(id, asset.image),
    fieldProvenance: { registration: 'official', name: 'official', effects: 'official' },
  };
});

// Special abilities (7 Chapter 5 MVP cards)
const cmbTable = nested(soul, 'RO_CMB', 'T');
const cmRuntime = findIifeConfig(main, 'cmRuntime');
const specialIds = c5CardRows.filter((r) => r.effectCalls.some((e) => e?.fn === 'RO_CMB')).map((r) => r.args[0]).sort((a, b) => a - b);
assert.deepEqual(specialIds, [4121, 4146, 4148, 4236, 4989, 4990, 4991]);

const abilityData = getJson('src/data/hans-card-abilities.json');
const mvpDescs = getJson('src/data/hans-mvp-descriptions.json');
for (const id of specialIds) {
  const key = String(id);
  const meta = cmbTable[key];
  const levels = cmRuntime[key];
  assert.ok(meta && Array.isArray(meta.zh) && meta.zh.length === 22, 'RO_CMB invalid for ' + id);
  assert.ok(Array.isArray(levels) && levels.length === 22, 'cmRuntime invalid for ' + id);
  assert.ok(meta.zh.every((line) => typeof line === 'string' && line.includes('尋寶率')), 'RO_CMB zh missing discovery text: ' + id);
  const entry = { discovery: meta.d };
  if (meta.ls !== undefined) entry.lifesteal = meta.ls;
  if (meta.low !== undefined) entry.lowHpDamage = meta.low;
  if (meta.bc !== undefined) entry.burnCrit = meta.bc;
  entry.levels = levels;
  abilityData[key] = entry;
  mvpDescs.descriptions[key] = meta.zh;
}
mvpDescs.reviewedAt = source.date;
mvpDescs.version = source.version;
mvpDescs.soulSha256 = source.soul.sha256;

// Card model (MX, MV2, CHM)
const model = getJson('src/data/hans-card-model.json');
const mxTable = nested(main, 'RO_CARDFLOOR', 'MX');
const mv2Table = nested(main, 'RO_CARDFLOOR', 'MV2');
const chmTable = nested(main, 'RO_CARDFLOOR', 'CHM');
const rfTable = nested(main, 'RO_CARDFLOOR', 'RF');
const mcTable = nested(main, 'RO_CARDFLOOR', 'MC');
assert.deepEqual(model.RF, rfTable, 'RF changed unexpectedly');
assert.deepEqual(model.MC, mcTable, 'MC changed unexpectedly');
for (const id of specialIds) {
  const key = String(id);
  assert.equal(mxTable[key].length, 22, 'MX length for ' + id);
  assert.equal(mv2Table[key].length, 22, 'MV2 length for ' + id);
  model.MX[key] = mxTable[key];
  model.MV2[key] = mv2Table[key];
}
for (const mobId of membership.keys()) {
  assert.equal(chmTable[mobId], 5, 'Expected CHM=5 for ' + mobId);
  model.CHM[mobId] = 5;
}

// Chapter 4/5 live multipliers & Chapter 5 rules
const c4cTable = nested(main, 'RO_CARDFLOOR', 'C4C');
const c4kTable = nested(main, 'RO_CARDFLOOR', 'C4K');
const clTable = nested(main, 'RO_CARDFLOOR', 'CL');
const c4Live = getJson('src/data/hans-chapter4-live.json');
for (const cls of ['c5_normal', 'c5_mini', 'c5_mvp', 'c5_hidden']) {
  assert.ok(Array.isArray(c4kTable[cls]) && c4kTable[cls].length >= 12, 'Missing C4K.' + cls);
  c4Live.cards.multipliers[cls] = c4kTable[cls];
}
for (const id of source.cardIds) {
  const key = String(id);
  const cls = c4cTable[key];
  assert.ok(['c5_normal', 'c5_mini', 'c5_mvp', 'c5_hidden'].includes(cls), 'Unexpected C4C for ' + id + ': ' + cls);
  c4Live.cards.classes[key] = cls;
}
c4Live.chapter5 = {
  version: source.version,
  date: source.date,
  stages: source.stageIds,
  unlock: { stage: 'c4_biolab3', lap: 6, gs: 13000 },
  gates: c5Config.gates,
  tiers: c5Config.tiers,
  count: c5Config.cnt,
  mapK: c5Config.mapK,
  advancedMaterialMultiplier: 8,
  duo: c5Config.duo,
  enhanced: {
    name: roDgc.c5.name,
    suffix: roDgc.c5.sfx,
    multiplier: roDgc.m[5],
    extraMultiplier: roDgc.x[5],
    effectiveTier: 11,
    note: roDgc.c5.note,
  },
  bossMechanics: {
    stages: c5BossConfig.stages,
    bosses: c5BossConfig.bosses,
    params: c5BossConfig.P,
    text: c5BossConfig.text,
  },
  source: { main: source.main, soul: source.soul, manifest: source.manifest },
};

// Fusion tiers
const fusion = getJson('src/data/hans-card-fusion.json');
for (const id of source.cardIds) {
  const c4Cls = c4cTable[String(id)];
  const clRank = clTable[String(id)] || 'normal';
  for (const tier of ['mini', 'mvp', 'hidden']) {
    fusion.tiers[tier] = fusion.tiers[tier].filter((x) => x !== id);
  }
  if (c4Cls === 'c5_hidden') {
    assert.equal(clRank, 'mvp');
    fusion.tiers.hidden.push(id);
  } else if (c4Cls === 'c5_mvp') {
    assert.equal(clRank, 'mvp');
    fusion.tiers.mvp.push(id);
  } else if (c4Cls === 'c5_mini') {
    assert.equal(clRank, 'mini');
    fusion.tiers.mini.push(id);
  } else {
    assert.equal(clRank, 'normal');
  }
}
for (const tier of ['mini', 'mvp', 'hidden']) fusion.tiers[tier].sort((a, b) => a - b);
fusion.updatedAt = source.date;

// =========================================================================
// 5. Experience data (src/data/hans-experience.json)
// =========================================================================
const xp = getJson('src/data/hans-experience.json');
xp.stages = xp.stages.filter((s) => !c5StageIdSet.has(s.id));
for (const stage of newStages) {
  const r = stageRules[stage.id];
  for (const id of [...stage.normalMonsterIds, ...r.bosses.map((b) => b.id)]) {
    const m = monsterDefs.get(id);
    xp.monsters[id] = { level: m.level, exp: m.exp };
  }
  const mapK = Number(c5Config.mapK?.[stage.id]) || 1;
  const lapCount = c5Config.cnt[stage.id].map((v) => Number((v * mapK).toFixed(6)));
  xp.stages.push({
    id: stage.id,
    name: stage.name,
    season: false,
    gs: stage.lapGS,
    waves: r.waves.map((w) => ({ from: w.from, to: w.to, rate: w.perSecond, maxAlive: w.maxAlive, pool: w.pool })),
    bosses: r.bosses.map((b) => ({ time: b.t, id: b.id })),
    jobCap: r.jobCap,
    jobExp: r.jobExp,
    bossEase: r.bossEase,
    laterChapterBase: later[stage.id].map((l) => l.mult),
    lapCount,
  });
}
xp.chapter5Source = { version: source.version, date: source.date, main: source.main, soul: source.soul };

// =========================================================================
// 6. Catalog assembly (public/data/catalog.json)
// =========================================================================
catalog.stages = [...catalog.stages.filter((s) => !c5StageIdSet.has(s.id)), ...newStages];
catalog.monsters = [...catalog.monsters.filter((m) => !membership.has(m.id)), ...newMonsters].sort((a, b) =>
  a.name.localeCompare(b.name, 'zh')
);
catalog.cards = [...catalog.cards.filter((c) => !newCardIdSet.has(c.id)), ...newCards].sort((a, b) => a.id - b.id);
catalog.items = updatedItems;
catalog.generatedAt = source.date;
catalog.official.chapter5 = {
  version: source.version,
  date: source.date,
  main: source.main,
  soul: source.soul,
  manifest: source.manifest,
};
assert.equal(catalog.stages.length, 31, 'Expected 31 total stages');
assert.equal(catalog.cards.length, 297, 'Expected 297 total cards');
assert.equal(catalog.items.length, 752, 'Expected 752 total items');
assert.equal(new Set(catalog.cards.map((c) => c.id)).size, 297, 'Duplicate card IDs');
assert.equal(new Set(catalog.items.map((i) => i.id)).size, 752, 'Duplicate item IDs');

// =========================================================================
// 7. Pets (src/data/hans-pets.json: 52 -> 56 pets)
// =========================================================================
const importMatch = mainText.match(/import\{([^}]+)\}from"\.\/soul_linker-[^"]+";/);
assert.ok(importMatch, 'Missing soul_linker import in main');
const aliasToExport = new Map();
for (const pair of importMatch[1].split(',')) {
  const [exp, alias] = pair.split(' as ');
  aliasToExport.set((alias || exp).trim(), exp.trim());
}
const exportMatch = soulText.match(/export\{([^}]+)\}/);
assert.ok(exportMatch, 'Missing export block in soul');
const exportToLocal = new Map();
for (const pair of exportMatch[1].split(',')) {
  const [local, exp] = pair.split(' as ');
  exportToLocal.set((exp || local).trim(), local.trim());
}
const resolvePetHelperStat = (alias) => {
  const exp = aliasToExport.get(alias);
  const loc = exportToLocal.get(exp);
  const stat = modifierStats[loc];
  assert.ok(stat, `Unknown pet helper ${alias} -> ${exp} -> ${loc}`);
  return stat;
};

const petStagesOf = (petId) => {
  const found = [];
  for (const st of catalog.stages) {
    if (st.story) continue;
    const allMobs = [...st.normalMonsterIds, ...st.bossMonsterIds];
    if (allMobs.includes(petId) || allMobs.includes('c4f_' + petId)) {
      found.push({ id: st.id, name: st.name });
    }
  }
  return found;
};

const pet3Cfg = JSON.parse(extractBalanced(mainText.slice(mainText.indexOf('var RO_PET3=')), '{"ids":', '{', '}'));
const pet3Set = new Set(pet3Cfg.ids);
assert.equal(pet3Set.size, 8);

const existingPets = getJson('src/data/hans-pets.json');
const existingPetNames = new Map(existingPets.pets.map((p) => [p.id, p.name]));
const petBlockStart = mainText.indexOf('lt("poring"');
const petBlockEnd = mainText.indexOf('const Aa=', petBlockStart);
const petBlock = mainText.slice(petBlockStart, petBlockEnd);
const parsedPets = [];
for (const m of petBlock.matchAll(/lt\("([^"]+)",(\d+),([^,]+),\[([^\]]*)\](?:,"([^"]+)")?\)/g)) {
  const [, id, eggStr, accStr, bonusStr, fromId] = m;
  const egg = Number(eggStr);
  const accessory = accStr === 'void 0' ? null : Number(accStr);
  const effects = [...bonusStr.matchAll(/([A-Za-z_$][A-Za-z0-9_$]*)\(([0-9.eE+-]+)\)/g)].map((bm) => ({
    stat: resolvePetHelperStat(bm[1]),
    value: Number(bm[2]),
  }));
  assert.ok(effects.length > 0, 'Pet missing effects: ' + id);
  const mobDef = monsterDefs.get(id);
  const eggAsset = manifest.items[String(egg)];
  const eggZh = eggAsset ? zh(eggAsset.name).replace(/寵物蛋$/, '') : '';
  const name = existingPetNames.get(id) || eggZh || (mobDef ? zh(mobDef.name) : zh(id));
  const stages = fromId ? [] : petStagesOf(id);
  parsedPets.push({
    id,
    name,
    egg,
    accessory,
    from: fromId || null,
    rare: pet3Set.has(id),
    stages,
    effects,
  });
}
assert.equal(parsedPets.length, 56, 'Expected 56 total pets');
for (const pid of source.petIds) {
  const p = parsedPets.find((x) => x.id === pid);
  assert.ok(p && p.stages.some((s) => s.id.startsWith('c5_')), 'Missing Chapter 5 pet or stage: ' + pid);
  assert.match(p.name, /[\u3400-\u9fff]/, 'Missing zh pet name for ' + pid);
}
existingPets.pets = parsedPets;
existingPets.rareEggMultiplier = pet3Cfg.mul;

// =========================================================================
// 8. Source audit (docs/HANS_SOURCE_AUDIT.json)
// =========================================================================
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
const latestChanged =
  audit.mechanicsLatest.main.sha256 !== source.main.sha256 ||
  audit.mechanicsLatest.soul.sha256 !== source.soul.sha256 ||
  audit.mechanicsLatest.manifest.sha256 !== source.manifest.sha256;
if (latestChanged) {
  const prev = { ...audit.mechanicsLatest };
  delete prev.previous;
  audit.mechanicsLatest = {
    date: source.date,
    version: source.version,
    directory: source.directory,
    note: '2026-12-10 第五章遠征更新：新增第五章 4 張地圖（索格拉特沙漠、螞蟻地獄、人面獅身像、次元裂縫）、41 隻怪物、17 張卡片（含 7 張王卡與套裝【魔王之軀】）、8 件裝備與「沙之王朝套裝」、4 隻新寵物及「T10・第五章」強化規則。',
    main: source.main,
    soul: source.soul,
    manifest: source.manifest,
    scope: '2026-12-10 第五章遠征增量同步：關卡、怪物、裝備與固定詞綴、沙之王朝套裝、卡片與 GS 係數表、特殊能力與合成表、經驗試算與寵物圖鑑。',
    previous: prev,
  };
}
const gearSetsChanged = audit.gearSetsLatest?.main?.sha256 !== source.main.sha256;
audit.gearSetsLatest = {
  version: source.version,
  date: source.date,
  directory: source.directory,
  main: source.main,
};

// =========================================================================
// 9. Stage all verified outputs to .tmp then rename together
// =========================================================================
const outputs = [
  putJson('public/data/catalog.json', catalog, 2),
  putJson('src/data/hans-equipment-rules.json', eqRules, 2),
  putJson('src/data/hans-gear-sets.json', gearSets, 2),
  putJson('src/data/hans-card-abilities.json', abilityData, 2),
  putJson('src/data/hans-mvp-descriptions.json', mvpDescs, 2),
  putJson('src/data/hans-card-model.json', model, 2),
  putJson('src/data/hans-chapter4-live.json', c4Live, 2),
  putJson('src/data/hans-card-fusion.json', fusion, 2),
  putJson('src/data/hans-experience.json', xp, 0),
  putJson('src/data/hans-pets.json', existingPets, 2),
];
if (latestChanged || gearSetsChanged) outputs.push(putJson('docs/HANS_SOURCE_AUDIT.json', audit, 2));
writeAllOutputs(outputs);

console.log(
  JSON.stringify(
    {
      stages: catalog.stages.length,
      monsters: catalog.monsters.length,
      items: catalog.items.length,
      cards: catalog.cards.length,
      pets: existingPets.pets.length,
      gearSets: gearSets.sets.length,
      newPets: source.petIds.map((id) => {
        const p = parsedPets.find((x) => x.id === id);
        return { id: p.id, name: p.name, egg: p.egg, stages: p.stages.map((s) => s.id), effects: p.effects };
      }),
      newItems: newEquipItems.map((i) => ({ id: i.id, name: i.name, slot: i.slot, jobs: i.jobs })),
      newCards: newCards.map((c) => ({ id: c.id, name: c.name, slot: c.equipSlot, c4c: c4cTable[c.id], bonuses: c.bonuses })),
    },
    null,
    2
  )
);
