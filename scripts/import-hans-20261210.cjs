// 2026-12-10 HANS incremental static importer.
// Verifies SHA-256 of local gitignored snapshots and never executes upstream JS.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const source = require('../docs/HANS_V20261210_SOURCE.json');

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
const imageRef = (id, officialPath) =>
  officialPath ? { assetId: String(id), officialPath, rights: 'not-cleared', renderAllowed: false } : null;
const evidenceRef = (key) => ({
  file: source.soul.file,
  hash: source.soul.sha256,
  kind: 'hans-static-registration',
  key,
});

// Helper: extract balanced JSON/object literal after marker (static text only)
function extractBalanced(src, marker, openCh, closeCh) {
  const idx = src.indexOf(marker);
  assert.ok(idx >= 0, 'Marker not found: ' + marker);
  let i = src.indexOf(openCh, idx);
  let depth = 0, inStr = null, esc = false;
  const start = i;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (esc) { esc = false; continue; }
    if (inStr) { if (ch === '\\') esc = true; else if (ch === inStr) inStr = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') inStr = ch;
    else if (ch === openCh) depth++;
    else if (ch === closeCh) { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error('Unbalanced block for ' + marker);
}

// =========================================================================
// 1. Catalog: Chapter 4 festival stages (c4f_dongzhi, c4f_newyear), 22 c4f_* monsters,
//    item 1187 (Glorious Claymore), seyren_windsor drop update (1168 -> 1187),
//    super_novice in lapRules.jobs
// =========================================================================
const catalog = getJson('public/data/catalog.json');
const stageRules = soul.findLiteral('yW');
const later = main.findLiteral('RO_C2T');
const allXe = main.findLiteral('xe');
const festStageIds = ['c4f_dongzhi', 'c4f_newyear'];
const festDefs = allXe.filter((s) => festStageIds.includes(s.id));
assert.deepEqual(festDefs.map((s) => s.id), festStageIds);

const newFestStages = festDefs.map((def) => {
  const rule = stageRules[def.id];
  const laps = later[def.id];
  assert.equal(rule.chapter, 4);
  assert.equal(rule.special, true);
  assert.deepEqual(laps.map((l) => l.gate), [12750, 13650, 14650, 15600, 16500, 17500]);
  assert.equal(manifest.maps[rule.map], 'maps/' + rule.map + '/map.json');
  const normalMonsterIds = [...new Set(rule.waves.flatMap((w) => w.pool))];
  const bossMonsterIds = [...rule.bosses.map((b) => b.id), ...(rule.intruder ? [rule.intruder.id] : [])];
  return {
    id: def.id,
    name: zh(def.name),
    tier: def.tier,
    gsMin: def.gsMin,
    levels: def.levels,
    chapter: 4,
    image: imageRef(rule.map, 'maps/' + rule.map + '/minimap.png'),
    lapTiers: laps.map((l) => l.tier),
    lapGS: laps.map((l) => l.gate),
    lapHp: laps.map((l) => l.hp),
    lapDamage: laps.map((l) => l.dmg),
    open: true,
    season: true,
    story: false,
    planned: false,
    normalMonsterIds,
    bossMonsterIds,
    ...(rule.intruder && { intruderBossId: rule.intruder.id }),
    runLengthSeconds: rule.runLength,
    unlockAfterStageId: 'c4_biolab',
    candidatePoolCount: normalMonsterIds.length,
    candidateBossCount: bossMonsterIds.length,
    provenance: { stage: 'official', monsterPool: 'official' },
  };
});

const festStageSet = new Set(festStageIds);
const festMembership = new Map();
for (const st of newFestStages) {
  for (const [ids, boss] of [[st.normalMonsterIds, false], [st.bossMonsterIds, true]]) {
    for (const id of ids) {
      if (!festMembership.has(id)) festMembership.set(id, []);
      festMembership.get(id).push({ stageId: st.id, boss, verified: true, verificationState: 'official' });
    }
  }
}
assert.equal(festMembership.size, 22);

const monsterDefs = new Map(soul.calls(['be'], ts.isObjectLiteralExpression).map((r) => [r.args[0].id, r.args[0]]));
const newFestMonsters = [...festMembership].map(([id, refs]) => {
  const m = monsterDefs.get(id);
  assert.ok(m, 'Missing monster def: ' + id);
  assert.ok([m.level, m.hp, m.damage, m.exp].every(Number.isFinite), id);
  const name = zh(m.name);
  return {
    id,
    name,
    originalName: m.name,
    boss: !!m.boss,
    stages: refs.map((r) => ({ id: r.stageId, boss: r.boss, verified: true })),
    sprite: null,
    stats: { level: m.level, hp: m.hp, damage: m.damage, exp: m.exp },
    bossRank: m.boss === 'mvp' ? 'mvp' : m.boss === 'mini' ? 'mini' : 'normal',
    fieldProvenance: { name: name !== m.name ? 'official' : 'candidate', stage: 'official', stats: 'official' },
  };
});

// Monster drops (UA) for c4f_* + seyren_windsor (1168 -> 1187)
const ua = soul.findLiteral('UA');
assert.ok(ua.seyren_windsor.some((d) => d.id === 1187), 'seyren_windsor should drop 1187');
assert.ok(!ua.seyren_windsor.some((d) => d.id === 1168), 'seyren_windsor should no longer drop 1168');

const c4fItemSources = new Map();
for (const [mobId, refs] of festMembership) {
  const drops = ua[mobId];
  assert.ok(drops && drops.length > 0, 'Missing UA drops for ' + mobId);
  for (const { id: itemId, rate } of drops) {
    assert.ok(Number.isFinite(rate), 'Invalid rate for ' + itemId);
    if (!c4fItemSources.has(itemId)) c4fItemSources.set(itemId, []);
    c4fItemSources.get(itemId).push({
      sourceType: 'monsterDrop',
      monsterId: mobId,
      stageRefs: refs,
      rawRate: rate,
      verificationState: 'official',
      evidence: evidenceRef('UA:' + mobId + ':' + itemId),
    });
  }
}
assert.equal(c4fItemSources.size, 74);

// New weapon 1187: Glorious Claymore
const reCalls = soul.calls(['re']);
const re1187 = reCalls.find((r) => r.args[0] === 1187);
assert.ok(re1187, 're(1187) registration missing');
const [id1187, slot1187, , base1187, meta1187] = re1187.args;
assert.equal(id1187, 1187);
assert.equal(slot1187, 'weapon');
assert.deepEqual(base1187, { atk: 220, matk: 0, def: 0, wlv: 4, elv: 80 });
assert.deepEqual(meta1187, { jobs: ['swordsman'], wtype: '양손검' });
const man1187 = manifest.items['1187'];
assert.ok(man1187 && man1187.name === 'Glorious Claymore');
const seyrenRate1187 = ua.seyren_windsor.find((d) => d.id === 1187).rate;
const item1187 = {
  id: 1187,
  name: zh(man1187.name),
  originalName: man1187.name,
  slot: 'weapon',
  jobs: ['swordsman'],
  gender: null,
  bonuses: [],
  sources: [
    {
      sourceType: 'monsterDrop',
      monsterId: 'seyren_windsor',
      stageRefs: [{ stageId: 'c4_biolab', boss: true, verified: true, verificationState: 'official' }],
      rawRate: seyrenRate1187,
      verificationState: 'official',
      evidence: evidenceRef('UA:seyren_windsor:1187'),
    },
  ],
  image: imageRef('1187', man1187.art),
  icon: imageRef('1187', man1187.icon),
  fieldProvenance: { registration: 'official', name: 'official' },
  baseStats: base1187,
  chapterThree: false,
};
assert.equal(item1187.name, '勇士十字巨劍');

// Merge items cleanly (idempotent)
const updatedItems = catalog.items
  .filter((i) => i.id !== 1187)
  .map((item) => {
    let sources = item.sources.filter((s) => !festMembership.has(s.monsterId));
    if (item.id === 1168) {
      sources = sources.filter((s) => !(s.sourceType === 'monsterDrop' && s.monsterId === 'seyren_windsor'));
    }
    if (c4fItemSources.has(item.id)) {
      sources = [...sources, ...c4fItemSources.get(item.id)];
    }
    return { ...item, sources };
  });
updatedItems.push(item1187);
updatedItems.sort((a, b) => a.id - b.id);
assert.equal(updatedItems.length, 744);

// Update lapRules.jobs with super_novice (idempotent)
const lapJobs = catalog.lapRules.jobs.filter((j) => j.id !== 'super_novice');
lapJobs.push({ id: 'super_novice', name: '超級初心者', rank: 1, scaling: 'melee' });
assert.equal(lapJobs.length, 40);

catalog.stages = [...catalog.stages.filter((s) => !festStageSet.has(s.id)), ...newFestStages];
catalog.monsters = [...catalog.monsters.filter((m) => !festMembership.has(m.id)), ...newFestMonsters].sort((a, b) =>
  a.name.localeCompare(b.name, 'zh')
);
catalog.items = updatedItems;
catalog.lapRules.jobs = lapJobs;
catalog.generatedAt = source.date;
catalog.official.v20261210 = { main: source.main, soul: source.soul, manifest: source.manifest };
catalog.sourceVersion = 'HANS 2026-12-10（四章節慶・超級初心者・進階三轉）';
assert.equal(catalog.stages.length, 27);
assert.equal(catalog.monsters.length, 337);
assert.equal(catalog.cards.length, 276);
putJson('public/data/catalog.json', catalog);

// =========================================================================
// 2. Equipment rules (1187) & Chapter 4 Live rules (fest / gates / floot)
// =========================================================================
const eqRules = getJson('src/data/hans-equipment-rules.json');
eqRules.records['1187'] = { slot: 'weapon', fixed: ['boss'], weaponType: '양손검' };
putJson('src/data/hans-equipment-rules.json', eqRules);

const ch4Live = getJson('src/data/hans-chapter4-live.json');
ch4Live.festStages = festStageIds;
ch4Live.gates = {
  ...(ch4Live.gates || {}),
  c4_juperos: [8000, 8600, 9200, 9800, 10400, 11000],
  c4_kiel: [8150, 8750, 9400, 10000, 10600, 11200],
  c4_biolab: [8300, 8950, 9550, 10200, 10800, 11450],
  c4_biolab3: [8500, 9100, 9750, 10400, 11000, 11650],
  c4f_dongzhi: [12750, 13650, 14650, 15600, 16500, 17500],
  c4f_newyear: [12750, 13650, 14650, 15600, 16500, 17500],
};
ch4Live.festivalLoot = [
  { lap: 1, tier: 9, t10: null, enhanced: null, quality: { rolls: 2, upgrade: 0.55, legendary: 0.2 } },
  { lap: 2, tier: 9, t10: null, enhanced: null, quality: { rolls: 2, upgrade: 0.58, legendary: 0.21 } },
  { lap: 3, tier: 9, t10: null, enhanced: null, quality: { rolls: 2, upgrade: 0.61, legendary: 0.22 } },
  { lap: 4, tier: 10, t10: null, enhanced: null, quality: { rolls: 2, upgrade: 0.64, legendary: 0.23 } },
  { lap: 5, tier: 10, t10: null, enhanced: null, quality: { rolls: 2, upgrade: 0.67, legendary: 0.24 } },
  { lap: 6, tier: 10, t10: null, enhanced: null, quality: { rolls: 2, upgrade: 0.7, legendary: 0.25 } },
];
ch4Live.festivalSource = { date: source.date, main: source.main, soul: source.soul };
putJson('src/data/hans-chapter4-live.json', ch4Live);

// =========================================================================
// 3. Experience calculator data (add c4f_dongzhi, c4f_newyear + 22 monsters)
// =========================================================================
const xp = getJson('src/data/hans-experience.json');
xp.stages = xp.stages.filter((s) => !festStageSet.has(s.id));
for (const st of newFestStages) {
  const r = stageRules[st.id];
  for (const id of [...st.normalMonsterIds, ...r.bosses.map((b) => b.id)]) {
    const m = monsterDefs.get(id);
    xp.monsters[id] = { level: m.level, exp: m.exp };
  }
  xp.stages.push({
    id: st.id,
    name: st.name,
    season: true,
    gs: st.lapGS,
    waves: r.waves.map((w) => ({ from: w.from, to: w.to, rate: w.perSecond, maxAlive: w.maxAlive, pool: w.pool })),
    bosses: r.bosses.map((b) => ({ time: b.t, id: b.id })),
    jobCap: r.jobCap,
    jobExp: r.jobExp,
    bossEase: r.bossEase,
    laterChapterBase: later[st.id].map((l) => l.mult),
    pending: false,
  });
}
xp.v20261210Source = { date: source.date, main: source.main, soul: source.soul };
putJson('src/data/hans-experience.json', xp, 0);

// =========================================================================
// 4. Skills (super_novice + sn_limit_break + sn_breakthrough)
// =========================================================================
const skillsData = getJson('public/data/skills.json');
skillsData.jobs = skillsData.jobs.filter((j) => j.id !== 'super_novice');
skillsData.jobs.push({
  id: 'super_novice',
  sourceId: 'super_novice',
  name: zh('Super Novice'),
  rank: 1,
  base: null,
  developing: false,
  skills: ['sn_limit_break', 'sn_breakthrough'],
});
const snSkills = [
  {
    id: 'sn_limit_break',
    name: zh('Limit Break'),
    originalName: 'Limit Break',
    icon: 'lk_concentration',
    description: '10 秒內所有技能傷害 +20%、急速 +10 點（冷卻 −10%）。',
    upgradeDescription: '開啟時傷害再 +5%。',
    descriptionSource: 'hans-registered',
    translationState: 'official-zh',
    cooldown: 40,
    baseDamage: null,
    type: 'buff',
    tags: ['buff'],
    cast: [],
    sourceType: 'advanced',
  },
  {
    id: 'sn_breakthrough',
    name: zh('Breakthrough Strike'),
    originalName: 'Breakthrough Strike',
    icon: 'lk_headcrush',
    description: '用學過的一切痛擊視野內最強的敵人：身上每有一種不同一轉的技能，傷害 +8%（最多 6 種，+48%）。',
    upgradeDescription: '+20% 傷害。',
    descriptionSource: 'hans-registered',
    translationState: 'official-zh',
    cooldown: 12,
    baseDamage: 300,
    type: 'single',
    tags: ['single', 'melee', 'physical', 'neutral'],
    cast: [],
    sourceType: 'advanced',
  },
];
// Verify both Ce() registrations exist in 12/10 soul_linker
assert.ok(soulText.includes("Ce('sn_limit_break', 'Limit Break', 'lk_concentration'"), 'Missing sn_limit_break');
assert.ok(soulText.includes("Ce('sn_breakthrough', 'Breakthrough Strike', 'lk_headcrush'"), 'Missing sn_breakthrough');
skillsData.skills = [
  ...skillsData.skills.filter((s) => s.id !== 'sn_limit_break' && s.id !== 'sn_breakthrough'),
  ...snSkills,
].sort((a, b) => a.id.localeCompare(b.id));
skillsData.reviewedAt = source.date;
skillsData.source = {
  sha256: source.soul.sha256,
  relativeFile: source.soul.file,
  version: source.version,
};
assert.equal(skillsData.jobs.length, 40);
assert.equal(skillsData.skills.length, 246);
putJson('public/data/skills.json', skillsData);

// =========================================================================
// 5. Talents (super_novice tree3 "Beyond Limits" / 無限可能 — AST extracted)
// =========================================================================
const statLabels = getJson('src/data/hans-stat-labels.json');
const STATS_MAP = {
  critChance: statLabels.critChance?.label || '暴擊率',
  critMult: statLabels.critMult?.label || '暴擊傷害',
  flee: statLabels.flee?.label || '閃避',
  haste: statLabels.haste?.label || '急速',
  speedMult: statLabels.speedMult?.label || '移動速度',
  maxHpPct: statLabels.maxHpPct?.label || '最大 HP',
  damageReduction: statLabels.damageReduction?.label || '傷害減免',
  bossEliteMult: statLabels.bossEliteMult?.label || '頭目／菁英傷害',
  doubleChance: statLabels.doubleChance?.label || '雙倍投擲',
  projSpeedMult: statLabels.projSpeedMult?.label || '投射物速度',
  areaMult: statLabels.areaMult?.label || '範圍',
  damageMult: statLabels.damageMult?.label || '傷害',
  pierceChance: statLabels.pierceChance?.label || '穿透率',
  regenStill: statLabels.regenStill?.label || '靜止時回血',
  armor: statLabels.armor?.label || '防禦力',
};
const ACTIONS_MAP = {
  blind: '致盲效果強化',
  stun: '暈眩效果強化',
  slow: '緩速效果強化',
  bleed: '流血效果強化',
  crit: '暴擊效果強化',
  mark: '標記效果強化',
  weaken: '削弱敵人',
  castBuff: '施放技能時追加增益',
};
const FINALS_MAP = {
  echo: '觸發額外施放',
  heavy: '強化技能威力',
  quick: '加快技能發動',
  long: '延長持續時間',
  field: '產生地面效果',
  chain: '連鎖施放',
  empower: '強化增益效果',
  execute: '處決效果',
  refresh: '重置技能效果',
  leech: '吸收生命',
  control: '追加控制效果',
  more: '追加攻擊',
  auto: '觸發自動施放',
};
const pct = (v) => Number((v * 100).toFixed(2)).toLocaleString('en-US') + '%';
const keyOf = (n) => (ts.isIdentifier(n) || ts.isStringLiteral(n) || ts.isNumericLiteral(n) ? n.text : '');
const getProp = (obj, k) => {
  if (!obj || !ts.isObjectLiteralExpression(obj)) return null;
  const p = obj.properties.find((x) => ts.isPropertyAssignment(x) && keyOf(x.name) === k);
  return p?.initializer || null;
};
const lit = (n) => {
  if (!n) return null;
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
  if (ts.isNumericLiteral(n)) return Number(n.text);
  if (ts.isPrefixUnaryExpression(n) && (n.operator === ts.SyntaxKind.MinusToken || n.operator === ts.SyntaxKind.PlusToken)) {
    const v = lit(n.operand);
    return typeof v === 'number' ? (n.operator === ts.SyntaxKind.MinusToken ? -v : v) : null;
  }
  return null;
};
const elems = (n) => (n && ts.isArrayLiteralExpression(n) ? [...n.elements] : []);
const exprName = (n) => (n && ts.isCallExpression(n) ? n.expression.getText(soul.ast) : '');

let snTreeObj = null;
(function findSnTree(n) {
  if (ts.isCallExpression(n) && exprName(n).endsWith('.tree3') && n.arguments.length === 2) {
    if (lit(n.arguments[0]) === 'super_novice' && ts.isObjectLiteralExpression(n.arguments[1])) {
      snTreeObj = n.arguments[1];
    }
  }
  ts.forEachChild(n, findSnTree);
})(soul.ast);
assert.ok(snTreeObj, 'super_novice tree3 AST missing');

const snSkillMeta = {
  sn_limit_break: { id: 'sn_limit_break', name: zh('Limit Break'), originalName: 'Limit Break', icon: 'lk_concentration' },
  sn_breakthrough: { id: 'sn_breakthrough', name: zh('Breakthrough Strike'), originalName: 'Breakthrough Strike', icon: 'lk_headcrush' },
};

function parseSnSpec(expr, group, learnSkill) {
  if (group === 'learn') {
    return {
      name: learnSkill.name,
      originalName: learnSkill.originalName,
      icon: learnSkill.icon,
      maxRank: 1,
      summary: '學會技能 ' + learnSkill.name,
    };
  }
  if (group === 'final') {
    const orig = lit(expr.arguments[2]);
    const icon = lit(expr.arguments[3]);
    const method = exprName(expr).split('.').at(-1);
    assert.ok(typeof orig === 'string' && typeof icon === 'string' && method in FINALS_MAP);
    return { name: zh(orig), originalName: orig, icon, maxRank: 1, summary: FINALS_MAP[method] + '（終極天賦）' };
  }
  assert.ok(ts.isCallExpression(expr));
  const method = exprName(expr);
  if (group === 'passive') {
    assert.equal(method, 'P');
    const orig = lit(expr.arguments[0]);
    const icon = lit(expr.arguments[1]);
    const maxRank = lit(expr.arguments[3]) ?? 5;
    const st = expr.arguments[2];
    const stMethod = exprName(st).split('.').at(-1);
    const val = lit(st.arguments[0]);
    const label = STATS_MAP[stMethod] || stMethod;
    const valStr = stMethod === 'armor' ? String(val) : stMethod === 'haste' ? String(Number((val * 100).toFixed(2))) + ' 點' : pct(val);
    return { name: zh(orig), originalName: orig, icon, maxRank, summary: `${label}每級 +${valStr}` };
  }
  const outer = method === 'ut.ic' ? expr.arguments[0] : expr;
  const kind = exprName(outer);
  const args = outer.arguments;
  const orig = lit(args[0]);
  const icon = method === 'ut.ic' ? lit(expr.arguments[1]) : kind === 'dur' ? lit(args[1]) : lit(args[2]);
  let maxRank = null, summary = '';
  if (kind === 'dur') {
    maxRank = lit(args[4]);
    summary = '持續時間每級 +' + pct(lit(args[3]));
  } else if (kind === 'ut.sn') {
    maxRank = lit(args[3]);
    summary = '攻擊／投射物數量每級 +' + lit(args[2]);
  } else if (['ut.sd', 'ut.sc', 'ut.sa'].includes(kind)) {
    maxRank = lit(args[3]);
    const field = { 'ut.sd': '傷害', 'ut.sc': '技能急速', 'ut.sa': '技能範圍／射程' }[kind];
    summary = field + '每級 +' + pct(lit(args[2]));
  } else if (kind.startsWith('S.')) {
    maxRank = lit(args.at(-1));
    summary = ACTIONS_MAP[kind.slice(2)] || '追加技能效果';
  } else {
    throw new Error('Unknown SN step helper: ' + kind);
  }
  return { name: zh(orig), originalName: orig, icon, maxRank, summary };
}

const snTreeNameOrig = lit(getProp(snTreeObj, 'name'));
const snTreeIcon = lit(getProp(snTreeObj, 'icon'));
const snTreeDescOrig = lit(getProp(snTreeObj, 'desc'));
const snSkillIds = elems(getProp(snTreeObj, 'skills')).map(lit);
const snPassives = elems(getProp(snTreeObj, 'passives'));
const snPaths = elems(getProp(snTreeObj, 'paths'));
assert.deepEqual(snSkillIds, ['sn_limit_break', 'sn_breakthrough']);
assert.equal(snPassives.length, 9);
assert.equal(snPaths.length, 4);

const snPrefix = 'super_novice.0.';
const snNodes = [];
const snConnections = [];
function addSnNode(id, row, col, expr, group, extras = {}) {
  const info = parseSnSpec(expr, group, extras.learnSkill);
  snNodes.push({
    id: snPrefix + id,
    row,
    col,
    name: info.name,
    originalName: info.originalName,
    icon: info.icon,
    maxRank: info.maxRank,
    requires: extras.requires || [],
    learn: group === 'learn',
    ultimate: group === 'final',
    weapon: false,
    path: extras.path || null,
    summary: info.summary,
    maxEffect: '',
    notes: extras.notes || [],
  });
}
addSnNode('s1', 0, 0, null, 'learn', { learnSkill: snSkillMeta.sn_limit_break });
addSnNode('s2', 3, 3, null, 'learn', { learnSkill: snSkillMeta.sn_breakthrough });
[0, 1, 2, 4, 5, 7, 8, 9, 10].forEach((row, i) => addSnNode('p' + i, row, 2, snPassives[i], 'passive'));
const firstRows = [1, 3, 5, 8], secondRows = [4, 6, 7, 9];
const snPathMeta = [];
snPaths.forEach((p, i) => {
  const pNameOrig = lit(getProp(p, 'name'));
  const pDescOrig = lit(getProp(p, 'desc'));
  const pNameZh = zh(pNameOrig);
  const pDescZh = zh(pDescOrig);
  snPathMeta.push({ name: pNameZh, desc: pDescZh });
  const steps = elems(getProp(p, 'steps'));
  const fin = getProp(p, 'final');
  const kind = i < 2 ? 's1' : 's2';
  const side = i % 2 === 0 ? 'a' : 'b';
  const col = (i < 2 ? 0 : 3) + (i % 2);
  const pathId = kind + side;
  const rows = i < 2 ? firstRows : secondRows;
  let prev = kind;
  steps.forEach((stepExpr, si) => {
    const id = pathId + (si + 1);
    addSnNode(id, rows[si], col, stepExpr, 'step', {
      path: pathId,
      requires: si === 0 ? [snPrefix + kind] : [],
      notes: [pNameZh + '（' + pDescZh + '）'],
    });
    snConnections.push({ from: snPrefix + prev, to: snPrefix + id });
    prev = id;
  });
  const finId = pathId + 'f';
  addSnNode(finId, 11, col, fin, 'final', { path: pathId, notes: [pNameZh + '（' + pDescZh + '）'] });
  snConnections.push({ from: snPrefix + prev, to: snPrefix + finId });
});
assert.equal(snNodes.length, 31);

const talentsData = getJson('public/data/talents.json');
talentsData.jobs = talentsData.jobs.filter((j) => j.job !== 'super_novice');
talentsData.jobs.push({
  job: 'super_novice',
  sourceJobId: 'super_novice',
  name: zh('Super Novice'),
  originalName: 'Super Novice',
  rank: 1,
  developing: false,
  description: zh('A novice who never changed jobs: every 1st job skill at its most basic level, and grows stronger with Base Lv.'),
  rule: 'HANS 遊戲程式登錄擴充職業天賦：70 點（Job 上限 70），單一分支「無限可能」，同技能兩條進階路線二選一，終極天賦需先投入 55 點。',
  skills: [
    { id: 'sn_limit_break', icon: 'lk_concentration' },
    { id: 'sn_breakthrough', icon: 'lk_headcrush' },
  ],
  branches: [
    {
      id: 0,
      name: zh(snTreeNameOrig),
      originalName: snTreeNameOrig,
      desc: zh(snTreeDescOrig),
      icon: snTreeIcon,
      paths: snPathMeta,
      rows: 12,
      cols: 5,
      connections: snConnections,
      talents: snNodes,
    },
  ],
});
talentsData.pointsByJob = { ...(talentsData.pointsByJob || {}), super_novice: 70 };
if (!talentsData.careerSlots.includes('super_novice')) {
  // Append strictly at the end so all existing indices 0..40 remain unchanged for shared URLs.
  talentsData.careerSlots.push('super_novice');
}
assert.equal(talentsData.careerSlots.indexOf('super_novice'), 41);
assert.equal(talentsData.jobs.length, 40);
putJson('public/data/talents.json', talentsData);

// =========================================================================
// 6. Pets (all 52 pets + drop stages + RO_PET3 rare egg multiplier 0.1)
// =========================================================================
const importMatch = mainText.match(/import\{([^}]+)\}from"\.\/soul_linker[^"]+"/);
const aliasToExport = new Map();
for (const pair of importMatch[1].split(',')) {
  const [orig, alias] = pair.split(' as ');
  aliasToExport.set((alias || orig).trim(), orig.trim());
}
const exportMatch = soulText.match(/export\{([^}]+)\}/);
const exportToLocal = new Map();
for (const pair of exportMatch[1].split(',')) {
  const [local, exp] = pair.split(' as ');
  exportToLocal.set((exp || local).trim(), local.trim());
}
const localToStat = {
  Y: 'damageMult', aa: 'haste', ga: 'speedMult', Ue: 'maxHp', la: 'armor', ca: 'damageReduction',
  Ee: 'critChance', ua: 'flee', ja: 'areaMult', ro: 'projSpeedMult', mt: 'regen', Lt: 'bossUndeadMult',
  Js: 'stunChance', mn: 'zenyMult', zt: 'doubleChance', ls: 'bossEliteMult', Fn: 'expMult',
  Dd: 'potionMult', rl: 'pickupRadius', Ls: 'maxHpPct', Ks: 'castHaste', za: 'critMult',
  _u: 'agi', qd: 'str', Oy: 'vit', Sp: 'int', Uy: 'dex', NA: 'luk',
  jA: 'extraProjectiles', ON: 'pierceChance', HA: 'revives', bu: 'regenMoving',
  Ld: 'regenStill', Zr: 'lowHpDamage', IA: 'dotDmg',
};
const resolvePetHelperStat = (alias) => {
  const exp = aliasToExport.get(alias);
  const loc = exportToLocal.get(exp);
  const stat = localToStat[loc];
  assert.ok(stat, `Unknown pet helper ${alias} -> ${exp} -> ${loc}`);
  return stat;
};

