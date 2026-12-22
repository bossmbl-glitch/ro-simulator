import test from 'node:test';
import assert from 'node:assert/strict';
import audit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import catalog from '../public/data/catalog.json' with {type:'json'};
import model from '../src/data/hans-card-model.json' with {type:'json'};
import {cardAbilities} from '../src/card-combat-score.ts';
import {chapterSets,cardAbilityDetails,cardAbilityText,HERO_BASE_CARD} from '../src/card-abilities.ts';
import {cardScore} from '../src/laps.ts';
import {entryMatches} from '../src/search.ts';
import {gearRecord} from '../src/equipment-stats.ts';
import {fusionTier} from '../src/card-fusion.ts';
import {equipmentTierOptions} from '../src/tier.ts';

let snapshot=audit.mechanicsLatest;
while(snapshot.version!=='0.28.31')snapshot=snapshot.previous;
const card=id=>catalog.cards.find(c=>c.id===id);
const score=id=>cardScore(card(id),catalog.lapRules,1,'swordsman');
const stages=new Map(catalog.stages.map(s=>[s.id,s]));

test('48 張新卡對應第四、五章關卡與原始註冊，未推定掉率',()=>{
 assert.equal(card(4352).name,'變異的闇●劍士卡片');
 assert.equal(card(4389).name,'電漿卡片');
 const cards=snapshot.cardIds.map(card);
 assert.deepEqual([4,5].map(ch=>cards.filter(c=>model.CHM[c.monsterId]===ch).length),[24,24]);
 assert.equal(cards.filter(c=>fusionTier(c)==='mini').length,26);
 for(const c of cards){
  const [s]=c.sources;
  assert.equal(s.evidence.hash,snapshot.soul.sha256);
  assert.equal(s.monsterId,c.monsterId);
  assert.equal(s.rawRate,undefined);
  assert.ok(s.stageRefs.length&&s.stageRefs.every(r=>stages.get(r.stageId)[r.boss?'bossMonsterIds':'normalMonsterIds'].includes(c.monsterId)));
  if(fusionTier(c)==='mini'){
   assert.ok(cardAbilityDetails[c.id].trigger);
   assert.equal(cardAbilities[c.id].discovery,0);
   assert.equal(entryMatches(c,'尋寶率','all'),false);
  }
 }
});

test('英雄小王卡沿用原卡機制，套裝分數與瘋●代價採用 MX 和 MV2 表',()=>{
 const heroes={4640:4392,4641:4354,4643:4242,4644:4342,4651:4352};
 for(const [hero,base] of Object.entries(heroes)){
  assert.equal(HERO_BASE_CARD[hero],base);
  assert.deepEqual(cardAbilities[hero].levels,cardAbilities[base].levels);
  for(let l=1;l<=22;l++)assert.equal(cardAbilityText(+hero,l),cardAbilityText(base,l));
 }
 assert.deepEqual(Object.keys(heroes).map(id=>score(+id)),[92,98,96,119,122]);
 assert.deepEqual([4205,4248].map(score),[13,23]);
 const mad=chapterSets[7].members;
 for(const id of mad)for(let l=1;l<=22;l++)assert.match(cardAbilityText(id,l),/代價：/);
 for(const table of [model.MX,model.MV2]){
  assert.deepEqual(mad.map(id=>table[id][0]),[4,5,6,6,5,5,4]);
  assert.deepEqual([4205,4248].map(id=>table[id][0]),[1,1]);
 }
 assert.deepEqual(mad.map(score),[69,76,89,68,100,72,87]);
});

test('卡片改造變體依原卡 ID 搜尋套裝',()=>{
 const variant={...card(4352),id:5004352};
 assert.equal(entryMatches(variant,'生體實驗體','all'),true);
 assert.equal(entryMatches(variant,'瘋狂共鳴','all'),false);
});

test('十七組套裝保留替代、配對、必要卡片與戰場限制，名稱可反查',()=>{
 const origSets=chapterSets.slice(0,8);
 assert.deepEqual(origSets.map(s=>s.tiers),[[3,6],[3,5],[3,5],[1,3,5],[4,7],[2,4],[3,4],[3,5,7]]);
 assert.deepEqual(origSets[0].alias,{4352:4346,4675:4351,4676:4349});
 assert.deepEqual(origSets[3].pairs.flat(),origSets[3].members);
 assert.deepEqual(origSets[4].need,{7:4146});
 assert.equal(chapterSets.length,17);
 for(const set of chapterSets){
  assert.match(set.text,/主戰場、世界王、PVP/);
  assert.deepEqual(catalog.cards.filter(c=>entryMatches(c,set.name,'all')).map(c=>c.id),[...set.members].sort((a,b)=>a-b));
 }
});

test('兩章各 17 種武器、兩件披肩與兩雙鞋，核對一般、英雄與節慶掉落',()=>{
 const gear=snapshot.itemIds.map(id=>catalog.items.find(i=>i.id===id));
 for(const chapter of [4,5]){
  const items=gear.filter(i=>i.sources.some(s=>s.stageRefs.some(r=>stages.get(r.stageId).chapter===chapter)));
  assert.deepEqual(['weapon','garment','shoes'].map(slot=>items.filter(i=>i.slot===slot).length),[17,2,2]);
  assert.equal(new Set(items.filter(i=>i.slot==='weapon').map(i=>gearRecord(i).weaponType)).size,17);
  for(const i of items){
   assert.ok(i.baseStats&&gearRecord(i).fixed.length);
   assert.deepEqual(equipmentTierOptions(i,stages,1).map(o=>o.tier),[chapter===4?9:10]);
   assert.ok(i.sources.some(s=>s.detail?.includes('英雄模式')));
   assert.ok(i.sources.some(s=>s.stageRefs.some(r=>/^c[45]f_/.test(r.stageId))));
   const origSources=i.sources.filter(s=>s.stageRefs.every(r=>stages.get(r.stageId).chapter!==60));
   assert.ok(origSources.every(s=>s.rawRate>0&&s.evidence.hash===snapshot.soul.sha256&&s.stageRefs.every(r=>!r.boss)));
  }
 }
});
