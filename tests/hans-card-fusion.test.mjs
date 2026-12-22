import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {bestRow,canFuse,catchUpLevel,feeMultiplier,feeMultiplierPending,formatFee,scaleFee,formatValue,fusionRow,fusionRows,fusionStats,fusionTier,levelCost,levelMultiplier,plusMax,topValue} from '../src/card-fusion.ts';

const fusion=JSON.parse(readFileSync(new URL('../src/data/hans-card-fusion.json',import.meta.url),'utf8'));
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const card=id=>catalog.cards.find(item=>item.id===id&&!item.raidVariant);

test('Jerry 12/22 cumulative ascension costs for each tier',()=>{
  const levels=[1,2,3,4,5];
  const regular=[{cards:5,fee:1_500_000},{cards:20,fee:8_500_000},{cards:60,fee:29_000_000},
    {cards:120,fee:62_500_000},{cards:240,fee:130_500_000}];
  for(const tier of ['normal','mini','mvp']) assert.deepEqual(levels.map(level=>levelCost(level,tier)),regular);
  assert.deepEqual(levels.map(level=>levelCost(level,'hidden')),[
    {cards:3,fee:1_500_000},{cards:9,fee:7_000_000},{cards:27,fee:24_500_000},
    {cards:81,fee:78_000_000},{cards:243,fee:239_500_000}
  ]);
  assert.deepEqual(levelCost(0,'normal'),{cards:1,fee:0});
});

test('Jerry ascension reaches +5 for all eligible tiers',()=>{
  assert.equal(plusMax(),5);
  const poring=card(4001);
  assert.equal(fusionRow(poring,'critChance').max,5);
  assert.equal(topValue(fusionRow(poring,'critChance')),30.8);
});

test('audited fusion tiers retain the prior entries and include Chapter 4 & 5 client classifications',()=>{
  // 無際篇章 · 其一另加 21 張小王卡、13 張王卡＋1 張世界王卡、5 張隱藏王卡。
  const boundless=new Set(Object.values(fusion.bd1.tiers).flat().concat(fusion.bd1.worldBoss));
  assert.equal(fusion.tiers.mini.length,129+21);
  assert.equal(fusion.tiers.mvp.length,62+14);
  assert.equal(fusion.tiers.mini.filter(id=>!boundless.has(id)).length,129);
  assert.equal(fusion.tiers.mvp.filter(id=>!boundless.has(id)).length,62);
  assert.deepEqual(fusion.tiers.hidden.filter(id=>boundless.has(id)),[4516,4526,27328,27360,300019]);
  assert.deepEqual(fusion.tiers.mini.filter(id=>[4358,4360,4361,4138,4198,4203].includes(id)),[4138,4198,4203,4358,4360,4361]);
  assert.deepEqual(fusion.tiers.mvp.filter(id=>[4121,4146,4148,4236,4357,4359,4363,4365,4367,4374,4403,4989,4990,4992,4994].includes(id)),[4121,4146,4148,4236,4357,4359,4363,4365,4374,4403,4989,4990,4992,4994]);
  assert.deepEqual(fusion.tiers.hidden.filter(id=>!boundless.has(id)),[4367,4485,4487,4488,4490,4991,4993,4995]);
  const all=[...fusion.tiers.mini,...fusion.tiers.mvp,...fusion.tiers.hidden];
  assert.equal(new Set(all).size,all.length);
  assert.deepEqual(fusion.need,{normal:6,mini:5,mvp:3,hidden:3});
  assert.deepEqual(fusion.fees,[50000,100000,200000,400000,600000]);
  assert.deepEqual(fusion.plus.fees,[800000,1000000,1200000,1400000,1500000]);
});

test('plus level multipliers follow the card tier',()=>{
  assert.equal(levelMultiplier('normal',0),3.5);
  assert.equal(levelMultiplier('normal',1),7);
  assert.equal(levelMultiplier('mini',5),21);
  assert.equal(levelMultiplier('mvp',3),17.85);
  assert.equal(levelMultiplier('mvp',5),27.86);
  assert.equal(levelMultiplier('hidden',5),levelMultiplier('mvp',5));
});