// Stage drop lookup for each pet monster ID
const stageCatalogById = new Map(catalog.stages.map((s) => [s.id, s]));
const petStagesOf = (petId) => {
  const found = [];
  for (const st of catalog.stages) {
    if (st.story) continue;
    const allMobs = [...st.normalMonsterIds, ...st.bossMonsterIds];
    // Egg drops are keyed by the exact monster id; c4f_* variants have no egg entry.
    if (allMobs.includes(petId)) {
      found.push({ id: st.id, name: st.name });
    }
  }
  return found;
};

const pet3Cfg = JSON.parse(extractBalanced(mainText.slice(mainText.indexOf('var RO_PET3=')), '{"ids":', '{', '}'));
const pet3Set = new Set(pet3Cfg.ids);
assert.equal(pet3Set.size, 8);
assert.equal(pet3Cfg.mul, 0.1);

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
  const name = existingPetNames.get(id) || (mobDef ? zh(mobDef.name) : zh(id));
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
assert.equal(parsedPets.length, 52);
existingPets.rareEggMultiplier = pet3Cfg.mul;
existingPets.pets = parsedPets;
putJson('src/data/hans-pets.json', existingPets);

// =========================================================================
// 7. Advanced 3rd Job & Super Novice growth (src/data/hans-20261210.json)
// =========================================================================
const jmStart = mainText.indexOf('RO_JOBMULT={');
const aBlock = extractBalanced(mainText.slice(jmStart), ',A:{', '{', '}');
const aParsed = JSON.parse(aBlock.replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":'));
const snBlock = extractBalanced(mainText.slice(mainText.indexOf('Object.assign(RO_JOBMULT')), 'SN:{', '{', '}');
const snParsed = JSON.parse(snBlock);
const roSnCfg = JSON.parse(extractBalanced(mainText.slice(mainText.indexOf('var RO_SN=')), '{"job":"super_novice"', '{', '}'));
const roJlkCfg = JSON.parse(extractBalanced(mainText.slice(mainText.indexOf('RO_JLK=(function')), '{"line":', '{', '}'));

const skillNameMap = new Map(skillsData.skills.map((s) => [s.id, s.name]));
const jobNameMap = new Map(skillsData.jobs.map((j) => [j.sourceId, j.name]));
// Ensure kagerou/rebellion map cleanly
jobNameMap.set('kagerou', '影狼／朧（三轉）');
jobNameMap.set('rebellion', '叛亂者');

const advEntries = Object.entries(aParsed).map(([jobId, skillMap]) => ({
  jobId: jobId === 'kagerou' ? 'kagerou_rank3' : jobId === 'rebellion' ? 'rebellion_rank3' : jobId,
  sourceJobId: jobId,
  jobName: jobNameMap.get(jobId) || jobId,
  transcendentName: roJlkCfg.advName[jobId]?.[0] || '進階三轉',
  transcendentNameEn: roJlkCfg.advName[jobId]?.[1] || 'Advanced 3rd Job',
  skills: Object.entries(skillMap).map(([skillId, [raid, expedition]]) => ({
    id: skillId,
    name: skillNameMap.get(skillId) || skillId,
    raid,
    expedition,
  })),
}));
assert.equal(advEntries.length, 15);

const hans20261210 = {
  date: source.date,
  noticeId: source.noticeId,
  source: { main: source.main, soul: source.soul, manifest: source.manifest },
  advancedThirdJob: {
    rebirthRequired: roJlkCfg.nAdv,
    lookRebirthRequired: roJlkCfg.nLook,
    excludedModes: ['PvP'],
    transcendentLooks: roJlkCfg.reb.map((id) => ({
      id,
      zh: roJlkCfg.names[id][0],
      en: roJlkCfg.names[id][1],
    })),
    entries: advEntries,
    excludedThirdJobs: ['guillotine_cross'],
  },
  superNovice: {
    hpByStage: roSnCfg.hp,
    stageThresholds: roSnCfg.stageAt,
    extraSlotAtStage3: roSnCfg.slot3,
    firstJobActiveUpgradeDmg: roSnCfg.upDmg,
    firstJobPassiveLocked: true,
    growthMultipliers: snParsed.G,
    growthBlendLevels: snParsed.blend,
    soulBonusPerFirstJob: roSnCfg.soulPer,
    soulMaxJobs: roSnCfg.soulMax,
    breakthroughBonusPerFirstJob: roSnCfg.btPer,
    allowedWeaponTypes: ['단검', '검', '도끼', '클럽', '롯드'],
    jobCap: 70,
    mount: '波利',
  },
  monsterMerge: {
    chapter4Threshold: 120,
    chapter4PerfThreshold: 80,
    defaultThreshold: 300,
    defaultPerfThreshold: 150,
  },
};
putJson('src/data/hans-20261210.json', hans20261210);

// =========================================================================
// 8. Cosmetics & Endless Tower headgears (src/data/hans-cosmetics.json)
// =========================================================================
const olkCfg = JSON.parse(extractBalanced(mainText.slice(mainText.indexOf('{"need":200,"ach":')), '{', '{', '}'));
assert.equal(olkCfg.ach.length, 35);
assert.equal(olkCfg.tower.length, 11);
const cosmetics = {
  date: source.date,
  source: { main: source.main },
  bossKillRequirement: olkCfg.need,
  bossAchievements: olkCfg.ach.map(([monsterId, monsterName, itemId, itemName]) => ({
    monsterId,
    monsterName,
    itemId,
    itemName,
  })),
  towerRewards: olkCfg.tower.map(([floor, itemId, itemName]) => ({
    floor,
    itemId,
    itemName,
    exclusive: (olkCfg.sp || []).includes(itemId),
  })),
};
putJson('src/data/hans-cosmetics.json', cosmetics);

// =========================================================================
// 9. Card fusion: Hatii 4324 exception +5 (maxId) & festival +N
// =========================================================================
const fusion = getJson('src/data/hans-card-fusion.json');
fusion.plus = {
  ...fusion.plus,
  maxId: { '4324': 5 },
};
fusion.festivalPlusAllowed = true;
fusion.updatedAt = source.date;
putJson('src/data/hans-card-fusion.json', fusion);

// =========================================================================
// 10. Update HANS_SOURCE_AUDIT.json (skillsSoul + skillHistory + mechanicsLatest)
// =========================================================================
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
const prevSkillsSoul = audit.skillsSoul;
if (prevSkillsSoul && !audit.skillHistory.some((h) => h.sha256 === prevSkillsSoul.sha256)) {
  audit.skillHistory.push({
    file: prevSkillsSoul.file,
    sha256: prevSkillsSoul.sha256,
    date: prevSkillsSoul.date,
    version: prevSkillsSoul.version,
    directory: prevSkillsSoul.directory,
  });
}
audit.skillsSoul = {
  file: source.soul.file,
  sha256: source.soul.sha256,
  date: source.date,
  version: source.version,
  directory: source.directory,
};
audit.mechanicsLatest = {
  date: source.date,
  version: source.version,
  directory: source.directory,
  note: '2026-12-10 更新：超級初心者、進階三轉、第四章節慶關卡冬至／新年、T10 勇士十字巨劍、8 隻新寵物、卡片回收員四章卡、節慶卡 +N、卡崙 +5、二～四章大王成就頭飾與無限之塔 800 層燦爛太陽。',
  main: source.main,
  soul: source.soul,
  manifest: source.manifest,
  scope: '2026-12-10 全站同步：catalog、技能、天賦、寵物、平衡公告、外觀成就、四章節慶與經驗資料。',
  previous: {
    date: audit.mechanicsLatest.date,
    version: audit.mechanicsLatest.version,
    directory: audit.mechanicsLatest.directory,
    main: audit.mechanicsLatest.main,
    soul: audit.mechanicsLatest.soul,
    manifest: audit.mechanicsLatest.manifest,
    scope: audit.mechanicsLatest.scope,
  },
};
putJson('docs/HANS_SOURCE_AUDIT.json', audit);

console.log(
  JSON.stringify(
    {
      stages: catalog.stages.length,
      monsters: catalog.monsters.length,
      items: catalog.items.length,
      cards: catalog.cards.length,
      lapJobs: catalog.lapRules.jobs.length,
      skills: skillsData.skills.length,
      skillJobs: skillsData.jobs.length,
      talentJobs: talentsData.jobs.length,
      careerSlots: talentsData.careerSlots.length,
      pets: parsedPets.length,
      advThirdJobs: advEntries.length,
      bossCosmetics: cosmetics.bossAchievements.length,
      towerCosmetics: cosmetics.towerRewards.length,
    },
    null,
    2
  )
);
