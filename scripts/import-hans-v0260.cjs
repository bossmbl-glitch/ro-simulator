// V0.26.0 incremental static importer: Chapter 5 festival stages, festival gear and sets,
// festival cards and Hero cards. Verifies SHA-256 of local gitignored snapshots and never
// executes upstream JS. Outputs are written only after every assertion succeeds.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const source = require('../docs/HANS_V0260_SOURCE.json');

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

const catalog = getJson('public/data/catalog.json');
const heroIdSet = new Set(source.heroCardIds);
const festCardSet = new Set(source.cardIds);
const stageSet = new Set(source.stageIds);
const itemSet = new Set(source.itemIds);
const festivalNames = { c5f_frost: '冰原長夜', c5f_lunar: '新春聚會' };

// 1. Stages
const stageRules = soul.findLiteral('yW');
const later = main.findLiteral('RO_C2T');
const defs = main.findLiteral('xe').filter((s) => stageSet.has(s.id));
assert.deepEqual(defs.map((s) => s.id), source.stageIds, 'Festival stage IDs mismatch');
const newStages = defs.map((def) => {
  const rule = stageRules[def.id];
  const laps = later[def.id];
  assert.ok(rule.chapter === 5 && rule.special === true && def.chapter === 5, 'Not a Chapter 5 special stage: ' + def.id);
  assert.ok(laps.length === 6 && laps.every((l) => l.tier === 10 && l.mult === 2), 'RO_C2T mismatch: ' + def.id);
  assert.equal(manifest.maps[rule.map], 'maps/' + rule.map + '/map.json', 'Manifest map missing: ' + rule.map);
  assert.equal(zh(def.name), festivalNames[def.id], 'Stage zh name mismatch: ' + def.id);
  assert.equal(rule.intruder?.at, 480, 'Intruder time changed: ' + def.id);
  const normalMonsterIds = [...new Set(rule.waves.flatMap((w) => w.pool))];
  const bossMonsterIds = [...rule.bosses.map((b) => b.id), rule.intruder.id];
  return {
    id: def.id, name: festivalNames[def.id], tier: def.tier, gsMin: def.gsMin, levels: def.levels, chapter: 5,
    image: imageRef(rule.map, 'maps/' + rule.map + '/minimap.png'),
    lapTiers: laps.map((l) => l.tier), lapGS: laps.map((l) => l.gate), lapHp: laps.map((l) => l.hp), lapDamage: laps.map((l) => l.dmg),
    open: true, season: true, story: false, planned: false,
    normalMonsterIds, bossMonsterIds, intruderBossId: rule.intruder.id,
    runLengthSeconds: rule.runLength, unlockAfterStageId: 'c5_rift',
    candidatePoolCount: normalMonsterIds.length, candidateBossCount: bossMonsterIds.length,
    provenance: { stage: 'official', monsterPool: 'official' },
  };
});
const membership = new Map();
for (const stage of newStages)
  for (const [ids, boss] of [[stage.normalMonsterIds, false], [stage.bossMonsterIds, true]])
    for (const id of ids) {
      if (!membership.has(id)) membership.set(id, []);
      membership.get(id).push({ stageId: stage.id, boss, verified: true, verificationState: 'official' });
    }
assert.equal(membership.size, 20, 'Expected 20 festival monsters');
for (const stage of catalog.stages) {
  if (stageSet.has(stage.id)) continue;
  for (const id of [...stage.normalMonsterIds, ...stage.bossMonsterIds]) assert.ok(!membership.has(id), 'Festival monster reused: ' + id);
}

// 2. Monsters
const monsterDefs = new Map(soul.calls(['be'], ts.isObjectLiteralExpression).map((r) => [r.args[0].id, r.args[0]]));
const newMonsters = [...membership].map(([id, refs]) => {
  const m = monsterDefs.get(id);
  assert.ok(m && [m.level, m.hp, m.damage, m.exp].every(Number.isFinite), 'Invalid monster: ' + id);
  const name = zh(m.name);
  assert.notEqual(name, m.name, 'Missing zh monster name: ' + id);
  return {
    id, name, originalName: m.name, boss: !!m.boss,
    stages: refs.map((r) => ({ id: r.stageId, boss: r.boss, verified: true })), sprite: null,
    stats: { level: m.level, hp: m.hp, damage: m.damage, exp: m.exp },
    bossRank: m.boss === 'mvp' ? 'mvp' : m.boss === 'mini' ? 'mini' : 'normal',
    fieldProvenance: { name: 'official', stage: 'official', stats: 'official' },
  };
});

