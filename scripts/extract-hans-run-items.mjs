// 從 HANS soul_linker 客戶端擷取局內寶箱道具（藥水／靈藥／祝福／料理／神格）
// 用法：node scripts/extract-hans-run-items.mjs <soul_linker.js> [out.json]
import fs from 'node:fs';
import crypto from 'node:crypto';

const [src, out = 'src/data/hans-run-items.json'] = process.argv.slice(2);
if (!src) throw new Error('需要 soul_linker 檔案路徑');
const buf = fs.readFileSync(src);
const s = buf.toString('utf8');
const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

const need = (cond, msg) => { if (!cond) throw new Error('解析失敗：' + msg); };
const num = (x) => Number(x.startsWith('.') ? '0' + x : x.startsWith('-.') ? '-0' + x.slice(1) : x);

// 中文名稱（客戶端字典，取第一個含中文的翻譯）
const zh = (k) => {
  const key = JSON.stringify(k) + ':"';
  let i = -1, f = 0;
  while ((i = s.indexOf(key, f)) !== -1) {
    const v = s.slice(i + key.length, s.indexOf('"', i + key.length));
    if (/[\u4e00-\u9fff]/.test(v)) return v;
    f = i + 1;
  }
  return null;
};

// 數值區間常數
const rangeBlockStart = s.indexOf('const Au={');
const rangeBlockEnd = s.indexOf('function zx(', rangeBlockStart);
need(rangeBlockStart > 0 && rangeBlockEnd > rangeBlockStart, '找不到數值區間常數');
const rb = s.slice(rangeBlockStart, rangeBlockEnd);
const ranges = {};
for (const m of rb.matchAll(/(\w+)=\{([^}]*)\}/g)) {
  for (const r of m[2].matchAll(/(\w+):\[([-.\d]+),([-.\d]+)\]/g)) ranges[`${m[1]}.${r[1]}`] = [num(r[2]), num(r[3])];
}
const zG = rb.match(/zG=\[([-.\d]+),([-.\d]+)\]/);
need(zG, 'zG');
ranges.zG = [num(zG[1]), num(zG[2])];
need(/Wi=4[,;]/.test(s) && s.includes('const o=t[0]+(t[1]-t[0])*e/Wi;return a?Math.round(o):o'), '品質換算公式已變');

