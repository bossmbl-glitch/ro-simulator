// 無際篇章 · 其一靜態增量匯入（快照見 docs/HANS_BD1_SOURCE.json）。
// 三份快照先驗證 SHA-256，只以 TypeScript AST 讀取字面值，不執行上游程式碼；
// 全部檢查通過後才以 .tmp 暫存檔逐檔原子替換，可重複執行且結果不變。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const source = JSON.parse(fs.readFileSync(path.join(root, 'docs/HANS_BD1_SOURCE.json'), 'utf8'));
assert.equal(source.directory, 'hans-20261223');
assert.equal(source.version, '0.33.2');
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
const putJson = (rel, data) => ({ dest: path.join(root, rel), content: JSON.stringify(data, null, 2) + '\n' });
function writeAllOutputs(entries) {
  const staged = entries.map(({ dest, content }) => {
    const tmp = dest + '.tmp.' + process.pid;
    fs.writeFileSync(tmp, content, 'utf8');
    return { tmp, dest };
  });
  for (const { tmp, dest } of staged) fs.renameSync(tmp, dest);
}

// 官方繁中字典（aA／KI 與其後的 Object.assign 擴充）。
const zhDict = soul.findLiteral('aA');
const generalDict = soul.findLiteral('KI');
for (const statement of soul.ast.statements) {
  const call = ts.isExpressionStatement(statement) && statement.expression;
  if (!call || !ts.isCallExpression(call) || call.expression.getText(soul.ast) !== 'Object.assign') continue;
  const [target, ...tables] = call.arguments;
  const name = target?.getText(soul.ast);
  const dest = name === 'aA' ? zhDict : name === 'KI' ? generalDict : null;
  if (dest) for (const table of tables) Object.assign(dest, soul.literal(table));
}
const zhOf = (name) => zhDict[name] || generalDict[name] || null;

function nested(client, ancestor, name) {
  const found = [];
  (function visit(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name) found.push(client.literal(n.initializer));
    ts.forEachChild(n, visit);
  })(client.declarations.get(ancestor));
  assert.equal(found.length, 1, 'Expected single declaration for ' + ancestor + '.' + name);
  return found[0];
}
// 具名 IIFE 的引數字面值；同名多次呼叫時以 pick 篩選，最後必須唯一。
function iife(client, fnName, index = 0, pick = () => true) {
  const found = [];
  (function visit(n) {
    if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
      const inner = n.expression.expression;
      if (ts.isFunctionExpression(inner) && inner.name?.text === fnName) {
        const value = client.literal(n.arguments[index]);
        if (value !== undefined && pick(value)) found.push(value);
      }
    }
    ts.forEachChild(n, visit);
  })(client.ast);
  assert.equal(found.length, 1, 'Expected single IIFE argument for ' + fnName + '[' + index + ']');
  return found[0];
}

const imageRef = (id, officialPath) =>
  officialPath ? { assetId: String(id), officialPath, rights: 'not-cleared', renderAllowed: false } : null;
const evidenceRef = (key, file = source.soul) => ({ file: file.file, hash: file.sha256, kind: 'hans-static-registration', key });
const sameSet = (a, b, label) => assert.deepEqual([...a].map(String).sort(), [...b].map(String).sort(), label);
const byNum = (a, b) => a - b;

// =========================================================================
// 1. 來源設定表
// =========================================================================
const bd1 = iife(main, 'bd1Client');
const hosts = iife(main, 'bd1HostClient');
const bossCfg = iife(main, 'bd1BossClient');
const mcCfg = iife(main, 'mcRuntime');
const bcCfg = iife(main, 'bcRuntime');
const bspCfg = iife(main, 'bspRuntime');
const eleCfg = iife(main, 'eleRuntime');
const forgeCfg = iife(main, 'forgeRuntime');
const wbCfg = iife(main, 'wbRuntime');
const csetCfg = iife(main, 'bd1CsetClient');
const scdx = iife(main, 'scdxRuntime', 7);
const heroText = iife(main, 'heroCt', 5);
const cmLevels = iife(main, 'cmRuntime', 0);
const cmSets = iife(main, 'cmRuntime', 5);
const gsetSets = iife(main, 'gsetClient', 2);
const gsetStats = iife(main, 'gsetClient', 3);
const gsetB1 = iife(main, 'gsetClient', 5);
const libZh = iife(main, 'libClient', 2, (v) => v?.bd1?.t?.name === '無際篇章');
const lap = iife(main, 'lapClient', 0).c2.bd1;
const later = main.findLiteral('RO_C2T');
const dgc = main.findLiteral('RO_DGC');
const xe = main.findLiteral('xe');
const yW = soul.findLiteral('yW');
const ua = soul.findLiteral('UA');
const fixedAffix = soul.findLiteral('s6');
const floor = (key) => nested(main, 'RO_CARDFLOOR', key);
const cmbMeta = nested(soul, 'RO_CMB', 'T');
const cmbNames = nested(soul, 'RO_CMB', 'ST');

assert.equal(bd1.ch, source.chapter);
assert.deepEqual(bd1.stages, source.stageIds);
assert.deepEqual(bd1.all, source.stageIds);
assert.deepEqual(bd1.mobs, source.monsterIds);
assert.deepEqual(bd1.itemIds, source.itemIds.filter((id) => id !== 19295));
assert.deepEqual(bd1.regions.map((r) => r.id), source.regionIds);
assert.equal(bd1.max, 6);
assert.deepEqual(bd1.tiers, [10, 10, 10, 10, 10, 10]);
assert.deepEqual(bd1.gate, [17000, 17700, 18400, 19100, 19900, 20700]);
assert.match(bd1.text.lock.zh, /第五章六周目最後一關通關，且戰力 17,000 以上（建議戰力 30,000\+）/);
assert.equal(bd1.text.rec.zh, '（建議戰力 30,000+）');
assert.equal(lap.label, '無際篇章 · 其一');
assert.deepEqual(lap.unlock, { stage: 'c5_rift', lap: 6, gs: 17000 });
assert.deepEqual(lap.bosses, source.regionIds.map((id) => bd1.regions.find((r) => r.id === id).boss));
assert.equal(libZh.bd1.regions.length, 5);
assert.deepEqual(gsetB1, source.gearSetIds);
const libEn = libZh.bd1.en;

// =========================================================================
// 2. 關卡（xe、yW、RO_C2T、bd1Client）
// =========================================================================
const stageDefs = xe.filter((s) => s.chapter === source.chapter);
assert.deepEqual(stageDefs.map((s) => s.id), source.stageIds);
const regionOf = new Map(bd1.regions.flatMap((r) => r.stages.map((id) => [id, r])));
const hostIds = (id) => hosts.stages[id]?.ids || [];
const summonsOf = (stageId) => {
  const ids = new Set();
  for (const [bossId, b] of Object.entries(bossCfg.bosses)) {
    if (b.stage !== stageId) continue;
    for (const key of ['summon', 'fakeId']) if (typeof b[key] === 'string') ids.add(b[key]);
  }
  const mech = bossCfg.stages[stageId]?.mech;
  if (mech?.k === 'nightmare' && bossCfg.X.wakeElite) ids.add(bossCfg.X.wakeEliteId);
  return [...ids];
};