test('tiers come from the server lists and non-fusable cards are excluded',()=>{
  assert.equal(fusionTier({id:4123}),'mvp');
  assert.equal(fusionTier({id:4047}),'mini');
  assert.equal(fusionTier({id:4001}),'normal');
  assert.equal(fusionTier({id:4485}),'hidden');
  assert.equal(fusionTier({id:4145}),'mvp');
  assert.equal(fusionTier({id:4533}),'mini');
  assert.equal(canFuse(card(4144)||{id:4144,effects:[],bonuses:[]}),true);
  assert.deepEqual([0,1,2,3,4,5].map(n=>levelMultiplier('mvp',n,4144)),[6,8,10,12,14,16]);
  assert.equal(canFuse({id:94441,effects:[],bonuses:[]}),false);
  assert.equal(canFuse({id:4485,effects:[],bonuses:[]}),true);
  assert.equal(canFuse({id:4001,effects:[],bonuses:[]}),true);
  assert.equal(canFuse({id:4001,raidVariant:true,effects:[],bonuses:[]}),false);
});

test('scaled values multiply the base effect and respect percent units',()=>{
  const poring=card(4001);
  const crit=fusionRow(poring,'critChance');
  assert.equal(crit.percent,true);
  assert.deepEqual(crit.levels,[7,14,18.2,22.4,26.6,30.8]);
  assert.equal(fusionRow(poring,'haste'),null);
  const flat=catalog.cards.find(item=>canFuse(item)&&item.effects.some((effect,index)=>effect.stat==='maxHp'&&!item.bonuses[index].trim().endsWith('%')));
  if(flat)assert.equal(fusionRow(flat,'maxHp').percent,false);
  const snake=fusionRow(card(4330),'castHaste');
  assert.equal(snake.percent,false);
  assert.equal(snake.levels[0],42);
  assert.equal(formatValue(snake.levels[0],snake.percent),'+42');
  const elder=fusionRow(card(4010),'haste');
  assert.equal(elder.percent,false);
  assert.equal(elder.levels[0],17.5);
});

test('attribute list and ranking helpers work on the real catalog',()=>{
  const stats=fusionStats(catalog.cards);
  assert.ok(stats.length>=20);
  assert.equal(stats[0].stat,'boss');
  assert.ok(!stats.some(item=>item.stat==='bossEliteMult'||item.stat==='bossUndeadMult'));
  const rows=fusionRows(catalog.cards,'boss');
  assert.ok(rows.length>=5);
  assert.ok(rows.some(row=>row.note==='含菁英怪')&&rows.some(row=>row.note==='含不死系'));
  const split=fusionRows(catalog.cards,'bossEliteMult').length+fusionRows(catalog.cards,'bossUndeadMult').length;
  assert.equal(rows.length,split);
  assert.ok(rows.every(row=>row.levels.every((value,index,all)=>index===0||value>=all[index-1])));
  const best=bestRow(rows);
  assert.ok(best);
  assert.equal(catchUpLevel([10,20,30],25),2);
  assert.equal(catchUpLevel([10,20,30],31),-1);
});

test('fees and values are formatted compactly',()=>{
  assert.equal(formatFee(80000),'8 萬');
  assert.equal(formatFee(2500000),'250 萬');
  assert.equal(formatFee(11000000),'1,100 萬');
  assert.equal(formatFee(360500000),'3.6 億');
  assert.equal(formatFee(0),'—');
  assert.equal(formatValue(42,true),'+42%');
  assert.equal(formatValue(1.5,false),'+1.5');
});

test('V0.27.0 fusion fee multiplier: 一般 ×0.1 (改⁵→+1 = 8萬), 小王 ×0.2 pending, 王卡／隱藏王 unchanged',()=>{
  assert.deepEqual(fusion.feeMul.pending,['mini']);
  assert.equal(feeMultiplier('normal'),0.1);
  assert.equal(feeMultiplier('mini'),0.2);
  assert.equal(feeMultiplier('mvp'),1);
  assert.equal(feeMultiplier('hidden'),1);
  assert.equal(feeMultiplierPending('mini'),true);
  assert.equal(feeMultiplierPending('normal'),false);
  assert.equal(feeMultiplierPending('mvp'),false);
  assert.equal(scaleFee(800000,'normal'),80000);
  assert.equal(scaleFee(50000,'normal'),5000);
  assert.equal(scaleFee(800000,'mini'),160000);
  assert.equal(scaleFee(800000,'hidden'),800000);
  assert.equal(scaleFee(0,'normal'),0);
  // 與伺服器 feeOf 相同：至少 1
  assert.equal(scaleFee(3,'normal'),1);
});