// 品質
const pp = s.match(/Pp=\[(\{name:"Común".*?)\]\.map/);
need(pp, '品質表');
const tiers = [...pp[1].matchAll(/\{name:"([^"]+)"[^}]*?weight:([.\d]+)\}/g)].map((m, i) => ({ index: i, key: m[1], name: zh(m[1]) ?? m[1], weight: num(m[2]) }));
need(tiers.length === 5, '品質應為 5 級');
need(s.includes('e.weight*il(1+nC().discovery,a)') && s.includes('nC().discovery=e/(1+e)'), '品質權重與尋寶率公式已變');
const Q = tiers.length - 1;

// 屬性對照（wiki 用語）
const STAT = {
  regen5: { label: 'HP 恢復', fmt: 'flat', suffix: ' HP／5 秒' },
  haste: { label: '急速', fmt: 'points' },
  castHaste: { label: '詠唱速度', fmt: 'points' },
  maxHp: { label: '最大 HP', fmt: 'flat' },
  maxHpPct: { label: '最大 HP', fmt: 'pct' },
  armor: { label: '護甲', fmt: 'flat' },
  areaMult: { label: '範圍', fmt: 'pct' },
  pickupRadius: { label: '拾取範圍', fmt: 'flat', suffix: ' 公尺' },
  zenyMult: { label: 'Zeny 獲得', fmt: 'pct' },
  speedMult: { label: '移動速度', fmt: 'pct' },
  reachMult: { label: '近戰距離', fmt: 'pct' },
  damageMult: { label: '傷害', fmt: 'pct' },
  critChance: { label: '暴擊率', fmt: 'pct' },
  critMult: { label: '暴擊傷害', fmt: 'pct' },
  discovery: { label: '尋寶率', fmt: 'pct' },
  dotDmg: { label: '持續傷害（中毒、燃燒、流血）', fmt: 'pct' },
  flee: { label: '閃避', fmt: 'pct' },
  damageReduction: { label: '承受傷害', fmt: 'pct', sign: '-' },
  regenPct5: { label: '每 5 秒恢復最大 HP', fmt: 'pct' },
  lifesteal: { label: '吸血', fmt: 'pct2' },
  doubleChance: { label: '雙重施放機率', fmt: 'pct' },
  expMult: { label: 'EXP 獲得', fmt: 'pct' },
  str: { label: 'STR', fmt: 'flat' }, agi: { label: 'AGI', fmt: 'flat' }, vit: { label: 'VIT', fmt: 'flat' },
  int: { label: 'INT', fmt: 'flat' }, dex: { label: 'DEX', fmt: 'flat' }, luk: { label: 'LUK', fmt: 'flat' },
};
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
// 客戶端有兩種百分比格式：Qe（<10% 一位小數，否則整數）與 Xa→tn（一律一位小數）
const show = (stat, v, xa = false) => {
  const d = STAT[stat];
  need(d, '未對照的屬性 ' + stat);
  const sign = d.sign ?? '+';
  if (d.fmt === 'pct' && xa) return `${sign}${Math.round(v * 1e3) / 10}%`;
  if (d.fmt === 'pct') return `${sign}${round(v * 100, v < 0.1 ? 1 : 0)}%`;
  if (d.fmt === 'pct2') return `${sign}${round(v * 100, 2)}%`;
  if (d.fmt === 'points') return `${sign}${round(v * 100, 1)} 點`;
  return `${sign}${v}${d.suffix ?? ''}`;
};
const tierValues = (range, unit) => tiers.map((t) => { const v = range[0] + (range[1] - range[0]) * t.index / Q; return unit ? Math.round(v) : v; });

// 一般道具
const items = [];
for (const m of s.matchAll(/ht\(\{id:"(\w+)",slot:"(\w+)",name:"([^"]+)",icon:(\d+),range:([\w.]+),unit:(!0|!1),(late:!0,)?apply:\(t,e\)=>(\{[^}]*\}|[^,]+(?:,[^,]+)*?),text:/g)) {
  const [, id, slot, key, icon, rangeKey, unitRaw, late, body] = m;
  const range = ranges[rangeKey];
  need(range, `${id} 區間 ${rangeKey}`);
  const unit = unitRaw === '!0';
  let stats = [...body.matchAll(/t\.(\w+)(\+=|\*=)/g)].map((x) => (x[1] === 'maxHp' && x[2] === '*=' ? 'maxHpPct' : x[1]));
  need(stats.length, `${id} 效果`);
  if (stats.includes('pickupRadius')) need(body.includes('e*LG'), 'pickup 單位');
  const textStart = m.index + m[0].length;
  const textBody = s.slice(textStart, s.indexOf('})', textStart));
  const xa = /^t=>(?:Ta\()?Xa\("(?:dmg|area|reach|moveSpeed)"/.test(textBody);
  need(xa || !/Xa\("(?:dmg|area|reach|moveSpeed)"/.test(textBody), `${id} 文字格式`);
  const vals = tierValues(range, unit);
  items.push({ id, slot, key, name: zh(key) ?? key, icon: Number(icon), img: ['potion', 'elixir', 'blessing'].includes(slot) ? `runitems/${id}.png` : null, late: !!late, range, unit,
    effects: stats.map((stat) => ({ stat, label: STAT[stat]?.label, byTier: vals.map((v) => show(stat, v, xa)) })) });
}
for (const m of s.matchAll(/Nd\("(\w+)",(\d+)\)/g)) {
  const stat = m[1];
  const key = `Plato de ${stat.toUpperCase()}`;
  need(s.includes('slot:"dish",name:`Plato de ${t.toUpperCase()}`,icon:e,range:Au.low,unit:!0'), '料理定義已變');
  const vals = tierValues(ranges['Au.low'], true);
  items.push({ id: `d_${stat}`, slot: 'dish', key, name: zh(key) ?? key, icon: Number(m[2]), img: null, late: false, range: ranges['Au.low'], unit: true,
    effects: [{ stat, label: STAT[stat].label, byTier: vals.map((v) => show(stat, v)) }] });
}

// 神格
const ptStart = s.indexOf(',Pt={');
const ptEnd = s.indexOf('},Bh=', ptStart);
need(ptStart > 0 && ptEnd > ptStart, 'Pt');
const pt = s.slice(ptStart, ptEnd);
const ptKeys = [...pt.matchAll(/[{,](\w+):\{apply:/g)].map((x) => ({ k: x[1], at: x.index }));
const ptMeta = {};
ptKeys.forEach((x, i) => {
  const seg = pt.slice(x.at, ptKeys[i + 1]?.at ?? pt.length);
  const target = seg.match(/apply:\(t,e\)=>t\.(\w+)(\+=|\*=)/);
  ptMeta[x.k] = { stat: target[1] === 'maxHp' ? 'maxHpPct' : target[1], low: seg.includes('low:!0'), share: seg.includes('share:.5') ? 0.5 : null, divided: /e\/100/.test(seg) };
});
need(s.includes('Bh=(t,e)=>t.share?Math.round(e*t.share):t.low?Math.round(e*FG):e') && s.includes('FG=.25'), '神格倍率公式已變');
const qsDef = s.match(/function Qs\(t,e,a,o,s,n=!1\)\{ws\[t\]=\{id:t,slot:"deity",name:e,icon:a,range:\[(\d+),(\d+)\],unit:!0/);
need(qsDef, '神格定義已變');
const dRange = [Number(qsDef[1]), Number(qsDef[2])];
const deityShow = (k, raw) => {
  const meta = ptMeta[k];
  const v = meta.share ? Math.round(raw * meta.share) : meta.low ? Math.round(raw * 0.25) : raw;
  if (meta.stat === 'castHaste') return `+${v} 點`;
  return meta.divided ? `+${v}%` : `+${v}${STAT[meta.stat].suffix ?? ''}`;
};
const deities = [];
for (const m of s.matchAll(/Qs\("(\w+)","([^"]+)",(\d+),Pt\.(\w+),Pt\.(\w+)(,!0)?\)/g)) {
  const [, id, key, icon, a, b, late] = m;
  const vals = tierValues(dRange, true);
  deities.push({ id, slot: 'deity', key, name: zh(key) ?? key, icon: Number(icon), img: null, late: !!late, range: dRange, unit: true,
    effects: [a, b].map((k) => ({ stat: ptMeta[k].stat, label: STAT[ptMeta[k].stat]?.label, byTier: vals.map((v) => deityShow(k, v)) })) });
}

const catBlock = s.match(/const _C=\[(.*?)\];/);
need(catBlock, '類別');
const categories = [...catBlock[1].matchAll(/\{id:"(\w+)",name:"([^"]+)"\}/g)].map((m) => ({ id: m[1], name: zh(m[2]) ?? m[2] }));
need(s.includes('roll(e,a={},o=3,s=[])'), '開箱選項數已變');
need(/const Xx=\.12;/.test(s), '技能神格出現率已變');

const all = [...items, ...deities];
for (const c of categories) need(all.some((x) => x.slot === c.id), '類別無道具 ' + c.id);
const result = {
  source: { file: src.split(/[\\/]/).pop(), sha256 },
  categories: categories.map((c) => ({ ...c, items: all.filter((x) => x.slot === c.id) })),
  tiers: tiers.map(({ index, name, weight }) => ({ index, name, weight })),
  rules: { choicesPerChest: 3, skillDeityChance: 0.12, deityRange: dRange },
};
fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
console.log(`寫入 ${out}：` + result.categories.map((c) => `${c.name} ${c.items.length}`).join('、'));