const stages = stageDefs.map((def) => {
  const rule = yW[def.id];
  const laps = later[def.id];
  const region = regionOf.get(def.id);
  assert.ok(rule && region, 'Missing yW / region for ' + def.id);
  assert.equal(rule.chapter, source.chapter);
  assert.equal(laps.length, 6);
  assert.ok(laps.every((l) => l.tier === 10 && l.mult === 2), 'RO_C2T tier mismatch: ' + def.id);
  assert.deepEqual(laps.map((l) => l.gate), bd1.gates[def.id]);
  assert.deepEqual(laps.map((l) => l.cnt), bd1.cnt[def.id]);
  assert.deepEqual(bd1.gates[def.id], lap.gates[def.id]);
  assert.equal(manifest.maps[rule.map], 'maps/' + rule.map + '/map.json', 'Manifest map missing: ' + rule.map);
  const last = rule.bosses.at(-1);
  assert.equal(last.id, bd1.last[def.id], 'Final boss mismatch: ' + def.id);
  const waveIds = [...new Set(rule.waves.flatMap((w) => w.pool))];
  const hostMonsterIds = hostIds(def.id).filter((id) => !waveIds.includes(id));
  const bossIds = rule.bosses.map((b) => b.id);
  const summonMonsterIds = summonsOf(def.id).filter((id) => !waveIds.includes(id) && !hostMonsterIds.includes(id) && !bossIds.includes(id));
  const normalMonsterIds = [...waveIds, ...hostMonsterIds, ...summonMonsterIds];
  const bossMonsterIds = [...bossIds, ...(rule.intruder ? [rule.intruder.id] : [])];
  const schedule = [
    ...rule.bosses.map((b) => ({ id: b.id, seconds: b.t })),
    ...(rule.intruder ? [{ id: rule.intruder.id, seconds: rule.intruder.at, intruder: true }] : []),
  ].sort((a, b) => a.seconds - b.seconds);
  const name = bd1.names[def.id].zh;
  assert.equal(name, libZh.bd1.regions.flatMap((r) => r.stages).find((s) => s.id === def.id).name);
  return {
    id: def.id,
    name,
    tier: def.tier,
    gsMin: def.gsMin,
    levels: def.levels,
    chapter: source.chapter,
    image: imageRef(rule.map, 'maps/' + rule.map + '/minimap.png'),
    lapTiers: laps.map((l) => l.tier),
    lapGS: laps.map((l) => l.gate),
    lapHp: laps.map((l) => l.hp),
    lapDamage: laps.map((l) => l.dmg),
    lapCount: bd1.max,
    open: true,
    season: false,
    story: false,
    planned: false,
    region: region.id,
    kind: region.kinds[def.id],
    map: rule.map,
    waves: rule.waves.map((w) => ({ from: w.from, to: w.to, pool: w.pool, perSecond: w.perSecond, maxAlive: w.maxAlive })),
    boss: last.id,
    bossAt: last.t,
    ...(rule.intruder && { intruder: { id: rule.intruder.id, at: rule.intruder.at } }),
    normalMonsterIds,
    bossMonsterIds,
    ...(hostMonsterIds.length && { hostMonsterIds }),
    ...(summonMonsterIds.length && { summonMonsterIds }),
    ...(rule.intruder && { intruderBossId: rule.intruder.id }),
    runLengthSeconds: rule.runLength,
    unlockAfterStageId: lap.unlock.stage,
    candidatePoolCount: normalMonsterIds.length,
    candidateBossCount: bossMonsterIds.length,
    provenance: { stage: 'official', monsterPool: 'official' },
    bossSchedule: schedule,
  };
});

// =========================================================================
// 3. 怪物（be）
// =========================================================================
const membership = new Map();
for (const stage of stages) {
  for (const [ids, boss] of [[stage.normalMonsterIds, false], [stage.bossMonsterIds, true]]) {
    for (const id of ids) {
      if (!membership.has(id)) membership.set(id, []);
      if (!membership.get(id).some((r) => r.stageId === stage.id))
        membership.get(id).push({ stageId: stage.id, boss, verified: true, verificationState: 'official' });
    }
  }
}
sameSet(membership.keys(), source.monsterIds, 'BD1 monster membership mismatch');

const catalog = getJson('public/data/catalog.json');
const bd1StageIds = new Set(source.stageIds);
const bd1MobIds = new Set(source.monsterIds);
for (const stage of catalog.stages) {
  if (bd1StageIds.has(stage.id)) continue;
  for (const id of [...stage.normalMonsterIds, ...stage.bossMonsterIds])
    assert.ok(!bd1MobIds.has(id), 'BD1 monster overlaps existing stage: ' + id + ' @ ' + stage.id);
}
for (const m of catalog.monsters)
  if (bd1MobIds.has(m.id)) assert.ok(m.stages.every((s) => bd1StageIds.has(s.id)), 'Would overwrite non-BD1 monster ' + m.id);

const monsterDefs = new Map(soul.calls(['be'], ts.isObjectLiteralExpression).map((r) => [r.args[0].id, r.args[0]]));
// 中文名稱：官方字典 → 無際圖鑑怪物表 → 圖鑑卡片取得說明（中英對照）。
const libMobName = new Map(libZh.bd1.regions.flatMap((r) => r.mobs.map((m) => [m.key, m.name])));
const srcName = new Map();
const roleZh = '(?:小王|宿主|隱藏王|區域王|副王|野外王)';
const roleEn = '(?:mini-boss|host|hidden boss|region boss|deputy boss|field boss)';
const enCards = new Map(libEn.regions.flatMap((r) => r.cards.map((c) => [c.id, c])));
for (const card of libZh.bd1.regions.flatMap((r) => r.cards)) {
  const en = enCards.get(card.id);
  if (!card.src || !en?.src) continue;
  const z = card.src.match(new RegExp(roleZh + ' ([^（ ]+)'));
  const e = en.src.match(new RegExp(roleEn + ' (.+?)(?: \\(|$)'));
  if (z && e) srcName.set(e[1], z[1]);
}
// 假巨鱷只出現在王關提示文字（中英同句）。
const fakeBite = bossCfg.text.fakeBite;
assert.ok(fakeBite.zh.includes('假巨鱷') && fakeBite.en.includes('Fake Buwaya'));
srcName.set('Fake Buwaya', '假巨鱷');
const monsterName = (m) => zhOf(m.name) || libMobName.get(m.id) || srcName.get(m.name) || null;
const monsters = [...membership].map(([id, refs]) => {
  const m = monsterDefs.get(id);
  assert.ok(m && [m.level, m.hp, m.damage, m.exp].every(Number.isFinite), 'Missing monster def: ' + id);
  const name = monsterName(m);
  return {
    id,
    name: name || m.name,
    originalName: m.name,
    boss: !!m.boss,
    stages: refs.map((r) => ({ id: r.stageId, boss: r.boss, verified: true })),
    sprite: null,
    stats: { level: m.level, hp: m.hp, damage: m.damage, exp: m.exp },
    bossRank: m.boss === 'mvp' ? 'mvp' : m.boss === 'mini' ? 'mini' : 'normal',
    fieldProvenance: { name: name ? 'official' : 'candidate', stage: 'official', stats: 'official' },
  };
});
const untranslated = monsters.filter((m) => m.fieldProvenance.name !== 'official').map((m) => m.id);
assert.ok(untranslated.length <= 3,'Too many BD1 monsters without official zh names: ' + untranslated.join(','));

