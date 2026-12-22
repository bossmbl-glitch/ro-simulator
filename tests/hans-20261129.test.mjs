import test from 'node:test';
import assert from 'node:assert/strict';
import {recyclerSummary,expectedDraws,probabilityAtLeastOne} from '../src/recycler-calculators.ts';
import {tradeFeeEstimate} from '../src/trade-calculators.ts';
import {groupLayers,mergeLevel} from '../src/monster-merge.ts';
import balance from '../public/data/balance.json' with {type:'json'};
import officialMvp from '../src/data/hans-mvp-descriptions.json' with {type:'json'};
import sourceAudit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import bd1Source from '../docs/HANS_BD1_SOURCE.json' with {type:'json'};
import {cardAbilityDetails,cardAbilityText} from '../src/card-abilities.ts';

test('HANS 0.17.3 merge thresholds cap at fifth layer',()=>{
 assert.deepEqual(groupLayers.map(layer=>layer.threshold),[10,100,1000,10000,100000]);
 assert.deepEqual(groupLayers.map(layer=>layer.attackMultiplier),[1.5,2,2.5,3,3.5]);
 assert.equal(mergeLevel(9),undefined);
 assert.equal(mergeLevel(10)?.name,'群聚');
 assert.equal(mergeLevel(10000)?.name,'軍團');
 assert.equal(mergeLevel(100000)?.attackMultiplier,3.5);
 assert.throws(()=>mergeLevel(-1),RangeError);
});
test('recycler daily limits are per lap; probability models remain opt-in',()=>{
 assert.deepEqual([1,2,3,4,5,6].map(l=>recyclerSummary(l).dailyLimit),[20,20,20,20,15,10]);
 assert.throws(()=>recyclerSummary(7),RangeError);
 assert.ok(Math.abs(probabilityAtLeastOne(.1,10)-(1-.9**10))<1e-12);
 assert.equal(probabilityAtLeastOne(.1,10,10),1);
 assert.equal(probabilityAtLeastOne(1,1),1);
 assert.equal(expectedDraws(.05),20);
 assert.throws(()=>probabilityAtLeastOne(0,10),RangeError);
});
test('trading fee derives only from player supplied rate, integer-ceil',()=>{
 assert.deepEqual(tradeFeeEstimate(1000001,.05),{fee:50001,received:950000});
 assert.deepEqual(tradeFeeEstimate(0,.1),{fee:0,received:0});
 assert.throws(()=>tradeFeeEstimate(2000000001,.05),RangeError);
 assert.throws(()=>tradeFeeEstimate(10000,-.1),RangeError);
});
test('new balance records cover the official releases with no fake skill diffs',()=>{
 const from0282=balance.releases.slice(balance.releases.findIndex(r=>r.version==='0.28.2'));
 assert.deepEqual(from0282.slice(0,8).map(r=>r.version),['0.28.2','0.28.1','0.28.0','0.27.1','0.27.0','0.26.0','0.25.1','0.25.0']);
 assert.equal(from0282[8].version,'0.24.0');
 assert.equal(from0282[9].version,'0.23.1');
 assert.equal(from0282[10].version,'0.22.1');
 assert.equal(from0282[11].version,'0.22.0');
 assert.equal(from0282[12].version,'0.21.0');
 assert.deepEqual(from0282.slice(13,28).map(r=>r.version),['0.20.0','0.19.2','0.19.1','0.19.0','0.18.9','0.18.8','0.18.7','0.18.6','0.18.5','0.18.4','0.18.3','0.18.2','0.18.1','0.18.0','0.17.4']);
 assert.ok(from0282.slice(0,2).every(r=>r.changes.length===0&&r.families.length===0));
 assert.ok(from0282.slice(11,26).every(r=>r.changes.length===0&&r.families.length===0));
 assert.ok(from0282.slice(27,31).every(r=>r.changes.length===0&&r.families.length===0));
 const latest=balance.releases.find(r=>r.version==='0.18.0');
 assert.ok(latest.pending.length>=1&&latest.pending.every(item=>typeof item==='string'&&item.length>10));
 assert.ok(latest.families.flatMap(f=>f.jobs).filter(job=>job.layers).length>=30);
});
test('audited 70 MVP/special cards retain all 1540 Chinese descriptions',()=>{
 assert.equal(officialMvp.version,'0.28.42');
 assert.equal(officialMvp.soulSha256,sourceAudit.mechanicsLatest.soul.sha256);
 // 70 張既有王卡／特殊卡＋無際篇章 39 張機制卡（小王機制卡與屬性特殊卡沒有尋寶率）。
 assert.equal(Object.keys(officialMvp.descriptions).length,109);
 const boundless=new Set(bd1Source.cardIds.map(String));
 assert.equal(Object.keys(officialMvp.descriptions).filter(id=>boundless.has(id)).length,39);
 for(const [id,levels] of Object.entries(officialMvp.descriptions)){
  assert.equal(levels.length,22,id);
  if(boundless.has(id))continue;
  for(const content of levels){
   assert.match(content,/尋寶率/);
   assert.doesNotMatch(content,/發現率/);
  }
 }
});
test('140 card ability variants plus Poring openingSkill remain complete',()=>{
 // 101 張既有特殊能力卡＋波利開場技能＋無際篇章 39 張。
 assert.equal(Object.keys(cardAbilityDetails).length,141);
 for(const id of Object.keys(cardAbilityDetails))for(let level=1;level<=22;level++)
  assert.doesNotMatch(cardAbilityText(Number(id),level),/undefined|NaN/);
});