// 3. Equipment, drops, fixed affixes, gear sets
const ua = soul.findLiteral('UA');
const drops = new Map();
for (const [mobId, refs] of membership) {
  assert.ok(Array.isArray(ua[mobId]) && ua[mobId].length, 'Missing UA drops: ' + mobId);
  for (const { id: itemId, rate } of ua[mobId]) {
    assert.ok(Number.isFinite(rate), 'Invalid rate: ' + mobId + ':' + itemId);
    if (!drops.has(itemId)) drops.set(itemId, []);
    drops.get(itemId).push({
      sourceType: 'monsterDrop', monsterId: mobId, stageRefs: refs, rawRate: rate,
      verificationState: 'official', evidence: evidenceRef('UA:' + mobId + ':' + itemId),
    });
  }
}
const registrations = soul.calls(['Me', 'Z', 're', 'wr']);
const itemReg = new Map(registrations.filter((r) => r.op !== 'Me').map((r) => [r.args[0], r]));
const newItems = source.itemIds.map((itemId) => {
  const reg = itemReg.get(itemId);
  assert.ok(reg, 'Missing registration: ' + itemId);
  const [, slot, , baseStats, meta] = reg.args;
  const asset = manifest.items[String(itemId)];
  assert.ok(asset?.name && asset.art && asset.icon, 'Missing manifest item: ' + itemId);
  const name = zh(asset.name);
  assert.notEqual(name, asset.name, 'Missing zh item name: ' + itemId);
  assert.ok(drops.get(itemId)?.length, 'No drop source: ' + itemId);
  return {
    id: itemId, name, originalName: asset.name, slot,
    jobs: Array.isArray(meta?.jobs) ? meta.jobs : [], gender: meta?.gender ?? null, bonuses: [],
    sources: drops.get(itemId), image: imageRef(itemId, asset.art), icon: imageRef(itemId, asset.icon),
    fieldProvenance: { registration: 'official', name: 'official' }, baseStats, chapterThree: false,
  };
});
const existingItems = new Set(catalog.items.map((i) => i.id));
for (const id of drops.keys()) assert.ok(existingItems.has(id) || itemSet.has(id), 'Unknown dropped item: ' + id);
const items = catalog.items
  .filter((i) => !itemSet.has(i.id))
  .map((i) => {
    const kept = i.sources.filter((s) => !membership.has(s.monsterId));
    return { ...i, sources: drops.has(i.id) ? [...kept, ...drops.get(i.id)] : kept };
  })
  .concat(newItems)
  .sort((a, b) => a.id - b.id);

const eqRules = getJson('src/data/hans-equipment-rules.json');
for (const item of newItems) {
  const found = [...soulText.matchAll(new RegExp(`[{,]${item.id}:(\\["[a-z]+"(?:,"[a-z]+")*\\])`, 'gi'))];
  assert.equal(found.length, 1, 'Expected one fixed affix row: ' + item.id);
  const wtype = itemReg.get(item.id).args[4]?.wtype;
  eqRules.records[String(item.id)] = { slot: item.slot, fixed: JSON.parse(found[0][1]), ...(wtype && { weaponType: wtype }) };
}