// =========================================================================
// 4. 卡片（Me + RO_CARDFLOOR）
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
const parseEffects = (row) => row.effectCalls
  .filter((e) => e?.fn !== 'RO_CMB' && e?.fn !== 'RO_BSP')
  .map((e) => {
    assert.ok(e && modifierStats[e.fn] && Number.isFinite(e.value), 'Unknown modifier: ' + JSON.stringify(e));
    return { stat: modifierStats[e.fn], value: e.value };
  });
function formatEffect({ stat, value }) {
  const isPoint = pointStats.has(stat);
  const unit = flatStats.has(stat) || isPoint ? '' : stat.startsWith('regen') ? ' HP/s' : '%';
  const n = Number(((unit === '%' || isPoint ? 100 : 1) * value).toFixed(2));
  return (labels[stat]?.label || stat) + ' ' + (n >= 0 ? '+' : '') + n + unit;
}

const registrations = soul.calls(['Me', 'Z', 're', 'wr']);
const cardRows = registrations.filter((r) => r.op === 'Me' && source.cardIds.includes(r.args[0])).sort((a, b) => a.args[0] - b.args[0]);
assert.deepEqual(cardRows.map((r) => r.args[0]), source.cardIds);
const C4C = floor('C4C'), CL = floor('CL'), C4K = floor('C4K'), MX = floor('MX'), MV2 = floor('MV2');
const CLASSES = ['bd1_normal', 'bd1_mini', 'bd1_mvp', 'bd1_hidden'];
for (const cls of CLASSES) assert.ok(Array.isArray(C4K[cls]) && C4K[cls].length >= 12, 'Missing C4K.' + cls);
const libCards = new Map(libZh.bd1.regions.flatMap((r) => r.cards.map((c) => [c.id, { ...c, region: r.id }])));
const wbInfo = wbCfg.INFO.giant_lost_dragon;
assert.ok(wbInfo && wbInfo.base === 'wb_lost_dragon' && wbInfo.look.head === 19295);
assert.equal(wbCfg.BGM.wb_lost_dragon, 'wb_lost_dragon');
const pity = new Set();
const cards = cardRows.map((row) => {
  const [id, monsterId, equipSlot] = row.args;
  const asset = manifest.cards[String(id)];
  assert.ok(asset?.name && asset.image, 'Missing manifest card ' + id);
  const m = monsterDefs.get(monsterId);
  assert.ok(m, 'Missing monster def for card ' + id);
  const effects = parseEffects(row);
  const lib = libCards.get(id);
  const cls = C4C[id];
  const worldBoss = monsterId === wbInfo.base;
  assert.equal(row.effectCalls.some((e) => e?.fn === 'RO_CMB' && e.value === id), !worldBoss, 'RO_CMB mismatch for ' + id);
  if (worldBoss) assert.equal(cls, undefined);
  else assert.ok(CLASSES.includes(cls), 'Unexpected C4C for ' + id + ': ' + cls);
  const bossRank = m.boss === 'mvp' ? 'mvp' : m.boss === 'mini' ? 'mini' : 'normal';
  const rank = cls === 'bd1_normal' ? 'normal' : cls === 'bd1_mini' ? 'mini' : 'mvp';
  assert.equal(CL[id] || 'normal', worldBoss ? 'mvp' : rank, 'CL mismatch ' + id);
  const derived = (zhOf(m.name) || monsterName(m)) && (zhOf(m.name) || monsterName(m)) + '卡片';
  const name = lib?.name || derived;
  assert.match(name || '', /[㐀-鿿]/, 'Missing zh card name for ' + id);
  let sources;
  if (worldBoss) {
    sources = [{
      sourceType: 'event', label: '世界王', monsterId: null, stageRefs: [], verificationState: 'official',
      evidence: evidenceRef('Me:' + id),
      detail: '世界王「' + wbInfo.zh + '」掉落（無際篇章 · 其一同版加入）。',
    }];
  } else {
    const refs = membership.get(monsterId);
    assert.ok(refs?.length, 'Card monster not in BD1 stages: ' + id);
    const detail = lib?.src || ('無際篇章怪物掉落（遊戲 Me／kW 掉落登錄）');
    if (cls === 'bd1_hidden') {
      const n = Number(detail?.match(/打倒這一關的隱藏王 (\d+) 次都沒拿到牠的卡，必定送 1 張/)?.[1]);
      pity.add(n);
    }
    sources = [{
      sourceType: 'monsterDrop', monsterId, stageRefs: refs, verificationState: 'official',
      evidence: evidenceRef('Me:' + id), ...(detail && { detail }),
    }];
  }
  return {
    id,
    name,
    originalName: asset.name,
    monsterId,
    equipSlot,
    bonuses: effects.map(formatEffect),
    effects,
    bossRank: worldBoss ? 'mvp' : bossRank,
    gsFloorRank: worldBoss ? 'mvp' : rank,
    tags: [],
    sources,
    image: imageRef(id, asset.image),
    fieldProvenance: { registration: 'official', name: lib ? 'official' : 'candidate', effects: 'official' },
  };
});
assert.deepEqual([...pity], [60], 'Hidden card pity must be 60 kills');
const classIds = Object.fromEntries(CLASSES.map((cls) => [cls, source.cardIds.filter((id) => C4C[id] === cls)]));
assert.deepEqual(CLASSES.map((cls) => classIds[cls].length), [35, 21, 13, 5]);

// =========================================================================
// 5. 裝備與道具（re + s6 + UA + RO_GSET）
// =========================================================================
const itemReg = new Map(registrations.filter((r) => r.op !== 'Me').map((r) => [r.args[0], r]));
const libGearZh = new Map(libZh.bd1.regions.flatMap((r) => r.gear).map((g) => [g.id, g.name]));
const libGearEn = new Map(libEn.regions.flatMap((r) => r.gear).map((g) => [g.id, g.name]));
const bd1Sets = gsetSets.filter((s) => source.gearSetIds.includes(s.id));
assert.deepEqual(bd1Sets.map((s) => s.id), source.gearSetIds);
const setPiece = new Map(bd1Sets.flatMap((s) => s.pieces.flat().map((id) => [id, s])));
const enhancedRule = '/^bd1:bd1_[a-z0-9_-]{1,13}:d6$/';
assert.ok(mainText.includes('RO_DG6(a)&&' + enhancedRule + '.test(a.srvsrc)'), 'Missing RO_DGBD rule');
assert.ok(mainText.includes(enhancedRule + '.test(e.srvsrc));   // 無際篇章「T10・無際篇章」（2026-12-20，bd1loot）同第五章：有效 tier 11'), 'Missing bd1loot T11 rule');
assert.deepEqual([dgc.bd1.sfx, dgc.bd1.name, dgc.m[5], dgc.x[5]], ['・T10・無際', 'T10・無際', 1.08, 1.3]);
const T10_TEXT = '無際篇章六個周目皆掉落 T10；撿取後經伺服器認領有小機率升級為「・T10・無際」（有效 Tier 11、整件 ×1.08、額外詞綴 ×1.3，每日件數上限與機率由伺服器設定）。';

