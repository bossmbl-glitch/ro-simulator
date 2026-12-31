import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {buildLookupIndex,findLookupResults} from '../src/site-lookup.ts';

const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const index=buildLookupIndex(catalog,catalogCardVariants(catalog.cards,catalog.lapRules));
const search=(query,kind)=>findLookupResults(index,query,kind);
const params=result=>new URLSearchParams(result.href);

test('site lookup ranks exact names before prefixes and handles HANS aliases and IDs',()=>{
 assert.equal(search('波利')[0].kind,'monster');
 assert.equal(search(' Ｐｏｒｉｎｇ　Ｃａｒｄ ','card')[0].id,'4001');
 assert.equal(search('獸人英雄地獄Ⅳ','card')[0].name,'獸人英雄卡片・地獄Ⅳ');
 assert.equal(search('獸人英雄地獄Ⅳ','card')[0].tradeKey,search('獸人英雄地獄Ⅳ','card')[0].id+':0');
 assert.equal(search('波利','card')[0].tradeKey,'4001:0:6');
 assert.deepEqual(search('#1101','item'),[]);
 assert.equal(search('#1104','item')[0].name,'圓月刀');
 assert.deepEqual(search('  '),[]);
 assert.deepEqual(search('無此搜尋結果測試'),[]);
});

test('site lookup narrows by type and uses existing routes for all four catalog entities',()=>{
 assert.equal(params(search('波利','card')[0]).get('detail'),'card:4001');
 assert.equal(params(search('波利','monster')[0]).get('detail'),'monster:poring');
 assert.equal(params(search('圓月刀','item')[0]).get('detail'),'item:1104');
 assert.ok(!search('長劍','item').some(x=>x.id==='1101'));
 const stage=params(search('普隆德拉原','stage')[0]);
 assert.equal(stage.get('page'),'stages');
 assert.equal(stage.get('ch'),'1');
 assert.equal(stage.get('stage'),'prontera');
});

test('site lookup finds canonical function links from player vocabulary',()=>{
 const links={
  '尋寶率':'?page=combat#discovery',
  '掉寶':'?page=combat#discovery',
  '精煉':'?page=combat#refine',
  '經驗':'?page=combat#experience',
  '經驗計算機':'?page=combat#experience',
  '世界王禮包':'?page=combat#worldboss',
  '套裝':'?page=sets',
  '天賦':'?page=talents',
  '卡片合成':'?page=combat&fusion=1#newsys',
  '副本卡':'?page=cards&mode=stages&raid=all',
  '副本卡合成':'?page=cards&cv=none&rm=0',
  '手續費':'?page=combat#trading',
  '職業平衡':'?page=balance',
  '公告':'?page=notes',
  ' ＧＳ ':'?page=cards&mode=gs',
  '卡片 GS':'?page=cards&mode=gs',
 };
 for(const [query,href] of Object.entries(links)){
  assert.equal(search(query)[0]?.href,href,query);
  assert.equal(findLookupResults([],query,'route')[0]?.href,href,query);
 }
});

test('site lookup keeps entity results and respects entity and function filters',()=>{
 assert.equal(search('卡片')[0].kind,'route');
 assert.ok(search('卡片').some(result=>result.kind==='card'));
 assert.ok(search('卡片','card').every(result=>result.kind==='card'));
 assert.ok(search('卡片','route').every(result=>result.kind==='route'));
 assert.deepEqual(search('掉寶','card'),[]);
});
