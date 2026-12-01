import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {bestRow,canFuse,catchUpLevel,formatFee,formatValue,fusionRow,fusionRows,fusionStats,fusionTier,levelCost,levelMultiplier} from '../src/card-fusion.ts';

const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const card=id=>catalog.cards.find(item=>item.id===id&&!item.raidVariant);

test('cumulative cost from 改⁵ matches the server fusion rules',()=>{
  assert.deepEqual([1,2,3,4,5].map(level=>levelCost(level)),[
    {cards:5,fee:2500000},{cards:15,fee:11000000},{cards:45,fee:37500000},{cards:135,fee:118000000},{cards:405,fee:360500000}
  ]);
  assert.deepEqual(levelCost(0),{cards:1,fee:0});
});

test('plus level multipliers follow the card tier',()=>{
  assert.equal(levelMultiplier('normal',0),3.5);
  assert.equal(levelMultiplier('normal',1),7);
  assert.equal(levelMultiplier('mini',5),21);
  assert.equal(levelMultiplier('mvp',3),17.85);
  assert.equal(levelMultiplier('mvp',5),27.86);
});

test('tiers come from the server lists and non-fusable cards are excluded',()=>{
  assert.equal(fusionTier({id:4123}),'mvp');
  assert.equal(fusionTier({id:4047}),'mini');
  assert.equal(fusionTier({id:4001}),'normal');
  assert.equal(canFuse(card(4144)||{id:4144,effects:[],bonuses:[]}),false);
  assert.equal(canFuse({id:4485,effects:[],bonuses:[]}),false);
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
  assert.equal(formatFee(80000),'8萬');
  assert.equal(formatFee(2500000),'250萬');
  assert.equal(formatFee(11000000),'1100萬');
  assert.equal(formatFee(360500000),'3.605億');
  assert.equal(formatFee(0),'—');
  assert.equal(formatValue(42,true),'+42%');
  assert.equal(formatValue(1.5,false),'+1.5');
});