const gsetTables = [];
(function find(n) {
  if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
    const inner = n.expression.expression;
    if (ts.isFunctionExpression(inner) && inner.name?.text === 'gsetClient') gsetTables.push(main.literal(n.arguments[2]));
  }
  ts.forEachChild(n, find);
})(main.ast);
assert.equal(gsetTables.length, 1, 'Expected single gsetClient table');
const SET_TEXT = {
  frostbound: {
    raw: { 2: { hp: 0.06, vit: 4 }, 3: { dr: 0.04 }, 4: { dmg: 0.1, boss: 0.06 }, 5: { dmg: 0.08, critDmg: 0.1 } },
    bonuses: [['最大 HP +6%', 'VIT +4'], ['減傷 +4%'], ['傷害 +10%', '對頭目與菁英的傷害 +6%'], ['傷害 +8%', '暴擊傷害 +10%']],
  },
  lunarfair: {
    raw: { 2: { crit: 0.04, luk: 4 }, 3: { critDmg: 0.12 }, 4: { dmg: 0.1, boss: 0.06 }, 5: { dmg: 0.08, exp: 0.05 } },
    bonuses: [['暴擊率 +4%', 'LUK +4'], ['暴擊傷害 +12%'], ['傷害 +10%', '對頭目與菁英的傷害 +6%'], ['傷害 +8%', '經驗值 +5%']],
  },
};
const itemById = new Map(items.map((i) => [i.id, i]));
const newSets = Object.entries(SET_TEXT).map(([id, text]) => {
  const raw = gsetTables[0].find((s) => s.id === id);
  assert.ok(raw && raw.tier === 10 && !raw.needT11, 'Unexpected set shape: ' + id);
  assert.deepEqual(raw.bonus, text.raw, 'Set bonus changed: ' + id);
  return {
    id, name: raw.name, tier: raw.tier, source: raw.src, get: raw.get,
    pieces: raw.pieces.map((group) => group.map((pid) => {
      const it = itemById.get(pid);
      assert.ok(it, 'Set piece missing: ' + pid);
      return { id: pid, name: it.name, slot: it.slot };
    })),
    bonuses: text.bonuses.map((effects, i) => ({ pieces: i + 2, effects })),
  };
});
const gearSets = getJson('src/data/hans-gear-sets.json');
gearSets.sets = [...gearSets.sets.filter((s) => !SET_TEXT[s.id]), ...newSets];
gearSets.reviewedAt = source.date;
gearSets.version = source.version;
gearSets.source = { file: source.main.file, sha256: source.main.sha256, symbol: 'RO_GSET' };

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

// 4. Festival cards and Hero cards
function jsonAfter(text, marker) {
  const at = text.indexOf(marker);
  assert.ok(at >= 0 && text.indexOf(marker, at + 1) < 0, 'Expected single marker: ' + marker);
  const start = text.indexOf('{', at);
  return JSON.parse(extractBalanced(text.slice(start), '{', '{', '}'));
}
// Build-time card tiers and Hero card stage lists shipped as JSON literals in the client.
// The recycler config appears twice; only the Hero-card revision carries a "hero" list.
const synthMarker = '{"label":["一周目","二周目","三周目","四周目","五周目","六周目"],"suffix"';
const synthConfigs = [];
for (let at = mainText.indexOf(synthMarker); at >= 0; at = mainText.indexOf(synthMarker, at + 1))
  synthConfigs.push(JSON.parse(extractBalanced(mainText.slice(at, at + 100000), '{', '{', '}')));
const heroConfigs = synthConfigs.filter((c) => c.hero);
assert.equal(heroConfigs.length, 1, 'Expected one config with a Hero list');
const synth = heroConfigs[0];
assert.deepEqual([...synth.hero].sort((a, b) => a - b), source.heroCardIds, 'Hero card list mismatch');
const heroStages = new Map();
const addHero = (card, kind, chapter, stageId) => {
  assert.ok(heroIdSet.has(card.id) && !heroStages.has(card.id), 'Unexpected Hero card: ' + card.id);
  heroStages.set(card.id, { kind, chapter, stageId, zh: card.zh });
};
const hcard = jsonAfter(mainText, '"hcard":{"c4_juperos"');
const hcardx = jsonAfter(mainText, '"hcardx":{"mini"');
for (const [stageId, list] of Object.entries(hcard)) for (const c of list) addHero(c, 'mvp', Number(stageId[1]), stageId);
for (const [stageId, list] of Object.entries(hcardx.mini)) for (const c of list) addHero(c, 'mini', Number(stageId[1]), stageId);
for (const [chapter, c] of Object.entries(hcardx.elite)) addHero(c, 'elite', Number(chapter), null);
assert.equal(heroStages.size, 41);

