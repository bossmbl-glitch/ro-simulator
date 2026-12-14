// 2026-12-10 18:00 HANS incremental static importer for Chapter 4 festival cards (4992-4995).
// Verifies SHA-256 of local gitignored snapshots and never executes upstream JS.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const source = require('../docs/HANS_V20261210_C4F_SOURCE.json');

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
const putJson = (rel, data, indent = 2) =>
  fs.writeFileSync(path.join(root, rel), JSON.stringify(data, null, indent) + '\n');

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

// =========================================================================
// 1. Verify Chapter 4 festival card bindings (RO_CHAPTER4 fcards/fintr + Me)
// =========================================================================
let c4Config = null;
function findC4Config(n) {
  if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
    const inner = n.expression.expression;
    if (ts.isFunctionExpression(inner) && inner.name?.text === 'c4Client') {
      c4Config = main.literal(n.arguments[0]);
    }
  }
  ts.forEachChild(n, findC4Config);
}
findC4Config(main.ast);
assert.ok(c4Config && c4Config.fcards && c4Config.fintr, 'Missing RO_CHAPTER4 fcards/fintr');

const targetIds = source.cardIds;
assert.deepEqual(targetIds, [4992, 4993, 4994, 4995]);
const targetIdSet = new Set(targetIds);

const fcardEntries = Object.entries(c4Config.fcards);
assert.deepEqual(
  fcardEntries.map(([, id]) => id).sort((a, b) => a - b),
  targetIds,
  'RO_CHAPTER4.fcards card IDs mismatch'
);
assert.deepEqual(c4Config.fintr, {
  c4f_dongzhi: ['c4f_stormy_knight'],
  c4f_newyear: ['c4f_white_lady'],
});

const stageRules = soul.findLiteral('yW');
const allXe = main.findLiteral('xe');
const monsterDefs = new Map(soul.calls(['be'], ts.isObjectLiteralExpression).map((r) => [r.args[0].id, r.args[0]]));
const floorRank = new Map();
for (const stage of allXe) {
  const bosses = stageRules[stage.id]?.bosses || [];
  for (const b of bosses.slice(0, -1)) if (!floorRank.has(b.id)) floorRank.set(b.id, 'mini');
  if (bosses.length) floorRank.set(bosses.at(-1).id, 'mvp');
}

const stagePoolByMonster = {
  c4f_hatii: { stageId: 'c4f_dongzhi', poolName: '冬至', role: 'mvp' },
  c4f_stormy_knight: { stageId: 'c4f_dongzhi', poolName: '冬至', role: 'intruder' },
  c4f_zhu_po_long: { stageId: 'c4f_newyear', poolName: '新年', role: 'mvp' },
  c4f_white_lady: { stageId: 'c4f_newyear', poolName: '新年', role: 'intruder' },
};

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

const allCards = soul.calls(['Me']);
assert.equal(allCards.length, 280, 'Expected 280 total card registrations in soul');
const newRows = allCards.filter((r) => targetIdSet.has(r.args[0]));
assert.equal(newRows.length, 4, 'Expected 4 new festival card registrations');
assert.deepEqual(
  [...new Set(newRows.map((r) => r.args[0]))].sort((a, b) => a - b),
  targetIds,
  'Duplicate or missing festival card IDs in Me()'
);

const newCards = newRows.map((row) => {
  const [id, monsterId, equipSlot] = row.args;
  assert.equal(c4Config.fcards[monsterId], id, 'fcards mismatch for ' + monsterId);
  const asset = manifest.cards[String(id)];
  assert.ok(asset?.name && asset.image, 'Missing manifest card ' + id);
  const m = monsterDefs.get(monsterId);
  assert.ok(m, 'Missing monster def ' + monsterId);
  const metaStage = stagePoolByMonster[monsterId];
  assert.ok(metaStage, 'Missing stage mapping ' + monsterId);
  const numerical = parseEffects(row);
  const translated = zh(asset.name);
  assert.notEqual(translated, asset.name, 'Missing zh translation for ' + asset.name);
  const roleLabel = metaStage.role === 'intruder' ? '闖入 Boss' : 'MVP';
  return {
    id,
    name: translated,
    originalName: asset.name,
    monsterId,
    equipSlot,
    bonuses: numerical.map(formatEffect),
    effects: numerical,
    bossRank: m.boss === 'mvp' ? 'mvp' : m.boss === 'mini' ? 'mini' : 'normal',
    gsFloorRank: floorRank.get(monsterId) || 'normal',
    tags: [],
    sources: [
      {
        sourceType: 'monsterDrop',
        monsterId,
        stageRefs: [
          {
            stageId: metaStage.stageId,
            boss: true,
            verified: true,
            verificationState: 'official',
          },
        ],
        verificationState: 'official',
        detail: `${metaStage.poolName} ${roleLabel} 擊倒後由伺服器擲骰、寄至信箱（依 V0.24.0 公告，節慶司儀「${metaStage.poolName}」獎池亦有小機率抽到，實際機率由伺服器設定）。`,
        evidence: {
          file: source.soul.file,
          hash: source.soul.sha256,
          kind: 'hans-static-registration',
          key: 'Me:' + id,
        },
      },
    ],
    image: {
      assetId: String(id),
      officialPath: asset.image,
      rights: 'not-cleared',
      renderAllowed: false,
    },
    fieldProvenance: {
      registration: 'official',
      name: 'official',
      effects: 'official',
    },
  };
});

