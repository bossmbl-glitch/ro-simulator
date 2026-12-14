import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {cappedPlus,cardPlusLimit,plusCardScore} from '../src/laps.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const rules=catalog.lapRules,cards=catalogCardVariants(catalog.cards,rules);
const byId=id=>cards.find(c=>c.id===id);

test('「改⁵＋N 以下」 caps each card at the highest level it can reach',()=>{
  const mini=byId(4198);// 狂暴蟻后卡片，小王最高 ＋3
  assert.equal(cardPlusLimit(mini,rules),3);
  for(const n of [1,2,3])assert.equal(cappedPlus(mini,rules,n,'swordsman',true),n);
  for(const n of [4,5])assert.equal(cappedPlus(mini,rules,n,'swordsman',true),3);
  const mvp=cards.find(c=>!c.raidVariant&&c.bossRank==='mvp'&&cardPlusLimit(c,rules)===5&&c.id!==4144&&plusCardScore(c,rules,5,'swordsman')!==null);
  assert.equal(cappedPlus(mvp,rules,5,'swordsman',true),5);
  assert.equal(cappedPlus(mvp,rules,4,'swordsman',true),4);
});

test('俄塞里斯 ＋3～＋5 use the estimated GS, so the cap reaches ＋5',()=>{
  const osiris=byId(4144);
  assert.equal(cappedPlus(osiris,rules,5,'swordsman',true),5);
  assert.deepEqual([1,2,3,4,5].map(p=>plusCardScore(osiris,rules,p,'swordsman')),[240,330,420,510,600]);
});

test('惡夢以上副本卡沒有 ＋N GS：GS 模式留在原分數',()=>{
  const hard=cards.find(c=>c.raidVariant&&(c.raidDifficulty??0)>0);
  assert.equal(cappedPlus(hard,rules,5,'swordsman',true),0);
  assert.equal(cappedPlus(hard,rules,5,'swordsman',false),cardPlusLimit(hard,rules),'list mode keeps the +N effect preview (試算)');
});