const newItemSources = new Map();
const addSource = (itemId, entry) => {
  if (!newItemSources.has(itemId)) newItemSources.set(itemId, []);
  newItemSources.get(itemId).push(entry);
};
for (const [mobId, refs] of membership) {
  for (const { id: itemId, rate } of ua[mobId] || []) {
    assert.ok(Number.isFinite(rate) && rate > 0, 'Invalid UA rate ' + mobId + ':' + itemId);
    addSource(itemId, {
      sourceType: 'monsterDrop', monsterId: mobId, stageRefs: refs, rawRate: rate, verificationState: 'official',
      evidence: evidenceRef('UA:' + mobId + ':' + itemId), detail: T10_TEXT,
    });
  }
}
// 套裝部件：區域王 25%、副王（馬來亞為四隻野外王）15%、每隻小王 3%，每場最多 1 件。
const regionKey = { malaya: 'b1_malaya', lava: 'b1_lava', marsh: 'b1_marsh', relic: 'b1_relic', phantom: 'b1_phantom' };
for (const set of bd1Sets) {
  const region = bd1.regions.find((r) => r.id === regionKey[set.region]);
  const libSet = libZh.sets.find((s) => s.id === set.id);
  assert.ok(region && libSet?.bd1 && libSet.get[0].includes('25%'));
  const bossStage = region.boss;
  const deputies = region.stages.filter((id) => id !== bossStage).map((id) => yW[id].bosses.at(-1).id);
  const minis = [...new Set(region.stages.flatMap((id) => bossCfg.stages[id].minis))];
  const drops = [
    [yW[bossStage].bosses.at(-1).id, 25],
    ...deputies.map((id) => [id, 15]),
    ...minis.map((id) => [id, 3]),
  ];
  for (const id of set.pieces.flat()) for (const [mobId, rate] of drops) {
    addSource(id, {
      sourceType: 'monsterDrop', monsterId: mobId, stageRefs: membership.get(mobId), rawRate: rate,
      verificationState: 'official', evidence: evidenceRef('RO_GSET:' + set.id + ':' + mobId, source.main),
      detail: '「' + set.name + '」部件：' + libSet.get[0].replace(/^關卡：/, '') + '。',
    });
  }
}

const existingItems = new Map(catalog.items.map((i) => [i.id, i]));
for (const itemId of newItemSources.keys())
  assert.ok(existingItems.has(itemId) || source.itemIds.includes(itemId), 'Unknown item in BD1 drops: ' + itemId);
const isBd1Source = (s) => s.stageRefs?.some((r) => bd1StageIds.has(r.stageId)) || s.evidence?.hash === source.soul.sha256 || s.evidence?.hash === source.main.sha256;

const eqRules = getJson('src/data/hans-equipment-rules.json');
const newItems = source.itemIds.map((itemId) => {
  const reg = itemReg.get(itemId);
  assert.ok(reg && reg.op === 're', 'Missing re registration for ' + itemId);
  const [, slot, , baseStats, meta] = reg.args;
  const fixed = fixedAffix[itemId];
  assert.ok(Array.isArray(fixed) && fixed.length, 'Missing s6 fixed affix for ' + itemId);
  for (const key of fixed) assert.ok(key in eqRules.fixedValues, 'Unknown fixed affix ' + key);
  eqRules.records[itemId] = { slot, fixed, ...(meta?.wtype && { weaponType: meta.wtype }) };
  if (slot === 'weapon') assert.ok(meta.jobs?.length, 'Weapon without jobs ' + itemId);
  const asset = manifest.items[String(itemId)];
  let name, originalName, sources;
  if (itemId === 19295) {
    assert.equal(meta.wbh, 'giant_lost_dragon');
    name = wbInfo.look.name;
    originalName = wbInfo.look.nameEn;
    sources = [{
      sourceType: 'event', label: '世界王', monsterId: null, stageRefs: [], verificationState: 'official',
      evidence: evidenceRef('re:19295'), detail: '世界王「' + wbInfo.zh + '」頭飾（外觀：' + wbInfo.look.name + '）。',
    }];
  } else {
    name = libGearZh.get(itemId);
    originalName = libGearEn.get(itemId);
    assert.ok(name && originalName, 'Missing catalog name for ' + itemId);
    if (asset) assert.equal(asset.name, originalName, 'Manifest name mismatch ' + itemId);
    sources = newItemSources.get(itemId);
    assert.ok(sources?.length, 'New item without BD1 source: ' + itemId);
  }
  return {
    id: itemId,
    name,
    originalName,
    slot,
    jobs: Array.isArray(meta?.jobs) ? meta.jobs : [],
    gender: meta?.gender ?? null,
    bonuses: [],
    sources,
    // 清單未收錄的新裝沿用原站 items/<id>.png 慣例路徑；原站缺檔時前端會退回佔位圖。
    image: imageRef(itemId, asset?.art || 'items/' + itemId + '.png'),
    icon: imageRef(itemId, asset?.icon || 'items/' + itemId + '.png'),
    fieldProvenance: { registration: 'official', name: 'official' },
    baseStats,
    chapterThree: false,
  };
});
const newItemIds = new Set(source.itemIds);
const updatedItems = catalog.items
  .filter((i) => !newItemIds.has(i.id))
  .map((i) => {
    const kept = i.sources.filter((s) => !isBd1Source(s));
    const added = newItemSources.get(i.id) || [];
    return kept.length === i.sources.length && !added.length ? i : { ...i, sources: [...kept, ...added] };
  })
  .concat(newItems)
  .sort((a, b) => a.id - b.id);
const gearByWeaponType = new Set(newItems.filter((i) => i.slot === 'weapon').map((i) => i.id));
assert.equal(gearByWeaponType.size, 24);

// 固定屬性武器（eleRuntime.ITEM）
const fixedElement = eleCfg.ITEM;
assert.equal(Object.keys(fixedElement).length, 23);
for (const [id, ele] of Object.entries(fixedElement)) {
  assert.ok(gearByWeaponType.has(Number(id)), 'Fixed element item is not a BD1 weapon: ' + id);
  assert.ok(eleCfg.E.includes(ele));
}

// 屬性剋制表（eleRuntime：F[(攻擊 * 10 + 防禦) * 4 + (Lv - 1)]）
assert.equal(eleCfg.E.length, 10);
assert.equal(eleCfg.NZ.length, 10);
assert.equal(eleCfg.F.length, 400);
assert.ok(eleCfg.F.every(Number.isFinite), 'Element chart has non-numeric entries');
const eleRate = (atk, def, lv) => eleCfg.F[(eleCfg.NZ.indexOf(atk) * 10 + eleCfg.NZ.indexOf(def)) * 4 + lv - 1];
assert.equal(eleRate('火', '地', 1), 1.5);
assert.equal(eleRate('聖', '暗', 4), 2);
assert.equal(eleRate('無', '念', 3), 0);