// =========================================================================
// 2. Prepare public/data/catalog.json (write only after all checks pass)
// =========================================================================
const catalog = getJson('public/data/catalog.json');
catalog.cards = [...catalog.cards.filter((c) => !targetIdSet.has(c.id)), ...newCards].sort((a, b) => a.id - b.id);
assert.equal(catalog.cards.length, 280);
assert.equal(new Set(catalog.cards.map((c) => c.id)).size, 280, 'Duplicate card IDs in catalog');
catalog.official.v20261210c4f = {
  version: source.version,
  date: source.date,
  main: source.main,
  soul: source.soul,
  manifest: source.manifest,
};

// =========================================================================
// 3. Prepare src/data/hans-card-abilities.json & hans-mvp-descriptions.json
// =========================================================================
const cmbTable = nested(soul, 'RO_CMB', 'T');
let cmRuntime = null;
function findCmRuntime(n) {
  if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
    const inner = n.expression.expression;
    if (ts.isFunctionExpression(inner) && inner.name?.text === 'cmRuntime') {
      cmRuntime = main.literal(n.arguments[0]);
    }
  }
  ts.forEachChild(n, findCmRuntime);
}
findCmRuntime(main.ast);
assert.ok(cmRuntime, 'Missing cmRuntime in main');

const abilityData = getJson('src/data/hans-card-abilities.json');
const mvpDescs = getJson('src/data/hans-mvp-descriptions.json');
for (const id of targetIds) {
  const key = String(id);
  const meta = cmbTable[key];
  const levels = cmRuntime[key];
  assert.ok(meta && Array.isArray(meta.zh) && meta.zh.length === 22, 'RO_CMB invalid for ' + id);
  assert.ok(Array.isArray(levels) && levels.length === 22, 'RO_CMECH invalid for ' + id);
  assert.ok(meta.zh.every((line) => typeof line === 'string' && line.includes('尋寶率') && !line.includes('發現率')), 'RO_CMB zh check failed for ' + id);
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

// =========================================================================
// 4. Prepare src/data/hans-card-model.json (MX, MV2; verify CHM/RF/MC)
// =========================================================================
const model = getJson('src/data/hans-card-model.json');
const mxTable = nested(main, 'RO_CARDFLOOR', 'MX');
const mv2Table = nested(main, 'RO_CARDFLOOR', 'MV2');
const chmTable = nested(main, 'RO_CARDFLOOR', 'CHM');
const rfTable = nested(main, 'RO_CARDFLOOR', 'RF');
const mcTable = nested(main, 'RO_CARDFLOOR', 'MC');
assert.deepEqual(model.RF, rfTable, 'RF changed unexpectedly');
assert.deepEqual(model.MC, mcTable, 'MC changed unexpectedly');
for (const monsterId of Object.keys(stagePoolByMonster)) {
  assert.equal(chmTable[monsterId], undefined, 'Unexpected CHM entry for ' + monsterId);
  assert.equal(model.CHM[monsterId], undefined, 'Do not fabricate CHM entry for ' + monsterId);
}
for (const id of targetIds) {
  const key = String(id);
  assert.equal(mxTable[key].length, 22, 'MX length for ' + id);
  assert.equal(mv2Table[key].length, 22, 'MV2 length for ' + id);
  model.MX[key] = mxTable[key];
  model.MV2[key] = mv2Table[key];
}

// =========================================================================
// 5. Prepare src/data/hans-chapter4-live.json (derive festivalCards from yW + RO_CHAPTER4)
// =========================================================================
const c4cTable = nested(main, 'RO_CARDFLOOR', 'C4C');
const c4Live = getJson('src/data/hans-chapter4-live.json');
for (const id of targetIds) {
  const key = String(id);
  const cls = c4cTable[key];
  assert.ok(cls === 'mvp' || cls === 'hidden', 'Unexpected C4C class for ' + id + ': ' + cls);
  c4Live.cards.classes[key] = cls;
}
const festivalCards = {};
for (const stageId of ['c4f_dongzhi', 'c4f_newyear']) {
  const mvpMonsterId = stageRules[stageId]?.bosses?.at(-1)?.id;
  const intruderMonsterId = c4Config.fintr[stageId]?.[0];
  assert.ok(mvpMonsterId && intruderMonsterId, 'Missing festival bosses for ' + stageId);
  const mvpCardId = c4Config.fcards[mvpMonsterId];
  const intruderCardId = c4Config.fcards[intruderMonsterId];
  assert.ok(mvpCardId && intruderCardId, 'Missing fcards mapping for ' + stageId);
  festivalCards[stageId] = {
    mvp: { monsterId: mvpMonsterId, cardId: mvpCardId },
    intruder: { monsterId: intruderMonsterId, cardId: intruderCardId },
    drawPoolCards: [mvpCardId, intruderCardId],
  };
}
c4Live.festivalCards = festivalCards;
c4Live.festivalSource = {
  date: source.date,
  main: source.main,
  soul: source.soul,
};

// =========================================================================
// 6. Prepare src/data/hans-card-fusion.json (tiers.mvp / tiers.hidden)
// =========================================================================
const clTable = nested(main, 'RO_CARDFLOOR', 'CL');
const fusion = getJson('src/data/hans-card-fusion.json');
for (const id of targetIds) {
  assert.equal(clTable[String(id)], 'mvp', 'Expected CL mvp for ' + id);
  const c4Cls = c4cTable[String(id)];
  for (const tier of ['mini', 'mvp', 'hidden']) {
    fusion.tiers[tier] = fusion.tiers[tier].filter((x) => x !== id);
  }
  fusion.tiers[c4Cls === 'hidden' ? 'hidden' : 'mvp'].push(id);
}
for (const tier of ['mini', 'mvp', 'hidden']) fusion.tiers[tier].sort((a, b) => a - b);
fusion.updatedAt = source.date;

// =========================================================================
// 7. Prepare docs/HANS_SOURCE_AUDIT.json (mechanicsLatest)
// =========================================================================
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
const latestChanged =
  audit.mechanicsLatest.main.sha256 !== source.main.sha256 ||
  audit.mechanicsLatest.soul.sha256 !== source.soul.sha256 ||
  audit.mechanicsLatest.manifest.sha256 !== source.manifest.sha256;
const updatedAudit = latestChanged;
if (latestChanged) {
  const prev = { ...audit.mechanicsLatest };
  delete prev.previous;
  audit.mechanicsLatest = {
    date: source.date,
    version: source.version,
    directory: source.directory,
    note: '2026-12-10 18:00 更新：新增第四章節慶專屬卡片 4 張（#4992 冬至・卡崙、#4993 冬至・冰暴騎士、#4994 新年・豬婆龍、#4995 新年・白素貞）、2 組王卡套裝與冬至／新年節慶抽獎專屬卡池。',
    main: source.main,
    soul: source.soul,
    manifest: source.manifest,
    scope: '2026-12-10 18:00 增量同步：第四章節慶專屬卡片、特殊能力、套裝、GS 係數表、合成表與節慶抽獎卡池說明。',
    previous: prev,
  };
}

// =========================================================================
// 8. Commit all verified outputs together after every assertion succeeded
// =========================================================================
putJson('public/data/catalog.json', catalog, 2);
putJson('src/data/hans-card-abilities.json', abilityData, 2);
putJson('src/data/hans-mvp-descriptions.json', mvpDescs, 2);
putJson('src/data/hans-card-model.json', model, 2);
putJson('src/data/hans-chapter4-live.json', c4Live, 2);
putJson('src/data/hans-card-fusion.json', fusion, 2);
if (updatedAudit) putJson('docs/HANS_SOURCE_AUDIT.json', audit, 2);

console.log(
  JSON.stringify(
    {
      importedCards: newCards.map((c) => ({ id: c.id, name: c.name, slot: c.equipSlot, bonuses: c.bonuses, gsFloorRank: c.gsFloorRank })),
      totalCards: catalog.cards.length,
      abilitiesCount: Object.keys(abilityData).length,
      mvpDescsCount: Object.keys(mvpDescs.descriptions).length,
      fusionCounts: { mini: fusion.tiers.mini.length, mvp: fusion.tiers.mvp.length, hidden: fusion.tiers.hidden.length },
    },
    null,
    2
  )
);
