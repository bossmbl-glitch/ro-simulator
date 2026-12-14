// Static AST extractor for HANS legendary skill affix rules (HZAF).
// Verifies SHA-256 of the local gitignored soul bundle and never executes upstream JS.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const source = require('../docs/HANS_V20261210_C4F_SOURCE.json');
const skillsJson = JSON.parse(fs.readFileSync(path.join(root, 'public/data/skills.json'), 'utf8'));

const buf = fs.readFileSync(path.join(root, 'evidence', source.directory, source.soul.file));
assert.equal(createHash('sha256').update(buf).digest('hex'), source.soul.sha256, 'SHA mismatch: soul');
const mainBuf = fs.readFileSync(path.join(root, 'evidence', source.directory, source.main.file));
assert.equal(createHash('sha256').update(mainBuf).digest('hex'), source.main.sha256, 'SHA mismatch: main');
const mainText = mainBuf.toString('utf8');
assert.ok(
  mainText.includes('11,600 卡普拉點數') &&
    mainText.includes('+10%～20%') &&
    mainText.includes('鈽鐳礦石') &&
    mainText.includes('鈣礦石'),
  'Missing expected reforge cost text in main bundle'
);
const soulText = buf.toString('utf8');
const soul = inspect(soulText, source.soul.file);

// 1. Extract HZAF.RULE, YN (two-hand weapon types), zE (RO_SKCAT), RE, Ce/$e metadata, and yt.* assignments
let hzafRule = null, hzafHits = 0;
let twoHandWeaponTypes = null, ynHits = 0;
let zE = null, zeHits = 0;
let RE = null, reHits = 0;
const ceMeta = {};
const seSet = new Set();
const needsShieldSkills = new Set();
const weaponRestrictedSkills = {};

function visit(node) {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
    const name = node.name.text;
    if (name === 'HZAF' && ts.isObjectLiteralExpression(node.initializer)) {
      const ruleProp = node.initializer.properties.find(
        (p) => ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === 'RULE'
      );
      if (ruleProp) { hzafRule = soul.literal(ruleProp.initializer); hzafHits++; }
    } else if (name === 'YN' && ts.isNewExpression(node.initializer) && node.initializer.arguments?.length === 1) {
      twoHandWeaponTypes = soul.literal(node.initializer.arguments[0]);
      ynHits++;
    } else if (name === 'RE' && ts.isObjectLiteralExpression(node.initializer)) {
      RE = soul.literal(node.initializer);
      reHits++;
    }
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    const left = node.left.getText(soul.ast);
    if (left === 'globalThis.RO_SKCAT') {
      zE = soul.literal(node.right);
      zeHits++;
    }
    const ytMatch = left.match(/^yt\.([a-z0-9_]+)\.(needsShield|weapons)$/);
    if (ytMatch) {
      const [, skillId, prop] = ytMatch;
      const val = soul.literal(node.right);
      if (prop === 'needsShield' && val === true) needsShieldSkills.add(skillId);
      if (prop === 'weapons' && Array.isArray(val)) weaponRestrictedSkills[skillId] = val;
    }
  }
  if (ts.isCallExpression(node)) {
    const fn = node.expression.getText(soul.ast);
    if (fn === 'Ce' && node.arguments.length >= 4 && ts.isStringLiteral(node.arguments[0])) {
      const id = node.arguments[0].text;
      const opt = node.arguments[3];
      if (ts.isObjectLiteralExpression(opt)) {
        const obj = {};
        for (const p of opt.properties) {
          if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && ['type', 'tags'].includes(p.name.text)) {
            obj[p.name.text] = soul.literal(p.initializer);
          }
        }
        ceMeta[id] = obj;
      }
    } else if (fn === '$e' && node.arguments.length >= 3 && ts.isStringLiteral(node.arguments[0])) {
      seSet.add(node.arguments[0].text);
    }
  }
  ts.forEachChild(node, visit);
}
visit(soul.ast);

