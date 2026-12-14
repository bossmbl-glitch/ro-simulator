import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import gearSets from '../src/data/hans-gear-sets.json' with {type:'json'};
import c5Source from '../docs/HANS_CHAPTER5_SOURCE.json' with {type:'json'};
import cardModel from '../src/data/hans-card-model.json' with {type:'json'};
import {chapter4CardClass,CHAPTER4_LIVE} from '../src/chapter4-live.ts';
import {cardMultiplier,cardScore,plusCardScore,gsRepresentativeJob,stageTierLabel} from '../src/laps.ts';
import {plusLimit,plusMultiplier} from '../src/card-gs-rules.ts';
import {fusionTier,plusMax} from '../src/card-fusion.ts';
import {cardAbilityText,cardSets,cardSetEffect} from '../src/card-abilities.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {fixedEquipmentEffects} from '../src/equipment-stats.ts';
import {CHAPTER5_LOOT,CHAPTER5_ENHANCED,CHAPTER5_ENHANCED_PREVIEW,chapter5LapLootText,chapter5StageMechanics,gearDifficultyMultiplier,gearEffectiveTier,gearSetPieceEligible,gearVersionKey,gearVersionLabel,gearVersionSuffix} from '../src/equipment-difficulty.ts';
import {petData} from '../src/pets.ts';
import {experienceData,estimateExperience,defaultExperienceOptions} from '../src/experience.ts';

const rules=catalog.lapRules;

test('Chapter 5 stages, duo bosses, intruder, monsters, and experience lapCount match V0.25.0',()=>{
 const stages=catalog.stages.filter(s=>s.chapter===5&&!s.season);
 assert.deepEqual(stages.map(s=>s.id),['c5_sograt','c5_anthell','c5_sphinx','c5_rift']);
 for(const stage of stages){
  assert.equal(stage.open,true);
  assert.equal(stage.planned,false);
  assert.deepEqual(stage.lapTiers,[10,10,10,10,10,10]);
  assert.equal(stage.lapGS.length,6);
  assert.equal(stageTierLabel(stage,1),'五章 T10');
  assert.match(chapter5LapLootText(1,stage.id),/掉落 T10/);
  assert.ok(chapter5StageMechanics(stage.id).length>=1);
  const xp=experienceData.stages.find(x=>x.id===stage.id);
  assert.ok(xp,'missing xp stage '+stage.id);
  assert.equal(xp.lapCount?.length,6);
  const est=estimateExperience(xp,1,{...defaultExperienceOptions,baseLevel:95,count:1,events:1});
  assert.ok(est.base>0&&est.job>0);
 }
 // Map monster count multipliers (c5_anthell 0.85, c5_sphinx 0.8) must scale lapCount.
 assert.equal(experienceData.stages.find(x=>x.id==='c5_anthell').lapCount[0],0.85);
 assert.equal(experienceData.stages.find(x=>x.id==='c5_sphinx').lapCount[0],0.8);
 assert.equal(experienceData.stages.find(x=>x.id==='c5_sograt').lapCount[5],0.8749);

 const sphinx=stages.find(s=>s.id==='c5_sphinx');
 assert.deepEqual(sphinx.duoBossIds,['pharaoh','amon_ra']);
 assert.equal(chapter5StageMechanics('c5_sphinx').length,2);
 const rift=stages.find(s=>s.id==='c5_rift');
 assert.deepEqual(rift.duoBossIds,['wounded_morocc','morocc_incarnation_true']);
 assert.equal(rift.intruderBossId,'satan_morocc');
 assert.equal(chapter5StageMechanics('c5_rift').length,2);
 assert.equal(CHAPTER5_LOOT.unlock.stage,'c4_biolab3');
 assert.equal(CHAPTER5_LOOT.unlock.gs,13000);
});

