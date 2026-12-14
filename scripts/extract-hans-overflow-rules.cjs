// Static AST extractor for HANS over-cap damage conversion rules (RO_SCAP ovRuntime).
// Verifies SHA-256 of the local gitignored main bundle and never executes upstream JS.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const source = require('../docs/HANS_V20261210_C4F_SOURCE.json');

const mainBuf = fs.readFileSync(path.join(root, 'evidence', source.directory, source.main.file));
assert.equal(createHash('sha256').update(mainBuf).digest('hex'), source.main.sha256, 'SHA mismatch: main');
const mainText = mainBuf.toString('utf8');
const main = inspect(mainText, source.main.file);

let baseConfig = null;
let ovConfig = null;
let hits = 0;

function visit(node) {
  if (ts.isCallExpression(node) && ts.isParenthesizedExpression(node.expression)) {
    const inner = node.expression.expression;
    if (ts.isFunctionExpression(inner) && inner.name?.text === 'ovRuntime') {
      assert.equal(node.arguments.length, 2, 'Expected 2 config arguments to ovRuntime');
      baseConfig = main.literal(node.arguments[0]);
      ovConfig = main.literal(node.arguments[1]);
      hits++;
    }
  }
  ts.forEachChild(node, visit);
}
visit(main.ast);

assert.equal(hits, 1, 'Expected single ovRuntime call in main bundle');
assert.equal(baseConfig.critX, 5);
assert.equal(baseConfig.critPvp, 0.5);
assert.deepEqual(ovConfig.ovDef, { d: 1, p: 1, c: 0.4 });
assert.equal(ovConfig.ovPvp, 0.5);
assert.equal(ovConfig.ovPierce, 0.75);
assert.equal(ovConfig.ovBow, 0.2);
assert.deepEqual(ovConfig.ovDex, { single: 100, area: 150 });
assert.equal(ovConfig.ovKMax, 10);

const output = {
  source: {
    date: source.date,
    version: source.version,
    main: source.main,
  },
  critX: baseConfig.critX,
  critPvp: baseConfig.critPvp,
  defaults: {
    doubleK: ovConfig.ovDef.d,
    pierceK: ovConfig.ovDef.p,
    castHasteK: ovConfig.ovDef.c,
    capPct: 0,
  },
  pvpFactor: ovConfig.ovPvp,
  pierceCap: ovConfig.ovPierce,
  archerBowBonus: ovConfig.ovBow,
  dexThreshold: ovConfig.ovDex,
  maxK: ovConfig.ovKMax,
};

fs.writeFileSync(
  path.join(root, 'src/data/hans-overflow-damage.json'),
  JSON.stringify(output, null, 2) + '\n'
);

console.log(JSON.stringify(output, null, 2));