const allCards = registrations.filter((r) => r.op === 'Me');
assert.equal(allCards.length, 344, 'Expected 344 card registrations');
const have = new Set(catalog.cards.map((c) => c.id));
const rows = allCards.filter((r) => festCardSet.has(r.args[0]) || heroIdSet.has(r.args[0]));
assert.equal(rows.length, 47);
assert.deepEqual(allCards.filter((r) => !have.has(r.args[0]) && !festCardSet.has(r.args[0]) && !heroIdSet.has(r.args[0])), [], 'Unhandled new card registration');

const floorRank = new Map();
for (const stage of main.findLiteral('xe')) {
  if (!stageSet.has(stage.id)) continue;
  const bosses = stageRules[stage.id].bosses;
  for (const b of bosses.slice(0, -1)) floorRank.set(b.id, 'mini');
  floorRank.set(bosses.at(-1).id, 'mvp');
}
const stageName = (id) => {
  const s = catalog.stages.find((x) => x.id === id);
  assert.ok(s, 'Unknown base stage: ' + id);
  return s.name;
};
const stageNameOf = (monsterId) => festivalNames[membership.get(monsterId)[0].stageId];
const FEST_DRAW_ONLY = new Set([4463, 4998]);
const HERO_RATES = { mvp: '英雄 0.5%／改+1 0.8%／改+2 1.2%', mini: '英雄 0.5%／改+1 0.6%／改+2 0.9%', elite: '英雄 0.33%／改+1 0.45%／改+2 0.60%' };

const newCards = rows.map((row) => {
  const [id, monsterId, equipSlot] = row.args;
  const asset = manifest.cards[String(id)];
  assert.ok(asset?.name && asset.image, 'Missing manifest card ' + id);
  const hero = heroStages.get(id);
  const effects = parseEffects(row);
  const name = hero ? hero.zh : zh(asset.name);
  assert.match(name, /[\u3400-\u9fff]/, 'Missing zh card name ' + id);
  let bossRank, gsFloorRank, cardSource;
  const base = { verificationState: 'official', evidence: evidenceRef('Me:' + id) };
  if (hero) {
    bossRank = hero.kind === 'elite' ? 'normal' : hero.kind;
    gsFloorRank = 'normal'; // Hero monster ids are not stage mvp/minis, so the client applies no boss floor.
    const where = hero.kind === 'elite'
      ? `第${hero.chapter === 4 ? '四' : '五'}章英雄關卡的英雄精英`
      : `「${stageName(hero.stageId)}」英雄關卡的${hero.kind === 'mvp' ? ' MVP ' : '小王'}`;
    cardSource = {
      sourceType: 'event', label: '英雄關卡', monsterId: null, stageRefs: [], ...base,
      detail: `${where}掉落，由伺服器擲骰、寄至信箱，組隊時每人各自擲（V0.26.0 公告機率：${HERO_RATES[hero.kind]}）。`,
    };
  } else if (FEST_DRAW_ONLY.has(id)) {
    const m = monsterDefs.get(monsterId);
    bossRank = m.boss === 'mini' ? 'mini' : m.boss === 'mvp' ? 'mvp' : 'normal';
    gsFloorRank = floorRank.get(monsterId) || 'normal';
    cardSource = {
      sourceType: 'event', label: '節慶抽獎', monsterId: null, stageRefs: [], ...base,
      detail: `節慶司儀「${stageNameOf(monsterId)}」獎池抽取（V0.26.0 公告：小王卡只能在節慶 NPC 抽到，機率由伺服器設定）。`,
    };
  } else {
    const m = monsterDefs.get(monsterId);
    assert.ok(m && membership.has(monsterId), 'Festival card monster missing: ' + id);
    bossRank = m.boss === 'mini' ? 'mini' : m.boss === 'mvp' ? 'mvp' : 'normal';
    gsFloorRank = floorRank.get(monsterId) || 'normal';
    cardSource = {
      sourceType: 'monsterDrop', monsterId, stageRefs: membership.get(monsterId), ...base,
      detail: `伺服器開啟節慶卡掉落時，擊倒後擲骰寄至信箱（V0.26.0 用戶端與公告，機率由伺服器設定）。`,
    };
  }
  return {
    id, name, originalName: asset.name, monsterId, equipSlot,
    bonuses: effects.map(formatEffect), effects, bossRank, gsFloorRank, tags: [],
    sources: [cardSource], image: imageRef(id, asset.image),
    fieldProvenance: { registration: 'official', name: 'official', effects: 'official' },
  };
});