// =========================================================================
// 6. 卡片數值資料、合成、特殊能力與敘述
// =========================================================================
const model = getJson('src/data/hans-card-model.json');
const live = getJson('src/data/hans-chapter4-live.json');
const fusion = getJson('src/data/hans-card-fusion.json');
const abilities = getJson('src/data/hans-card-abilities.json');
const mvpDescs = getJson('src/data/hans-mvp-descriptions.json');
for (const id of source.cardIds) {
  if (C4C[id] === undefined) {
    assert.ok(!MX[id] && !MV2[id], 'World boss card unexpectedly has MX/MV2 ' + id);
    continue;
  }
  assert.ok(MX[id]?.length === 22 && MV2[id]?.length === 22, 'MX/MV2 missing ' + id);
  assert.ok(MX[id][6] >= MX[id][5] && MV2[id][6] >= MV2[id][5], 'MX raid column below base ' + id);
  model.MX[id] = MX[id];
  model.MV2[id] = MV2[id];
}
for (const cls of CLASSES) live.cards.multipliers[cls] = C4K[cls];
for (const [key, value] of Object.entries(live.cards.classes)) if (CLASSES.includes(value)) delete live.cards.classes[key];
for (const cls of CLASSES) for (const id of classIds[cls]) live.cards.classes[id] = cls;
model.bd1 = {
  version: source.version,
  directory: source.directory,
  source: 'RO_CARDFLOOR.C4K / C4C',
  multipliers: Object.fromEntries(CLASSES.map((cls) => [cls, C4K[cls]])),
  classes: classIds,
  worldBossCards: source.cardIds.filter((id) => C4C[id] === undefined),
};

for (const tier of ['mini', 'mvp', 'hidden']) fusion.tiers[tier] = fusion.tiers[tier].filter((id) => !source.cardIds.includes(id));
fusion.tiers.mini.push(...classIds.bd1_mini);
fusion.tiers.mvp.push(...classIds.bd1_mvp, ...model.bd1.worldBossCards);
fusion.tiers.hidden.push(...classIds.bd1_hidden);
for (const tier of ['mini', 'mvp', 'hidden']) fusion.tiers[tier].sort(byNum);
fusion.bd1 = {
  version: source.version,
  date: source.date,
  source: 'RO_CARDFLOOR.C4C / CL（' + source.main.file + '）',
  tiers: { normal: classIds.bd1_normal, mini: classIds.bd1_mini, mvp: classIds.bd1_mvp, hidden: classIds.bd1_hidden },
  worldBoss: model.bd1.worldBossCards,
  note: '分級依用戶端 C4C（bd1_normal／bd1_mini／bd1_mvp／bd1_hidden）與 CL 標記；隱藏王卡在 CL 標為 mvp，合成表比照第五章隱藏王卡列入 hidden。世界王卡 300251 沒有 C4C 分級，依 CL 列入 mvp。合成手續費倍率與可合成上限由伺服器設定，用戶端未包含無際卡的專屬值。',
};

const mechanicCards = { mc: mcCfg.ids, mp: bcCfg.ids, bsp: bspCfg.ids };
assert.deepEqual([mcCfg.ids.length, bcCfg.ids.length, bspCfg.ids.length], [11, 13, 10]);
sameSet(bcCfg.all24, [...mcCfg.ids, ...bcCfg.ids], 'RO_BD1MP all24');
sameSet(mcCfg.sp, bspCfg.ids, 'RO_BD1MC sp');
const specialIds = source.cardIds.filter((id) => cmbMeta[id]?.zh);
assert.equal(specialIds.length, 39);
sameSet([...mcCfg.ids, ...bcCfg.ids, ...bspCfg.ids], specialIds.filter((id) => ![4305, 4582, 4590, 4591, 4592].includes(id)), 'Mechanic ids');
const bspIds = cardRows.filter((r) => r.effectCalls.some((e) => e?.fn === 'RO_BSP')).map((r) => r.args[0]);
sameSet(bspIds, bspCfg.ids, 'RO_BSP card calls');
const kindOf = (id) => (mcCfg.ids.includes(id) ? 'mc' : bcCfg.ids.includes(id) ? 'mp' : bspCfg.ids.includes(id) ? 'bsp' : 'cmb');
for (const id of specialIds) {
  const meta = cmbMeta[id];
  const levels = cmLevels[id];
  assert.ok(meta.zh.length === 22 && levels?.length === 22, 'RO_CMB / cmRuntime invalid for ' + id);
  const kind = kindOf(id);
  if (kind === 'mc') assert.deepEqual(levels, mcCfg.P[id]);
  if (kind === 'mp') assert.deepEqual(levels, bcCfg.P[id]);
  const entry = { discovery: meta.d };
  if (meta.ls !== undefined) entry.lifesteal = meta.ls;
  if (meta.low !== undefined) entry.lowHpDamage = meta.low;
  if (meta.bc !== undefined) entry.burnCrit = meta.bc;
  entry.levels = levels;
  const part = kind === 'mc' ? mcCfg.part[id] : kind === 'mp' ? bcCfg.part[id] : kind === 'bsp' ? bspCfg.part[id] : null;
  entry.mechanic = {
    kind,
    ...(kind === 'mc' && { key: mcCfg.k[id], ...(part && { name: part, nameEn: mcCfg.pe[part] }), ...(Object.values(mcCfg.mob).includes(id) && { monsterId: Object.keys(mcCfg.mob).find((k) => mcCfg.mob[k] === id) }) }),
    ...(kind === 'mp' && { key: bcCfg.k[id], name: part, nameEn: bcCfg.pe[id], cycle: bcCfg.cyc[id], pvp: bcCfg.pvp[id], ...(bcCfg.set[id] && { pairCard: bcCfg.set[id] }) }),
    ...(kind === 'bsp' && { name: part, nameEn: bspCfg.pe[part], trigger: bspCfg.trig[id], ...(bspCfg.keyfx[id] && { keyEffect: bspCfg.keyfx[id] }) }),
  };
  abilities[id] = entry;
  mvpDescs.descriptions[id] = meta.zh;
}
mvpDescs.reviewedAt = source.date;
mvpDescs.version = source.version;
mvpDescs.soulSha256 = source.soul.sha256;

