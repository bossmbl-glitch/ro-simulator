import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import v0280 from '../docs/HANS_V0280_SOURCE.json' with {type:'json'};
import {cardAbilities} from '../src/card-combat-score.ts';
import {cardAbilityText,cardSets} from '../src/card-abilities.ts';
import {experienceData,defaultExperienceOptions,rankExperience} from '../src/experience.ts';

const stages=catalog.stages.filter(stage=>stage.chapter===4&&!stage.season);
const stageIds=new Set(stages.map(stage=>stage.id));
const fromChapter4=entry=>entry.sources.some(source=>source.stageRefs.some(ref=>stageIds.has(ref.stageId)));

test('Chapter 4 stages, gates, base tiers and bosses are complete and open',()=>{
 assert.deepEqual(stages.map(s=>s.id),['c4_juperos','c4_kiel','c4_biolab','c4_biolab3']);
 assert.deepEqual(stages.map(s=>s.runLengthSeconds),[900,930,960,990]);
 assert.deepEqual(stages.map(s=>s.normalMonsterIds.length),[5,5,6,4]);
 assert.deepEqual(stages.map(s=>s.bossMonsterIds.length),[5,5,5,6]);
 for(const stage of stages){
  assert.deepEqual(stage.lapGS,[[8000,8600,9200,9800,10400,11000],[8150,8750,9400,10000,10600,11200],[8300,8950,9550,10200,10800,11450],[8500,9100,9750,10400,11000,11650]][stages.indexOf(stage)]);
  assert.deepEqual(stage.lapTiers,[9,9,9,10,10,10]);
  assert.equal(stage.open,true);
  assert.equal(stage.planned,false);
  assert.equal(stage.provenance.stage,'official');
 }
 assert.deepEqual(stages[2].duoBossIds,['lord_knight_seyren','assassin_cross_eremes']);
 assert.deepEqual(stages[3].duoBossIds,['high_priest_margaretha','high_wizard_kathryne']);
 assert.equal(stages[3].intruderBossId,'sniper_cecil');
 const ids=new Set(stages.flatMap(s=>[...s.normalMonsterIds,...s.bossMonsterIds]));
 assert.equal(ids.size,41);
 for(const id of ids){
  const monster=catalog.monsters.find(m=>m.id===id);
  assert.ok(monster?.stats?.hp>0,id);
  assert.equal(monster.fieldProvenance.stats,'official');
 }
});

test('Chapter 4 card registrations and equipment drop relationships retain source evidence',()=>{
 const cards=catalog.cards.filter(fromChapter4);
 assert.deepEqual(cards.map(c=>c.id).sort((a,b)=>a-b),[4357,4358,4359,4360,4361,4362,4363,4364,4365,4366,4367,4368,4369,4370,4371,4374,4403]);
 assert.equal(catalog.items.filter(fromChapter4).length,210);
 const links=catalog.items.flatMap(item=>item.sources.flatMap(source=>source.stageRefs.filter(ref=>stageIds.has(ref.stageId))));
 assert.equal(links.length,224);
 for(const stage of stages)assert.equal(links.filter(ref=>ref.stageId===stage.id).length,56);
 for(const entry of [...cards,...catalog.items.filter(fromChapter4)]){
  assert.ok(entry.image);
  for(const source of entry.sources.filter(source=>source.stageRefs.some(ref=>stageIds.has(ref.stageId)))){
   if(v0280.dropMonsters.includes(source.monsterId)&&source.evidence.key?.startsWith('UA:')){assert.equal(source.evidence.hash,v0280.soul.sha256);continue;}
   assert.equal(source.evidence.hash,entry.id===1187?'6460d329dfa7b5c3007ea62ae7b5618b138a8c734175a6a291cad3626cd2cf08':'ecb9f54664575e28940a0b7d8a9da7c8fb245eba7ff275a46d092d9ef058be24');
  }
 }
});

test('Chapter 4 special cards have all 22 levels and the magic bow pair',()=>{
 for(const id of [4357,4359,4363,4365,4367,4374,4403]){
  assert.equal(cardAbilities[id].levels.length,22);
  for(let level=1;level<=22;level++)assert.doesNotMatch(cardAbilityText(id,level),/undefined|NaN/);
 }
 assert.ok(cardSets.some(set=>set.sealed===4367&&set.partner===4365));
});

test('Chapter 4 experience includes open stages with updated thresholds',()=>{
 assert.equal(experienceData.stages.filter(s=>s.id.startsWith('c4_')&&s.pending).length,0);
 const options={...defaultExperienceOptions,maxLap:6,gs:11650};
 const rows=rankExperience(options,'base').filter(row=>stageIds.has(row.stage.id));
 assert.equal(rows.length,24);
 assert.ok(rows.every(row=>Number.isFinite(row.base)));
});
