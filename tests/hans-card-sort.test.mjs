import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalogCardVariants,rankCardsByGs} from '../src/card-ranking.ts';
import {highestCardVersions,matchesCardQuick,defaultCardQuick} from '../src/card-quick-filters.ts';
import {sortCardRows,effectiveCardSort,parseCardSort} from '../src/card-sort.ts';
import {cardStatValue,cardEffects} from '../src/laps.ts';
import {sortStatsFor} from '../src/search.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const rules=catalog.lapRules,cards=catalogCardVariants(catalog.cards,rules);
const rows=(lap=1,f=defaultCardQuick())=>rankCardsByGs(cards.filter(c=>matchesCardQuick(c,f)),rules,lap,'swordsman').map(r=>({...r,lap,plus:0}));
test('auto sort follows the attribute only when it has a comparable value',()=>{
 assert.equal(effectiveCardSort('auto','all'),'gs');
 assert.equal(effectiveCardSort('auto','boss'),'attr');
 assert.equal(effectiveCardSort('auto','special'),'gs');
 assert.equal(effectiveCardSort('attr-asc','attack'),'gs','攻擊力 has no card value');
 assert.equal(parseCardSort('bogus'),'auto');
 assert.deepEqual(sortStatsFor('hp'),['maxHp']);
 assert.deepEqual(sortStatsFor('damage'),['damageMult']);
 assert.deepEqual(sortStatsFor('armor'),['armor']);
 assert.equal(sortStatsFor('吸血'),null);
});
test('attribute sort uses the value shown on the row, missing values last in both directions',()=>{
 for(const lap of [1,6])for(const attr of ['boss','critChance','hp','cooldown']){
  const stats=sortStatsFor(attr);
  for(const dir of ['attr','attr-asc']){
   const sorted=sortCardRows(rows(lap),dir,attr,rules);
   const values=sorted.map(r=>cardStatValue(r.card,rules,r.lap,r.plus,stats));
   const firstNull=values.indexOf(null);
   const known=firstNull===-1?values:values.slice(0,firstNull);
   if(firstNull!==-1)assert.ok(values.slice(firstNull).every(v=>v===null));
   for(let i=1;i<known.length;i++)assert.ok(dir==='attr'?known[i-1]>=known[i]:known[i-1]<=known[i]);
  }
 }
 const lap6=sortCardRows(rows(6),'attr','critChance',rules)[0];
 const shown=cardEffects(lap6.card,rules,6).find(line=>line.startsWith('暴擊率'));
 assert.equal(Number(shown.match(/[\d.]+/)[0]),Math.round(cardStatValue(lap6.card,rules,6,0,['critChance'])*10000)/100);
});
test('「同卡只留最高 GS」 keeps the highest-GS version even when the list is sorted ascending',()=>{
 const f={...defaultCardQuick(),cardRaidMax:'5'};
 const all=rows(6,f),unique=highestCardVersions(all,rules);
 const asc=sortCardRows(unique,'gs-asc','all',rules);
 assert.equal(asc.length,unique.length);
 for(let i=1;i<asc.length;i++)assert.ok(asc[i-1].score<=asc[i].score);
 const raid=asc.filter(r=>r.card.raidVariant);
 assert.ok(raid.length>0&&raid.every(r=>r.card.raidDifficulty===5),'raid cards collapse to 地獄Ⅳ, their highest GS');
});