// Special abilities, card model
const cmbTable = nested(soul, 'RO_CMB', 'T');
const cmRuntime = findIifeConfig(main, 'cmRuntime');
const specialIds = rows.filter((r) => r.effectCalls.some((e) => e?.fn === 'RO_CMB')).map((r) => r.args[0]).sort((a, b) => a - b);
assert.deepEqual(specialIds, [4376, 4462, 4968, 4969, 4970, 4971, 4972, 4973, 4974, 4975, 4976, 4977, 4978, 4979, 4996, 4997]);
const abilityData = getJson('src/data/hans-card-abilities.json');
const mvpDescs = getJson('src/data/hans-mvp-descriptions.json');
const model = getJson('src/data/hans-card-model.json');
const mxTable = nested(main, 'RO_CARDFLOOR', 'MX');
const mv2Table = nested(main, 'RO_CARDFLOOR', 'MV2');
const chmTable = nested(main, 'RO_CARDFLOOR', 'CHM');
assert.deepEqual(model.RF, nested(main, 'RO_CARDFLOOR', 'RF'), 'RF changed');
assert.deepEqual(model.MC, nested(main, 'RO_CARDFLOOR', 'MC'), 'MC changed');
for (const row of rows) assert.equal(chmTable[row.args[1]], undefined, 'Unexpected CHM for ' + row.args[1]);
for (const id of specialIds) {
  const key = String(id);
  const meta = cmbTable[key];
  const levels = cmRuntime[key];
  assert.ok(meta?.zh?.length === 22 && levels?.length === 22, 'Ability table invalid: ' + id);
  assert.ok(mxTable[key]?.length === 22 && mv2Table[key]?.length === 22, 'MX/MV2 invalid: ' + id);
  const entry = { discovery: meta.d };
  if (meta.ls !== undefined) entry.lifesteal = meta.ls;
  if (meta.low !== undefined) entry.lowHpDamage = meta.low;
  if (meta.bc !== undefined) entry.burnCrit = meta.bc;
  entry.levels = levels;
  abilityData[key] = entry;
  mvpDescs.descriptions[key] = meta.zh;
  model.MX[key] = mxTable[key];
  model.MV2[key] = mv2Table[key];
}
mvpDescs.reviewedAt = source.date;
mvpDescs.version = source.version;
mvpDescs.soulSha256 = source.soul.sha256;

// Multipliers and fusion tiers
const c4cTable = nested(main, 'RO_CARDFLOOR', 'C4C');
const c4kTable = nested(main, 'RO_CARDFLOOR', 'C4K');
const live = getJson('src/data/hans-chapter4-live.json');
const heroClasses = ['c4h_mvp', 'c5h_mvp', 'c4h_mini', 'c4h_elite', 'c5h_mini', 'c5h_elite'];
for (const cls of heroClasses) {
  assert.ok(c4kTable[cls]?.length >= 12, 'Missing C4K.' + cls);
  live.cards.multipliers[cls] = c4kTable[cls];
}
for (const id of source.heroCardIds) {
  const cls = c4cTable[String(id)];
  assert.ok(heroClasses.includes(cls), 'Unexpected Hero class ' + id + ': ' + cls);
  live.cards.classes[String(id)] = cls;
}
for (const id of source.cardIds) assert.equal(c4cTable[String(id)], undefined, 'Festival card gained a class: ' + id);

const fusion = getJson('src/data/hans-card-fusion.json');
for (const id of [...source.cardIds, ...source.heroCardIds]) {
  const tier = synth.ct[String(id)];
  assert.ok(tier === 'mvp' || tier === 'mini', 'Missing build-time tier: ' + id);
  for (const t of ['mini', 'mvp', 'hidden']) fusion.tiers[t] = fusion.tiers[t].filter((x) => x !== id);
  fusion.tiers[tier].push(id);
}
for (const t of ['mini', 'mvp', 'hidden']) fusion.tiers[t].sort((a, b) => a - b);
fusion.updatedAt = source.date;

