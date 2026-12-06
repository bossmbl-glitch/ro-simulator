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
 assert.equal(search('#1101','item')[0].name,'長劍');
 assert.deepEqual(search('  '),[]);
 assert.deepEqual(search('無此搜尋結果測試'),[]);
});

test('site lookup narrows by type and uses existing routes for all four catalog entities',()=>{
 assert.equal(params(search('波利','card')[0]).get('detail'),'card:4001');
 assert.equal(params(search('波利','monster')[0]).get('detail'),'monster:poring');
 assert.equal(params(search('長劍','item')[0]).get('detail'),'item:1101');
 const stage=params(search('普隆德拉原','stage')[0]);
 assert.equal(stage.get('page'),'stages');
 assert.equal(stage.get('ch'),'1');
 assert.equal(stage.get('stage'),'prontera');
});
