import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardEffects,cardMultiplier,cardScore,plusCardScore,gsRepresentativeJob} from '../src/laps.ts';
import {chapter4CardClass,chapter4CardMultiplier,CHAPTER4_LIVE} from '../src/chapter4-live.ts';
import {plusLimit,plusMultiplier} from '../src/card-gs-rules.ts';
import {fusionRow,fusionTier} from '../src/card-fusion.ts';
import {CHAPTER4_ENHANCED,CHAPTER4_ENHANCED_PREVIEW,gearEffectiveTier,gearDifficultyMultiplier,gearVersionKey} from '../src/equipment-difficulty.ts';
import {equipmentVersionOptions} from '../src/tier.ts';
const rules=catalog.lapRules, card=id=>catalog.cards.find(c=>c.id===id);
const classes={normal:[[2.6,3.05,3.5,3.95,4.4,4.85],[7.15,9.3,11.45,13.6,15.75]],mini:[[2.95,3.45,3.95,4.5,5,5.5],[7.9,11.85,15.8,19.75,23.7]],mvp:[[3.25,3.9,4.55,5.2,5.8,6.3],[8.65,14.7,22.05,28.65,34.4]],hidden:[[2.35,2.8,3.25,3.65,4.1,4.55],[6.5,11.05,16.6,21.6,25.9]]};
test('V0.21.0 + 12/10 all 21 Chapter 4 cards use absolute lap and fusion multipliers',()=>{
 const ch4Entries=Object.entries(CHAPTER4_LIVE.cards.classes).filter(([,tier])=>!/^c[45]h_|^c5_/.test(tier));
 assert.equal(ch4Entries.length,21);
 for(const [id,tier] of ch4Entries){
  const c=card(+id);assert.ok(c,id);assert.equal(chapter4CardClass(+id),tier);assert.equal(fusionTier(c),tier);
  assert.deepEqual([1,2,3,4,5,6].map(l=>cardMultiplier(c,rules,l)),classes[tier][0]);
  assert.deepEqual([1,2,3,4,5].map(p=>plusMultiplier(+id,p)),classes[tier][1]);
  for(const scaling of ['melee','magic','ranged']){
   const j=gsRepresentativeJob(rules,scaling);
   const scores=[1,2,3,4,5,6].map(l=>cardScore(c,rules,l,j)).concat(Array.from({length:plusLimit(+id)},(_,i)=>plusCardScore(c,rules,i+1,j)));
   assert.ok(scores.every((v,i)=>Number.isFinite(v)&&(i===0||v>=scores[i-1])),id+' '+scaling);
  }
 }
 assert.equal(chapter4CardMultiplier(4001,1),undefined);assert.equal(cardMultiplier(card(4001),rules,1),1);
});
test('Vesper reported GS and card detail/fusion agree across scaling types',()=>{
 const c=card(4374);assert.deepEqual(cardEffects(c,rules,1),['對頭目與菁英怪傷害 +58.5%','傷害 +32.5%','暴擊率 +13%']);
 for(const scaling of ['melee','magic','ranged']){
  const j=gsRepresentativeJob(rules,scaling);
  assert.deepEqual([1,2,3,4,5,6].map(l=>cardScore(c,rules,l,j)),[160,190,220,249,277,299]);
  assert.equal(plusCardScore(c,rules,5,j),1679);
 }
 assert.deepEqual(fusionRow(c,'bossEliteMult').levels,[113.4,155.7,264.6,396.9,515.7,619.2]);
});
test('Chapter 4 enhanced configuration stays separate from confirmed gear versions',()=>{
 assert.equal(CHAPTER4_ENHANCED.clientEnabled,false);assert.deepEqual(CHAPTER4_ENHANCED.pick,[0,0,0,0,.0025,.005]);
 assert.equal(gearEffectiveTier(CHAPTER4_ENHANCED_PREVIEW),11);assert.equal(gearDifficultyMultiplier(CHAPTER4_ENHANCED_PREVIEW),1.08);
 assert.equal(gearVersionKey(CHAPTER4_ENHANCED_PREVIEW),'c4:10:6');
 const stages=new Map(catalog.stages.map(s=>[s.id,s]));
 for(const i of catalog.items)assert.ok(equipmentVersionOptions(i,stages).every(v=>!v.enhanced));
});
