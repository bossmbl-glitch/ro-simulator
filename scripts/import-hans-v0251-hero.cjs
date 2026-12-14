// Chapter 4 mechanics and Hero Mode importer (V0.25.1).
// Reads the SHA-256 verified local snapshot and parses the JSON literals only; upstream JS is never executed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const source = require('../docs/HANS_V0251_SOURCE.json');
const buf = fs.readFileSync(path.join(root, 'evidence', source.directory, source.main.file));
assert.equal(createHash('sha256').update(buf).digest('hex'), source.main.sha256, 'SHA mismatch: ' + source.main.file);
const text = buf.toString('utf8');

// Reads the balanced JSON object that starts at the first "{" of the marker.
function literal(marker) {
  const at = text.indexOf(marker);
  assert.ok(at >= 0, 'missing marker: ' + marker);
  const start = text.indexOf('{', at);
  let depth = 0, quoted = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  throw Error('unterminated literal: ' + marker);
}

const hero = literal('({"ids":["c4h1_juperos"');
const mech = literal('({"stages":{"c4_juperos":{"mech"');
const catalog = require('../public/data/catalog.json');
const monsterName = new Map(catalog.monsters.map(m => [m.id, m.name]));
const nameOf = id => { const name = monsterName.get(id); assert.ok(name, 'unknown monster: ' + id); return name; };
const zh = s => { assert.ok(typeof s === 'string'); return s.split(' [')[0]; };
// The client banner says the attacks are dodged; the code applies a damage multiplier instead.
const skillText = key => key === 'nineTailDodge'
  ? `【九尾閃避】${P.nineTailDodge.dur} 秒內只受到 ${P.nineTailDodge.mult * 100}% 傷害。`
  : zh(mech.text[key]);

const P = mech.P;
const mechanicKeys = ['energyLine', 'assembly', 'eliteRevive', 'squad'];
assert.deepEqual(hero.bases.map(id => mech.stages[id].mech), mechanicKeys);

// Hero-only additions, keyed by the same flags the client checks.
const heroExtra = ex => {
  if (ex.cross) return '能量線改為十字形，中心會受到兩次傷害。';
  if (ex.n) return `合體機器人一次出 ${ex.n} 隻。`;
  if (ex.hpFrac) return `闇●精英復活時回到 ${ex.hpFrac * 100}% HP（一般模式 ${P.eliteRevive.hpFrac * 100}%）。`;
  if (ex.affixElite) return '每次分隊多 1 隻帶詞綴的英雄精英。';
  throw Error('unknown hero extra: ' + JSON.stringify(ex));
};

const stages = hero.bases.map(id => {
  const stage = mech.stages[id];
  return {
    id,
    name: hero.baseName[id].zh,
    mechanic: stage.mech === 'eliteRevive'
      ? `${zh(mech.text[stage.mech])}每場最多復活 ${P.eliteRevive.cap} 次。`
      : zh(mech.text[stage.mech]),
    heroExtra: heroExtra(mech.hero.excl[id]),
    twinHealPct: stage.duo ? Math.round(stage.duo.heal * 1000) / 10 : null,
    bosses: Object.entries(mech.bosses)
      .filter(([boss]) => hero.bossIds['c4h1_' + id.slice(3)].includes(boss))
      .map(([boss, skills]) => ({ id: boss, name: nameOf(boss), skills: skills.map(skillText) })),
  };
});

const E = mech.hero.elite;
const tiers = [1, 2, 3].map(ht => {
  const k = hero.k[ht], skill = mech.hero.skill[ht], elite = E[ht];
  return {
    tier: ht,
    name: hero.htName[ht].zh,
    bossHp: k.hp, mobHp: k.mob, mobDamage: k.dmgMob, bossDamage: k.dmgBoss, count: k.cnt,
    skillCooldown: skill.cd, skillDamage: skill.dmg,
    revives: hero.rev[ht - 1],
    eliteEvery: elite.every,
    eliteAffixes: elite.p2 ? `${elite.n} 個（${elite.p2 * 100}% 機率 ${elite.n + 1} 個）` : `${elite.n} 個`,
    costume: { id: hero.cos[ht].id, name: hero.cos[ht].zh },
    title: hero.titleDef['hero' + ht].zh,
    gates: hero.bases.map(base => {
      const id = `c4h${ht}_${base.slice(3)}`;
      assert.ok(Number.isInteger(hero.gate[id]), 'missing gate: ' + id);
      return hero.gate[id];
    }),
  };
});

const A = mech.hero.affix;
const affixes = [
  { name: '連結', text: `身邊帶 ${A.link.guards} 隻護衛；護衛還活著時，精英只受 ${A.link.dmgTaken * 100}% 傷害。` },
  { name: '再生', text: `每秒回復 ${A.regen.pct * 100}% 最大 HP；HP 低於 ${A.regen.floor * 100}% 時停止回復。` },
  { name: '重甲', text: `最大 HP ×${A.armor.hp}，移動速度 ×${A.armor.speed}。` },
  { name: '分裂', text: `倒下時分裂成 ${A.split.n} 隻一般怪，各有 ${A.split.frac * 100}% 最大 HP。` },
];
assert.deepEqual(mech.hero.ids.map(key => mech.hero.name[key][0].replace(/[【】]/g, '')), affixes.map(a => a.name));

const out = {
  version: source.version,
  date: source.date,
  source: { main: source.main },
  unlockLap: hero.lap,
  osirisBonusRevives: hero.revBonus,
  tiers,
  affixes,
  stages,
};
const dest = path.join(root, 'src/data/hans-hero.json');
fs.writeFileSync(dest + '.tmp', JSON.stringify(out, null, 2) + '\n');
fs.renameSync(dest + '.tmp', dest);
console.log(`hero: ${tiers.length} tiers, ${stages.length} stages, ${stages.reduce((n, s) => n + s.bosses.length, 0)} boss skill sets`);