test('Chapter 5 equipment (8 new items), T10・第五章 enhanced preview, and Sand Dynasty set',()=>{
 const byId=new Map(catalog.items.map(i=>[i.id,i]));
 assert.equal(c5Source.itemIds.length,8);
 for(const id of c5Source.itemIds){
  const item=byId.get(id);
  assert.ok(item,'missing item '+id);
  assert.deepEqual(item.bonuses,[]);
  assert.ok(item.sources.some(s=>s.stageRefs.some(r=>r.stageId.startsWith('c5_'))));
  assert.ok(fixedEquipmentEffects(item,{tier:10,raid:false}).length>=1);
 }
 assert.equal(byId.get(5166).name,'人面獅身帽');
 assert.equal(byId.get(13035).name,'沙漠風暴');
 assert.equal(byId.get(1539).name,'黃金之錘');

 assert.equal(CHAPTER5_ENHANCED.multiplier,1.08);
 assert.equal(CHAPTER5_ENHANCED.extraMultiplier,1.3);
 assert.equal(gearEffectiveTier(CHAPTER5_ENHANCED_PREVIEW),11);
 assert.equal(gearDifficultyMultiplier(CHAPTER5_ENHANCED_PREVIEW),1.08);
 assert.equal(gearVersionKey(CHAPTER5_ENHANCED_PREVIEW),'c5:10:6');
 assert.equal(gearVersionLabel(CHAPTER5_ENHANCED_PREVIEW),'T10・第五章（精良品）');
 assert.equal(gearVersionSuffix(CHAPTER5_ENHANCED_PREVIEW),'・T10・第五章');

 const sand=gearSets.sets.find(s=>s.id==='sand_dynasty');
 assert.ok(sand&&sand.needT11===true);
 assert.equal(sand.pieces.length,5);
 for(const group of sand.pieces)for(const piece of group){
  assert.equal(gearSetPieceEligible(sand,piece.id,{tier:10,raid:false}),false);
  assert.equal(gearSetPieceEligible(sand,piece.id,{tier:10,raid:true,difficulty:5}),false);
  assert.equal(gearSetPieceEligible(sand,piece.id,CHAPTER5_ENHANCED_PREVIEW),true);
 }
});

test('Chapter 5 17 cards, c5_* multipliers, 7 MVP abilities, Demon Body set, pets, and V0.25.0 release',()=>{
 const c5Cards=Object.entries(CHAPTER4_LIVE.cards.classes).filter(([,cls])=>cls.startsWith('c5_'));
 assert.equal(c5Cards.length,17);
 const expectedFusion={c5_normal:'normal',c5_mini:'mini',c5_mvp:'mvp',c5_hidden:'hidden'};
 for(const [idStr,cls] of c5Cards){
  const id=Number(idStr);
  const c=catalog.cards.find(x=>x.id===id);
  assert.ok(c,'missing c5 card '+id);
  assert.equal(chapter4CardClass(id),cls);
  assert.equal(fusionTier(c),expectedFusion[cls]);
  assert.equal(plusMax(expectedFusion[cls],id),cls==='c5_mvp'||cls==='c5_hidden'?5:3);
  const mults=CHAPTER4_LIVE.cards.multipliers[cls];
  assert.deepEqual([1,2,3,4,5,6].map(l=>cardMultiplier(c,rules,l)),mults.slice(0,6));
  assert.deepEqual([1,2,3,4,5].map(p=>plusMultiplier(id,p)),mults.slice(7,12));
  for(const scaling of ['melee','magic','ranged']){
   const j=gsRepresentativeJob(rules,scaling);
   const scores=[1,2,3,4,5,6].map(l=>cardScore(c,rules,l,j)).concat(Array.from({length:plusLimit(id)},(_,i)=>plusCardScore(c,rules,i+1,j)));
   assert.ok(scores.every((v,i)=>Number.isFinite(v)&&(i===0||v>=scores[i-1])),id+' '+scaling);
  }
  assert.equal(cardModel.CHM[c.monsterId],5);
 }

 const specialIds=[4121,4146,4148,4236,4989,4990,4991];
 for(const id of specialIds){
  assert.equal(cardAbilities[id].levels.length,22);
  assert.equal(cardAbilities[id].discovery,id===4991?0.05:0.03);
  assert.equal(cardModel.MX[String(id)].length,22);
  assert.equal(cardModel.MV2[String(id)].length,22);
  for(let lv=1;lv<=22;lv++)assert.doesNotMatch(cardAbilityText(id,lv),/undefined|NaN/);
 }
 assert.ok(cardSets.some(s=>s.sealed===4991&&s.partner===4989&&s.name==='魔王之軀'));
 for(let lv=1;lv<=22;lv++)assert.doesNotMatch(cardSetEffect(4991,lv),/undefined|NaN/);
 assert.match(cardSetEffect(4991,1),/30%.+6 隻/);

 // 4 Chapter 5 pets
 for(const pid of ['sandman','vitata','pasana','mutant_dragonoid']){
  const pet=petData.pets.find(p=>p.id===pid);
  assert.ok(pet&&pet.stages.some(s=>s.id.startsWith('c5_')),'missing c5 pet '+pid);
 }

 // V0.25.0 announcement follows the V0.26.0 and V0.25.1 notices
 assert.equal(balance.releases.find(r=>r.version==='0.25.0')?.version,'0.25.0');
 assert.equal(catalog.official.chapter5.main.sha256,c5Source.main.sha256);
});