assert.equal(hzafHits, 1, 'Expected single HZAF declaration');
assert.equal(ynHits, 1, 'Expected single YN declaration');
assert.equal(zeHits, 1, 'Expected single RO_SKCAT assignment');
assert.equal(reHits, 1, 'Expected single RE declaration');
assert.ok(hzafRule && Number.isInteger(hzafRule.HIGH_TIER), 'Missing HZAF.RULE');
assert.ok(Array.isArray(twoHandWeaponTypes) && twoHandWeaponTypes.length === 11, 'Missing YN two-hand weapon list');
assert.ok(zE && RE, 'Missing zE / RE skill metadata');

// TV(t): active skill (registered via $e or Ce), not buff, not control, has physical/magic/hybrid tag
const isDamaging = (id) => {
  const isActive = seSet.has(id) || Object.prototype.hasOwnProperty.call(ceMeta, id);
  const type = ceMeta[id]?.type ?? zE[id];
  const tags = ceMeta[id]?.tags ?? RE[id];
  return (
    isActive &&
    type !== 'buff' &&
    type !== 'control' &&
    Array.isArray(tags) &&
    tags.some((t) => t === 'physical' || t === 'magic' || t === 'hybrid')
  );
};

const skillById = new Map(skillsJson.skills.map((s) => [s.id, s]));
const jobs = [];
const damagingSkillsByJob = {};
const skillNames = {};

for (const job of skillsJson.jobs) {
  jobs.push({
    id: job.id,
    name: job.name,
    rank: job.rank,
    base: job.base,
  });
  const dmg = job.skills.filter(isDamaging);
  damagingSkillsByJob[job.id] = dmg;
  for (const sid of dmg) {
    const sk = skillById.get(sid);
    assert.ok(sk && sk.name, 'Missing skill name for ' + sid);
    skillNames[sid] = sk.name;
  }
}

// Keep only damaging skills in needsShieldSkills / weaponRestrictedSkills (non-damaging like auto_guard are already excluded by TV)
const activeNeedsShield = [...needsShieldSkills].filter(isDamaging).sort();
const activeWeaponRestricted = Object.fromEntries(
  Object.entries(weaponRestrictedSkills)
    .filter(([id]) => isDamaging(id))
    .sort(([a], [b]) => a.localeCompare(b))
);

// Sanity checks
assert.equal(jobs.length, 40);
assert.equal(jobs.filter((j) => j.rank === 3).length, 16);
assert.deepEqual(hzafRule.NO_SKILL, ['frost_diver']);
assert.deepEqual(hzafRule.NO_SHIELD_JOBS, ['archer', 'hunter', 'gunslinger']);
assert.equal(hzafRule.HIGH_TIER, 3);
assert.deepEqual(activeNeedsShield, ['shield_bash', 'shield_boomerang', 'shield_charge']);
assert.deepEqual(activeWeaponRestricted, { holy_smite: ['클럽', '너클', '책'] });

const output = {
  source: {
    date: source.date,
    version: source.version,
    soul: source.soul,
  },
  highTier: hzafRule.HIGH_TIER,
  excludedSkills: hzafRule.NO_SKILL,
  noShieldJobs: hzafRule.NO_SHIELD_JOBS,
  twoHandWeaponTypes,
  needsShieldSkills: activeNeedsShield,
  weaponRestrictedSkills: activeWeaponRestricted,
  reforgeCost: {
    ores: ['鈽鐳礦石（武器優先）', '鈣礦石（防具・飾品優先）'],
    oreCount: 1,
    fee: 11600,
    minPct: 10,
    maxPct: 20,
  },
  jobs,
  damagingSkillsByJob,
  skillNames: Object.fromEntries(Object.entries(skillNames).sort(([a], [b]) => a.localeCompare(b))),
};

fs.writeFileSync(
  path.join(root, 'src/data/hans-skill-affix-rules.json'),
  JSON.stringify(output, null, 2) + '\n'
);

console.log(
  JSON.stringify(
    {
      jobs: jobs.length,
      thirdJobs: jobs.filter((j) => j.rank === 3).length,
      totalDamagingSkills: Object.keys(skillNames).length,
      thirdJobDamagingSkills: jobs
        .filter((j) => j.rank === 3)
        .reduce((sum, j) => sum + damagingSkillsByJob[j.id].length, 0),
      needsShield: activeNeedsShield,
      weaponRestricted: activeWeaponRestricted,
    },
    null,
    2
  )
);
