import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mainTopics,moreTopics,legacyDestination} from '../src/combat-topics.ts';
import {findLookupResults} from '../src/site-lookup.ts';

test('主要分類、主題順序與更多主題的搜尋連結',()=>{
 assert.deepEqual(mainTopics.map(([label,topics])=>[label,topics.map(([id])=>id)]),[
  ['戰鬥',['timing','cast','formula','overflow','terms']],
  ['掉落與養成',['discovery','boss-card-drop','run-items','pets','abilities','reforge','refine','worldboss']],
 ]);
 assert.equal(moreTopics.length,10);
 assert.deepEqual(moreTopics.at(-1),['experience','經驗值計算']);
 assert.ok(!mainTopics.some(([,topics])=>topics.some(([id])=>id==='experience')));
 for(const [id,label] of moreTopics){
  assert.equal(findLookupResults([],label,'route')[0]?.href,'?page=combat#'+id,label);
 }
});

test('舊網址導向經驗值計算、卡片 GS 與套裝',()=>{
 assert.equal(legacyDestination('experience',''),'?page=combat#experience');
 assert.equal(legacyDestination('combat','#gs'),'?page=cards&mode=gs');
 assert.equal(legacyDestination('combat','#sets'),'?page=sets');
 assert.equal(legacyDestination('combat','#merge'),null);
 assert.equal(legacyDestination('cards','#sets'),null);
});