// =========================================================================
// 7. 卡片套裝 S9～S17
// =========================================================================
const cardSets = getJson('src/data/hans-card-sets.json');
assert.deepEqual(cardSets.sets.slice(0, 8).map((s) => s.id), ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']);
for (const old of cardSets.sets.slice(0, 8)) {
  assert.equal(old.text, heroText.d[old.id][0] + '。' + heroText.sf[0], 'Existing card set text drift: ' + old.id);
  sameSet(old.members, cmSets.G[old.id].members, 'Existing card set members drift: ' + old.id);
}
const newSets = source.cardSetIds.map((id) => {
  const group = cmSets.G[id];
  const name = cmbNames[id].zh;
  const text = heroText.d[id][0];
  assert.ok(group && name && text.startsWith('套裝【' + name + '】'), 'Card set mismatch ' + id);
  sameSet(group.members, source.cardIds.filter((c) => cmbMeta[c]?.s?.includes(id)), 'Card set members ' + id);
  for (const m of group.members) assert.ok(source.cardIds.includes(m), 'Card set member outside BD1: ' + m);
  const scdxSet = scdx.cards.find((s) => s.k === id);
  return {
    id,
    name,
    members: group.members,
    tiers: group.tiers,
    ...(group.pairsAny && { pairsAny: group.pairsAny }),
    ...(group.byRegion && { byRegion: group.byRegion }),
    ...(scdxSet?.region && { region: scdxSet.region }),
    boundless: true,
    params: cmSets.F[id],
    text: text + '。' + heroText.sf[0],
  };
});
cardSets.sets = [...cardSets.sets.filter((s) => !source.cardSetIds.includes(s.id)), ...newSets];
assert.equal(cardSets.sets.length, 17);

// =========================================================================
// 8. 裝備套裝（RO_GSET）
// =========================================================================
const itemById = new Map(updatedItems.map((i) => [i.id, i]));
const gearSets = getJson('src/data/hans-gear-sets.json');
const statLabel = (key, value) => {
  const [, kind, label] = gsetStats[key] || [];
  assert.ok(label, 'Unknown gear set stat ' + key);
  return kind === 'flat' ? label + ' +' + value : label + ' +' + Number((value * 100).toFixed(2)) + '%';
};
const newGearSets = bd1Sets.map((raw) => {
  assert.equal(raw.tier, 10);
  assert.equal(raw.needT11, true);
  const libSet = libZh.sets.find((s) => s.id === raw.id);
  const scdxSet = scdx.gear.find((s) => s.id === raw.id);
  const bonuses = Object.entries(raw.bonus).map(([n, stats]) => ({
    pieces: Number(n),
    effects: Object.entries(stats).map(([k, v]) => statLabel(k, v)),
  }));
  for (const b of bonuses) assert.equal(b.effects.join('、'), libSet.bonus.find(([n]) => n === b.pieces)[1], 'Gear set text drift ' + raw.id);
  return {
    id: raw.id,
    name: raw.name,
    tier: raw.tier,
    needT11: true,
    boundless: true,
    region: regionKey[raw.region],
    source: raw.src,
    get: libSet.get,
    pieces: raw.pieces.map((group) => group.map((id) => {
      const it = itemById.get(id);
      assert.ok(it, 'Gear set piece missing ' + id);
      return { id, name: it.name, slot: it.slot };
    })),
    bonuses,
    ...(Object.keys(raw.fx || {}).length && { fx: raw.fx }),
    lines: scdxSet.lines.zh,
  };
});
gearSets.sets = [...gearSets.sets.filter((s) => !source.gearSetIds.includes(s.id)), ...newGearSets];
gearSets.policy = gearSets.policy.replace(/；無際篇章.*$/, '').replace(/。$/, '') +
  '；無際篇章 · 其一的五套區域套裝（南海秘境、熔岩獸皮、雷吉亞狩獵、改良型天使、時間超越）每件都要是伺服器升級的「・T10・無際」（有效 Tier 11）才算，一般 T10 不算。';

// =========================================================================
// 9. 裝備強化規則（RO_DGC.bd1 / bd1loot）
// =========================================================================
const difficulty = getJson('src/data/hans-equipment-difficulty.json');
difficulty.boundless = {
  name: dgc.bd1.name,
  suffix: dgc.bd1.sfx,
  multiplier: dgc.m[5],
  extraMultiplier: dgc.x[5],
  effectiveTier: 11,
  srvsrc: enhancedRule,
  stages: source.stageIds,
  tiers: bd1.tiers,
  note: dgc.bd1.note.zh,
  text: T10_TEXT,
  source: { file: source.main.file, sha256: source.main.sha256, symbol: 'RO_DGC.bd1 / RO_DGBD' },
};
eqRules.boundless = { version: source.version, date: source.date, itemIds: source.itemIds, source: { file: source.soul.file, sha256: source.soul.sha256, symbol: 's6' } };

// =========================================================================
// 10. 無際篇章資料（src/data/hans-bd1.json）
// =========================================================================
const eleName = (ele) => bd1.ele[ele]?.[0] || ele;
const stoneRegion = new Map(bd1.regions.flatMap((r) => r.drops.map((id) => [id, r.id])));
sameSet(stoneRegion.keys(), source.materialIds.stones, 'Stone drops');
sameSet(Object.keys(bd1.ledger), source.materialIds.stones, 'Stone ledger');
sameSet(Object.keys(forgeCfg.stones), source.materialIds.stones, 'Forge stones');
sameSet(Object.values(bd1.keys).map((k) => k.icon), source.materialIds.keys, 'Key icons');
const libItems = new Map(libZh.bd1.regions.flatMap((r) => r.items || []).map((i) => [i.id, i]));
const hiddenBosses = stages.filter((s) => s.intruder).map((s) => {
  const id = s.intruder.id;
  const card = cards.find((c) => c.monsterId === id);
  assert.ok(card && classIds.bd1_hidden.includes(card.id), 'Hidden boss card missing ' + id);
  const libMob = libZh.bd1.regions.flatMap((r) => r.mobs).find((m) => m.key === id);
  return {
    id,
    name: monsters.find((m) => m.id === id).name,
    stageId: s.id,
    region: s.region,
    at: s.intruder.at,
    chance: 0.1,
    cardId: card.id,
    pity: 60,
    ...(bd1.intrNote[s.id] && { intrNote: bd1.intrNote[s.id].zh }),
    ...(libMob?.desc && { desc: libMob.desc }),
  };
});
assert.equal(hiddenBosses.length, 5);
for (const h of hiddenBosses) if (h.intrNote) assert.match(h.intrNote, /8 分鐘時有 10% 機率/);
const regions = bd1.regions.map((r) => {
  const keyId = r.key;
  return {
    id: r.id,
    name: r.zh,
    nameEn: r.en,
    order: r.order,
    elements: r.els,
    elementNames: r.els.map(eleName),
    stages: r.stages,
    bossStage: r.boss,
    regionBoss: yW[r.boss].bosses.at(-1).id,
    map: r.map,
    key: keyId,
    keyName: bd1.keys[keyId].zh,
    helps: r.helps,
    drops: r.drops.map((id) => ({ id, name: bd1.ledgerName[id][0], element: bd1.ledger[id] })),
    armor: r.armor,
    defense: bd1.ea.rg[r.id].def,
    suggestedCards: bd1.ea.rg[r.id].cards,
    ...(bd1.keyMech[r.id] && { keyMech: bd1.keyMech[r.id] }),
    gearSet: bd1Sets.find((s) => regionKey[s.region] === r.id).id,
    cardSets: newSets.filter((s) => s.region === r.id).map((s) => s.id),
  };
});
const keys = Object.entries(bd1.keys).map(([id, k]) => ({
  id,
  itemId: k.icon,
  name: k.zh,
  nameEn: k.en,
  region: bd1.regions.find((r) => r.key === id).id,
  ...(libItems.get(k.icon)?.desc && { desc: libItems.get(k.icon).desc }),
  cardEffects: Object.entries(bspCfg.keyfx).filter(([, fx]) => fx.key === id).map(([card, fx]) => ({ cardId: Number(card), ...fx })),
}));
assert.equal(keys.length, 5);
const eleIndex = Object.fromEntries(eleCfg.E.map((e, i) => [e, i]));
const chartRate = (a, d, lv) => eleCfg.F[(a * eleCfg.E.length + d) * 4 + lv - 1];
const hiddenIdSet = new Set(hiddenBosses.map((h) => h.id));
const stageElements = Object.fromEntries(stages.map((stage) => {
  // 隱藏王只有 10% 機率出現，與遊戲的逐關建議一樣不列入，另外輸出 hidden。
  const allIds = [...new Set([...stage.normalMonsterIds, ...stage.bossMonsterIds])].filter((id) => !hiddenIdSet.has(id));
  const bossSet = new Set(stage.bossMonsterIds);
  const levelsByEle = new Map();
  let missingNonHidden = false;
  let hasExplicit = false;
  const mobs = allIds.map((id) => {
    const def = monsterDefs.get(id);
    const hasEle = Array.isArray(def?.ele);
    if (hasEle) {
      hasExplicit = true;
      const [el, lv = 1] = def.ele;
      assert.ok(eleIndex[el] !== undefined && lv >= 1 && lv <= 4, 'Invalid mob element ' + id + ': ' + JSON.stringify(def.ele));
      if (!levelsByEle.has(el)) levelsByEle.set(el, new Set());
      levelsByEle.get(el).add(lv);
      return { id, d: eleIndex[el], lv, isBoss: bossSet.has(id) };
    }
    missingNonHidden = true;
    return { id, d: eleIndex.neutral, lv: 1, isBoss: bossSet.has(id) };
  });
  const monsterElements = [];
  if (!hasExplicit) {
    monsterElements.push('無 Lv1（未標示，依遊戲預設）');
  } else {
    for (const [el, lvSet] of levelsByEle) {
      const sorted = [...lvSet].sort(byNum);
      const min = sorted[0], max = sorted.at(-1);
      const range = min === max ? String(min) : (max - min + 1 === sorted.length ? min + '～' + max : sorted.join('/'));
      monsterElements.push(eleCfg.NZ[eleIndex[el]] + ' Lv' + range);
    }
    if (missingNonHidden) monsterElements.push('無 Lv1（未標示，依遊戲預設）');
  }
  const avoidZero = [], weak = [], recommended = [], usable = [], safe = [];
  for (let a = 0; a < eleCfg.E.length; a++) {
    let minR = Infinity, maxR = -Infinity, bossZero = false;
    const against = new Set();
    for (const mob of mobs) {
      const r = chartRate(a, mob.d, mob.lv);
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (r === 0) { against.add(eleCfg.NZ[mob.d]); if (mob.isBoss) bossZero = true; }
    }
    if (minR === 0) avoidZero.push({ id: eleCfg.E[a], name: eleCfg.NZ[a], scope: bossZero ? 'boss' : 'mob', against: [...against] });
    else if (minR <= 0.5) weak.push({ id: eleCfg.E[a], name: eleCfg.NZ[a], min: minR, max: maxR });
    if (minR >= 1 && maxR > 1) recommended.push({ id: eleCfg.E[a], name: eleCfg.NZ[a], min: minR, max: maxR });
    else if (minR === 1 && maxR === 1) safe.push(eleCfg.NZ[a]);
    else if (minR > 0.5 && maxR > 1) usable.push({ id: eleCfg.E[a], name: eleCfg.NZ[a], min: minR, max: maxR });
  }
  recommended.sort((a, b) => b.max - a.max || b.min - a.min);
  const bs = bossCfg.stages[stage.id];
  const specialNotes = [];
  const boitata = bs?.bm?.boitata;
  if (boitata?.k === 'magmaShell') {
    assert.ok(Number.isFinite(boitata.at) && Number.isFinite(boitata.nonWater), 'Invalid magmaShell config');
    specialNotes.push('波伊塔塔血量 ' + Math.round(boitata.at * 100) + '% 以上時有【熔岩甲殼】，非水屬性攻擊只剩 ' + Math.round(boitata.nonWater * 100) + '% 傷害；破殼後恢復正常。');
  }
  const bradium = bs?.bm?.bradium_king;
  if (bradium?.k === 'rockShell') {
    assert.ok(Number.isFinite(bradium.quakeX) && bradium.absorbBelow === 0.5, 'Invalid rockShell config');
    specialNotes.push('鈽鐳巨人王有【岩殼】，低於平均單下傷害一半的小傷害幾乎無效（地震術、天崩地裂 ×' + bradium.quakeX + '）。');
  }
  if (bs?.mech?.k === 'fall') {
    assert.ok(Number.isFinite(bs.mech.at) && bs.mech.to === 'undead', 'Invalid fall config');
    specialNotes.push('墮落女武神血量 ' + Math.round(bs.mech.at * 100) + '% 以下【墮落】改用不死屬性技能。');
  }
  // 選關畫面的官方建議：怪物屬性 → 建議攻擊屬性，並與屬性表交叉核對為有利。
  const hints = bd1.ehS[stage.id];
  assert.ok(hints?.length, 'Missing official element hints ' + stage.id);
  const official = hints.map(({ d, atk }) => {
    const levels = [...(levelsByEle.get(d) || [])];
    assert.ok(levels.length, 'Hint element absent from stage ' + stage.id + ' ' + d);
    const rates = atk.flatMap((a) => levels.map((lv) => chartRate(eleIndex[a], eleIndex[d], lv)));
    assert.ok(rates.every((r) => r > 1), 'Hint is not an advantage ' + stage.id + ' ' + d);
    return { target: eleCfg.NZ[eleIndex[d]], attack: atk.map((a) => eleCfg.NZ[eleIndex[a]]), min: Math.min(...rates), max: Math.max(...rates) };
  });
  let hidden;
  if (stage.intruder) {
    const def = monsterDefs.get(stage.intruder.id);
    assert.ok(Array.isArray(def.ele), 'Hidden boss without element ' + stage.intruder.id);
    const [el, lv] = def.ele;
    const rates = eleCfg.E.map((_, a) => chartRate(a, eleIndex[el], lv));
    const rate = Math.max(...rates);
    hidden = { id: stage.intruder.id, name: monsters.find((m) => m.id === stage.intruder.id).name, element: eleCfg.NZ[eleIndex[el]], level: lv,
      attack: eleCfg.NZ.filter((_, a) => rates[a] === rate), rate };
  }
  return [stage.id, { monsterElements, official, avoidZero, weak, recommended, usable, safe, ...(hidden && { hidden }), specialNotes }];
}));
const bd1Data = {
  version: source.version,
  date: source.date,
  title: lap.label,
  chapter: source.chapter,
  recommendedGs: source.recommendedGs,
  unlock: { ...lap.unlock, text: bd1.text.lock.zh },
  lapGS: bd1.gate,
  lapTiers: bd1.tiers,
  lapLabels: bd1.labels,
  stageIds: source.stageIds,
  itemIds: source.itemIds,
  regions,
  keys,
  hiddenBosses,
  stageMechanics: Object.fromEntries(source.stageIds.map((id) => [id, lap.mech[id].zh])),
  bossMechanics: { stages: bossCfg.stages, bosses: bossCfg.bosses, text: Object.fromEntries(Object.entries(bossCfg.text).map(([k, v]) => [k, v.zh])) },
  hosts: hosts.stages,
  eleForge: {
    stones: source.materialIds.stones.map((id) => ({
      id, name: bd1.ledgerName[id][0], nameEn: bd1.ledgerName[id][1], element: bd1.ledger[id],
      elementName: bd1.ele[bd1.ledger[id]]?.[0], region: stoneRegion.get(id),
    })),
    rules: [
      '鍛造加成在無際篇章與第一～五章生效；解鎖無際篇章且連線中才能鍛造。',
      '初始武器、倉庫裡的武器與固定屬性的武器不能鍛造。',
      '屬性石由各區域掉落，聖骸遺跡、幽冥幻境也會掉落（V0.30.1 公告）；當天的屬性石／材料達上限後，之後的掉落機率會降低。',
      '每週巡禮完成可得自選屬性石券（1 張換 1 顆）。',
      '每個周目第一次打倒各區域的區域王可得屬性轉換器券（每張 ' + bd1.vch.h + ' 小時，最多延長到 ' + bd1.vch.cap / 3600 + ' 小時，只在該區域生效）。',
    ],
    // 以下數值取自 V0.30.1／V0.33.2 公告；各級成功率、石頭數、點數與加成由伺服器設定，用戶端沒有內建。
    upgrade: { maxLevel: 10, maxBonus: 0.6, handMultiplier: 1.75, exchangeRate: 3, chapterElements: ['火', '水', '風', '地', '聖', '暗', '念'] },
    voucher: { hours: bd1.vch.h, capSeconds: bd1.vch.cap, icons: bd1.vchIcon },
    fixedWeapons: Object.entries(fixedElement).map(([id, element]) => ({
      id: Number(id), name: itemById.get(Number(id)).name, element, elementName: eleCfg.NZ[eleCfg.E.indexOf(element)],
    })).sort((a, b) => a.id - b.id),
    resistances: eleCfg.RES,
    elements: eleCfg.E.map((e, i) => ({ id: e, name: eleCfg.NZ[i] })),
  },
  stageElements,
  worldBossLostDragon: {
    id: 'giant_lost_dragon',
    name: wbInfo.zh,
    nameEn: wbInfo.en,
    base: wbInfo.base,
    scale: wbInfo.scale,
    bgm: wbCfg.BGM.wb_lost_dragon,
    headgear: { id: wbInfo.look.head, name: wbInfo.look.name, nameEn: wbInfo.look.nameEn, look: wbInfo.look.look, fixed: fixedAffix[19295] },
    cardId: model.bd1.worldBossCards[0],
  },
  regionCardSets: csetCfg.sets,
  source: { main: source.main, soul: source.soul, manifest: source.manifest },
};

// =========================================================================
// 11. 目錄組裝
// =========================================================================
catalog.stages = [...catalog.stages.filter((s) => !bd1StageIds.has(s.id)), ...stages];
catalog.monsters = [...catalog.monsters.filter((m) => !bd1MobIds.has(m.id)), ...monsters].sort((a, b) => a.name.localeCompare(b.name, 'zh'));
const cardIdSet = new Set(source.cardIds);
catalog.cards = [...catalog.cards.filter((c) => !cardIdSet.has(c.id)), ...cards].sort((a, b) => a.id - b.id);
catalog.items = updatedItems;
catalog.official.bd1 = {
  version: source.version,
  date: source.date,
  directory: source.directory,
  title: source.title,
  main: source.main,
  soul: source.soul,
  manifest: source.manifest,
};
assert.equal(catalog.stages.length, 46);
assert.equal(catalog.monsters.length, 487);
assert.equal(catalog.cards.length, 467);
assert.equal(catalog.items.length, 860);
for (const field of ['stages', 'cards', 'items']) assert.equal(new Set(catalog[field].map((x) => x.id)).size, catalog[field].length, 'Duplicate ' + field);
assert.equal(new Set(catalog.monsters.map((x) => x.id)).size, catalog.monsters.length);

// =========================================================================
// 12. 來源稽核與平衡紀錄
// =========================================================================
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
const scope = 'V0.29.0～V0.33.2：馬來亞區怪物與 5 隻隱藏王補上屬性、逐關建議攻擊屬性、屬性鍛造 +10 與適用範圍、6 張暴擊系核心卡，以及 8 張小王卡（監視者、變異的闇●劍士、變異的闇●弓箭手、沙漠之狼首領、泥人巨像、巨卵巢與兩張英雄卡）的特殊能力與戰力。無際篇章關卡、怪物、卡片與裝備登錄不變。';
if (audit.mechanicsLatest.directory !== source.directory) {
  audit.mechanicsLatest = {
    date: source.date,
    version: source.version,
    directory: source.directory,
    scope,
    cardIds: source.cardIds,
    itemIds: source.itemIds,
    main: source.main,
    soul: source.soul,
    manifest: source.manifest,
    previous: audit.mechanicsLatest,
  };
} else {
  Object.assign(audit.mechanicsLatest, { scope, cardIds: source.cardIds, itemIds: source.itemIds, main: source.main, soul: source.soul, manifest: source.manifest });
}
assert.equal(audit.mechanicsLatest.previous.directory, 'hans-20261222b');
audit.gearSetsLatest = { version: source.version, date: source.date, directory: source.directory, main: source.main };

// 公告由 import-hans-v0332.cjs 依官方即時公告檔寫入。

// =========================================================================
// 13. 寫出
// =========================================================================
writeAllOutputs([
  putJson('public/data/catalog.json', catalog),
  putJson('src/data/hans-bd1.json', bd1Data),
  putJson('src/data/hans-card-model.json', model),
  putJson('src/data/hans-chapter4-live.json', live),
  putJson('src/data/hans-card-fusion.json', fusion),
  putJson('src/data/hans-card-abilities.json', abilities),
  putJson('src/data/hans-mvp-descriptions.json', mvpDescs),
  putJson('src/data/hans-card-sets.json', cardSets),
  putJson('src/data/hans-gear-sets.json', gearSets),
  putJson('src/data/hans-equipment-rules.json', eqRules),
  putJson('src/data/hans-equipment-difficulty.json', difficulty),
  putJson('docs/HANS_SOURCE_AUDIT.json', audit),
]);
console.log(JSON.stringify({
  stages: catalog.stages.length, monsters: catalog.monsters.length, cards: catalog.cards.length, items: catalog.items.length,
  bd1: { regions: regions.length, stages: stages.length, monsters: monsters.length, cards: cards.length, items: newItems.length,
    cardSets: newSets.length, gearSets: newGearSets.length, abilities: specialIds.length, stones: bd1Data.eleForge.stones.length,
    fixedWeapons: bd1Data.eleForge.fixedWeapons.length, untranslatedMonsters: untranslated },
}, null, 2));