// 5. Experience data
const xp = getJson('src/data/hans-experience.json');
xp.stages = xp.stages.filter((s) => !stageSet.has(s.id));
for (const stage of newStages) {
  const r = stageRules[stage.id];
  for (const id of [...stage.normalMonsterIds, ...r.bosses.map((b) => b.id)]) {
    const m = monsterDefs.get(id);
    xp.monsters[id] = { level: m.level, exp: m.exp };
  }
  xp.stages.push({
    id: stage.id, name: stage.name, season: true, gs: stage.lapGS,
    waves: r.waves.map((w) => ({ from: w.from, to: w.to, rate: w.perSecond, maxAlive: w.maxAlive, pool: w.pool })),
    bosses: r.bosses.map((b) => ({ time: b.t, id: b.id })),
    jobCap: r.jobCap, jobExp: r.jobExp, bossEase: r.bossEase,
    laterChapterBase: later[stage.id].map((l) => l.mult),
    lapCount: later[stage.id].map((l) => l.cnt),
  });
}

// 6. Catalog and audit
catalog.stages = [...catalog.stages.filter((s) => !stageSet.has(s.id)), ...newStages];
catalog.monsters = [...catalog.monsters.filter((m) => !membership.has(m.id)), ...newMonsters].sort((a, b) => a.name.localeCompare(b.name, 'zh'));
const newCardIds = new Set(newCards.map((c) => c.id));
catalog.cards = [...catalog.cards.filter((c) => !newCardIds.has(c.id)), ...newCards].sort((a, b) => a.id - b.id);
catalog.items = items;
catalog.generatedAt = source.date;
catalog.official.v0260 = { version: source.version, date: source.date, main: source.main, soul: source.soul, manifest: source.manifest };
assert.equal(catalog.stages.length, 33);
assert.equal(catalog.cards.length, 344);
assert.equal(catalog.items.length, 764);
assert.equal(new Set(catalog.cards.map((c) => c.id)).size, 344);
assert.equal(new Set(catalog.items.map((i) => i.id)).size, 764);
assert.equal(new Set(catalog.monsters.map((m) => m.id)).size, catalog.monsters.length);

const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
if (audit.mechanicsLatest.main.sha256 !== source.main.sha256) {
  const previous = { ...audit.mechanicsLatest };
  delete previous.previous;
  audit.mechanicsLatest = {
    date: source.date, version: source.version, directory: source.directory, note: source.note,
    main: source.main, soul: source.soul, manifest: source.manifest,
    scope: '2026-12-12 增量同步：第五章節慶關卡與怪物、節慶裝備與套裝、節慶卡與英雄卡、特殊能力、卡片倍率與合成分級、經驗試算。',
    previous,
  };
}
audit.gearSetsLatest = { version: source.version, date: source.date, directory: source.directory, main: source.main };

writeAllOutputs([
  putJson('public/data/catalog.json', catalog, 2),
  putJson('src/data/hans-equipment-rules.json', eqRules, 2),
  putJson('src/data/hans-gear-sets.json', gearSets, 2),
  putJson('src/data/hans-card-abilities.json', abilityData, 2),
  putJson('src/data/hans-mvp-descriptions.json', mvpDescs, 2),
  putJson('src/data/hans-card-model.json', model, 2),
  putJson('src/data/hans-chapter4-live.json', live, 2),
  putJson('src/data/hans-card-fusion.json', fusion, 2),
  putJson('src/data/hans-experience.json', xp, 0),
  putJson('docs/HANS_SOURCE_AUDIT.json', audit, 2),
]);
console.log(JSON.stringify({
  stages: catalog.stages.length, monsters: catalog.monsters.length, items: catalog.items.length, cards: catalog.cards.length,
  newItems: newItems.map((i) => [i.id, i.name, i.slot, eqRules.records[i.id].fixed.join('+')]),
  festCards: newCards.filter((c) => festCardSet.has(c.id)).map((c) => [c.id, c.name, c.equipSlot, c.gsFloorRank, c.bonuses.join(' / ')]),
}, null, 1));
