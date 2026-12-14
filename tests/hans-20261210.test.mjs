import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import catalog from '../public/data/catalog.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import talents from '../public/data/talents.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import update20261210 from '../src/data/hans-20261210.json' with {type:'json'};
import cosmetics from '../src/data/hans-cosmetics.json' with {type:'json'};
import {equipmentUsableBy} from '../src/weapon-filters.ts';
import {EQUIPMENT_JOB_FAMILIES,canonicalEquipmentJob,equipmentJobLabel} from '../src/equipment-jobs.ts';
import {fixedEquipmentEffects} from '../src/equipment-stats.ts';
import {checkBuild,createCareer,decodeCareer,encodeCareer,talentBudget} from '../src/talents.ts';
import {petData,petGsContribution,petMultiplier} from '../src/pets.ts';
import {plusMax,levelCost,levelMultiplier,fusionTier} from '../src/card-fusion.ts';
import {cardAbilityText,cardSets,cardSetEffect} from '../src/card-abilities.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {chapter4CardClass,CHAPTER4_LIVE} from '../src/chapter4-live.ts';
import cardModel from '../src/data/hans-card-model.json' with {type:'json'};
import c4fSource from '../docs/HANS_V20261210_C4F_SOURCE.json' with {type:'json'};
import {plusLimit,plusMultiplier} from '../src/card-gs-rules.ts';
import {isChapter4FestivalStage,chapter4LapLootText,chapter4GearTierText,stageEquipmentTiers} from '../src/equipment-difficulty.ts';
import {experienceData} from '../src/experience.ts';
import {mergeThresholds} from '../src/monster-merge.ts';
import {findLookupResults} from '../src/site-lookup.ts';

test('Super Novice job: 10th equipment family, exact weapon/armor eligibility, 2 skills, and 31-node talent tree',()=>{
 assert.equal(EQUIPMENT_JOB_FAMILIES.length,10);
 assert.equal(canonicalEquipmentJob('super_novice'),'super_novice');
 assert.equal(equipmentJobLabel('super_novice'),'超級初心者');

 // Super Novice can wear 6 base 1st-job armors/accessories and dagger/sword/axe/mace/rod weapons, but NOT bows/guns/katars/books.
 const byId=new Map(catalog.items.map(i=>[i.id,i]));
 assert.equal(equipmentUsableBy(byId.get(1202),'super_novice'),true,'dagger');
 assert.equal(equipmentUsableBy(byId.get(1101),'super_novice'),true,'sword');
 assert.equal(equipmentUsableBy(byId.get(1701),'super_novice'),false,'bow');
 assert.equal(equipmentUsableBy(byId.get(1187),'super_novice'),false,'2h sword Glorious Claymore');
 const bowCount=catalog.items.filter(i=>i.slot==='weapon'&&equipmentUsableBy(i,'super_novice')&&!equipmentUsableBy(i,'swordsman')&&!equipmentUsableBy(i,'mage')&&!equipmentUsableBy(i,'acolyte')&&!equipmentUsableBy(i,'merchant')&&!equipmentUsableBy(i,'thief')).length;
 assert.equal(bowCount,0);

 const snJob=skills.jobs.find(j=>j.id==='super_novice');
 assert.ok(snJob);
 assert.deepEqual(snJob.skills,['sn_limit_break','sn_breakthrough']);

 const snTalent=talents.jobs.find(j=>j.job==='super_novice');
 assert.ok(snTalent);
 assert.equal(snTalent.branches.length,1);
 assert.equal(snTalent.branches[0].name,'無限可能');
 assert.equal(snTalent.branches[0].talents.length,31);
 assert.equal(talentBudget(talents,snTalent),70);
 assert.equal(talents.careerSlots[41],'super_novice');

 // Mutual exclusion on s1a / s1b must apply to Super Novice despite rank 1.
 const s1a=snTalent.branches[0].talents.find(n=>n.path==='s1a');
 const s1b=snTalent.branches[0].talents.find(n=>n.path==='s1b');
 assert.ok(s1a&&s1b);
 assert.match(checkBuild(snTalent,{[s1a.id]:1,[s1b.id]:1},70,5)||'',/路線/);

 // Career share link roundtrips for Super Novice without breaking legacy slot indices.
 const firstNode=snTalent.branches[0].talents.find(n=>n.row===0);
 const career=createCareer(talents,snTalent,{[firstNode.id]:1});
 const token=encodeCareer(talents,career);
 assert.deepEqual(decodeCareer(talents,token),{career,error:null});
 // Unknown careerSlots job throws cleanly instead of emitting invalid bytes.
 assert.throws(()=>encodeCareer({...talents,careerSlots:talents.careerSlots.filter(id=>id!=='super_novice')},career),/careerSlots/);
 // Generalized path mutual exclusion handles arbitrary path prefixes beyond s1/s2.
 const customJob={job:'t',rank:1,branches:[{id:0,name:'b',originalName:'b',talents:[
  {id:'t.0.a',row:0,col:0,name:'A',originalName:'A',maxRank:1,requires:[],icon:null,path:'s3a'},
  {id:'t.0.b',row:0,col:1,name:'B',originalName:'B',maxRank:1,requires:[],icon:null,path:'s3b'},
 ]}]};
 assert.match(checkBuild(customJob,{'t.0.a':1,'t.0.b':1},10,5)||'',/路線/);
});

test('Advanced 3rd Job signature multipliers and transcendent looks match 2026-12-10 client',()=>{
 assert.equal(update20261210.advancedThirdJob.entries.length,15);
 assert.equal(update20261210.advancedThirdJob.transcendentLooks.length,19);
 assert.deepEqual(update20261210.advancedThirdJob.excludedThirdJobs,['guillotine_cross']);
 const rk=update20261210.advancedThirdJob.entries.find(e=>e.jobId==='rune_knight');
 assert.deepEqual(rk.skills,[{id:'bowling_bash',name:'怪物互擊',raid:1.4,expedition:1.6}]);
 const sorc=update20261210.advancedThirdJob.entries.find(e=>e.jobId==='sorcerer');
 assert.equal(sorc.skills.length,3);
 const rel024=balance.releases.find(r=>r.version==='0.24.0');
 assert.ok(rel024);
 assert.equal(rel024.families.flatMap(f=>f.jobs).filter(j=>j.advancedSignature).length,15);
 assert.ok(rel024.families.flatMap(f=>f.jobs).some(j=>j.id==='super_novice'&&j.superNoviceGrowth));
});

test('Chapter 4 festival stages (c4f_dongzhi, c4f_newyear) and T10 sword 1187 are complete and accurate',()=>{
 const fest=catalog.stages.filter(s=>s.id.startsWith('c4f_'));
 assert.deepEqual(fest.map(s=>s.id),['c4f_dongzhi','c4f_newyear']);
 for(const stage of fest){
  assert.equal(stage.chapter,4);
  assert.equal(stage.season,true);
  assert.deepEqual(stage.lapGS,[12750,13650,14650,15600,16500,17500]);
  assert.deepEqual(stage.lapTiers,[9,9,9,10,10,10]);
  assert.equal(isChapter4FestivalStage(stage.id),true);
  assert.doesNotMatch(chapter4LapLootText(5,stage.id),/每件 .* 升為 T10/);
  assert.match(chapter4LapLootText(2,stage.id),/掉落 T9/);
  assert.match(chapter4LapLootText(5,stage.id),/掉落 T10/);
  assert.equal(chapter4GearTierText(stage,2,'all'),'四章節慶 T9');
  assert.equal(chapter4GearTierText(stage,5,'all'),'四章節慶 T10');
  assert.deepEqual(stageEquipmentTiers(stage,2),[9]);
  assert.deepEqual(stageEquipmentTiers(stage,5),[10]);
  assert.ok(experienceData.stages.some(x=>x.id===stage.id));
 }
 assert.equal(isChapter4FestivalStage('c4_biolab3'),false);
 assert.equal(catalog.monsters.filter(m=>m.id.startsWith('c4f_')).length,22);
 assert.equal(catalog.items.filter(i=>i.sources.some(s=>s.stageRefs.some(r=>r.stageId.startsWith('c4f_')))).length,74);
 assert.equal(catalog.cards.filter(c=>c.sources.some(s=>s.stageRefs.some(r=>r.stageId.startsWith('c4f_')))).length,4);

 // Glorious Claymore #1187 replaces #1168 on seyren_windsor.
 const claymore=catalog.items.find(i=>i.id===1187);
 assert.ok(claymore);
 assert.equal(claymore.name,'勇士十字巨劍');
 assert.equal(claymore.baseStats.atk,220);
 assert.deepEqual(fixedEquipmentEffects(claymore,{tier:10,raid:false}),['對頭目與不死系傷害 +30%']);
 assert.ok(claymore.sources.some(s=>s.monsterId==='seyren_windsor'));
 const old1168=catalog.items.find(i=>i.id===1168);
 assert.ok(!old1168.sources.some(s=>s.monsterId==='seyren_windsor'));
});

test('Pet catalog has all 56 pets (4 Ch.4 + 4 Ch.5 + 8 new rare) and exact 3-profile GS calculator',()=>{
 assert.equal(petData.pets.length,56);
 assert.equal(petData.rareEggMultiplier,0.1);
 const rare=petData.pets.filter(p=>p.rare);
 assert.equal(rare.length,8);
 for(const id of ['venatu','constant','laurell_weinder','kathryne_keyron'])
  assert.ok(petData.pets.some(p=>p.id===id),'missing Ch.4 pet '+id);
 const baphoJr=petData.pets.find(p=>p.id==='baphomet_jr');
 assert.ok(baphoJr?.rare);
 const m1=petMultiplier(1,910,false);
 const m5=petMultiplier(6,910,false);
 assert.ok(petGsContribution(baphoJr.effects,m5,'melee')>petGsContribution(baphoJr.effects,m1,'melee'));
 // Ranged pet scaling should weight DEX higher than melee profile.
 const dexPet=[{stat:'dex',value:10}];
 assert.ok(petGsContribution(dexPet,1,'ranged')>petGsContribution(dexPet,1,'melee'));
});

test('Hatii Card 4324 +5 fusion exception preserves mini-boss cost & multiplier while other mini cards stay +3',()=>{
 assert.equal(plusMax('mini',4324),5);
 assert.equal(plusLimit(4324),5);
 assert.equal(plusMax('mini',4047),3);
 assert.equal(plusLimit(4047),3);
 assert.equal(levelMultiplier('mini',4,4324),17.5);
 assert.equal(levelMultiplier('mini',5,4324),21);
 assert.equal(levelCost(4,'mini',4324).cards,625);
 assert.equal(levelCost(4,'mini',4324).fee,26480000);
 assert.equal(levelCost(5,'mini',4324).cards,3125);
 assert.equal(levelCost(5,'mini',4324).fee,132700000);
 assert.equal(levelCost(5,'mini',4047).cards,125);
 assert.equal(plusMultiplier(4324,5),21);
 assert.equal(plusMultiplier(4324,99),21);
 assert.equal(plusMultiplier(4324,0),3.5);
});

test('Cosmetics (35 boss + 11 tower), Ch.4 monster merge thresholds, and lookup routes are registered',()=>{
 assert.equal(cosmetics.bossKillRequirement,200);
 assert.equal(cosmetics.bossAchievements.length,35);
 assert.equal(cosmetics.towerRewards.length,11);
 const sun=cosmetics.towerRewards.find(r=>r.floor===800);
 assert.deepEqual(sun,{floor:800,itemId:19507,itemName:'燦爛太陽',exclusive:true});
 assert.deepEqual(mergeThresholds,{default:{normal:300,perf:150},chapter4:{normal:120,perf:80},chapter5:{normal:120,perf:80}});
 assert.equal(findLookupResults([],'燦爛太陽','route')[0]?.href,'?page=combat#cosmetics');
 assert.equal(findLookupResults([],'無限之塔詛咒','route')[0]?.href,'?page=combat#library');
 assert.equal(findLookupResults([],'稀有寵物','route')[0]?.href,'?page=combat#pets');
 assert.equal(findLookupResults([],'三轉洗鍊','route')[0]?.href,'?page=combat#reforge');
 assert.equal(findLookupResults([],'溢出轉傷害','route')[0]?.href,'?page=combat#overflow');
});

test('Chapter 4 exclusive festival cards (4992-4995) and their two sets match 2026-12-10 18:00 snapshot',()=>{
 const expected=[
  {id:4992,name:'冬至・卡崙卡片',slot:'shoes',monster:'c4f_hatii',stage:'c4f_dongzhi',cls:'mvp',disc:0.03,gsFloor:'mvp'},
  {id:4993,name:'冬至・冰暴騎士卡片',slot:'weapon',monster:'c4f_stormy_knight',stage:'c4f_dongzhi',cls:'hidden',disc:0.05,gsFloor:'normal'},
  {id:4994,name:'新年・豬婆龍卡片',slot:'armor',monster:'c4f_zhu_po_long',stage:'c4f_newyear',cls:'mvp',disc:0.03,gsFloor:'mvp'},
  {id:4995,name:'新年・白素貞卡片',slot:'accessory',monster:'c4f_white_lady',stage:'c4f_newyear',cls:'hidden',disc:0.05,gsFloor:'normal'},
 ];
 for(const spec of expected){
  const c=catalog.cards.find(x=>x.id===spec.id);
  assert.ok(c,'missing card '+spec.id);
  assert.equal(c.name,spec.name);
  assert.equal(c.equipSlot,spec.slot);
  assert.equal(c.monsterId,spec.monster);
  assert.equal(c.gsFloorRank,spec.gsFloor);
  assert.equal(chapter4CardClass(spec.id),spec.cls);
  assert.equal(fusionTier(c),spec.cls);
  assert.equal(plusMax(spec.cls,spec.id),5);
  assert.equal(c.sources[0].stageRefs[0].stageId,spec.stage);
  assert.equal(c.sources[0].stageRefs[0].boss,true);
  assert.equal(cardAbilities[spec.id].discovery,spec.disc);
  assert.equal(cardAbilities[spec.id].levels.length,22);
  for(let lv=1;lv<=22;lv++)assert.doesNotMatch(cardAbilityText(spec.id,lv),/undefined|NaN/);
 }
 assert.ok(cardSets.some(s=>s.sealed===4993&&s.partner===4992&&s.name==='冬至長夜'));
 assert.ok(cardSets.some(s=>s.sealed===4995&&s.partner===4994&&s.name==='龍蛇賀歲'));
 for(let lv=1;lv<=22;lv++){
  assert.doesNotMatch(cardSetEffect(4993,lv),/undefined|NaN/);
  assert.doesNotMatch(cardSetEffect(4995,lv),/undefined|NaN/);
 }
 assert.match(cardSetEffect(4993,1),/4\.26%.+42\.6%.+3\.5 公尺/);
 assert.match(cardSetEffect(4995,1),/15 秒.+15%/);
 for(const spec of expected){
  assert.equal(cardModel.MX[String(spec.id)]?.length,22);
  assert.equal(cardModel.MV2[String(spec.id)]?.length,22);
  assert.equal(cardModel.CHM[spec.monster],undefined);
 }
 assert.deepEqual(CHAPTER4_LIVE.festivalCards.c4f_dongzhi.drawPoolCards,[4992,4993]);
 assert.deepEqual(CHAPTER4_LIVE.festivalCards.c4f_newyear.drawPoolCards,[4994,4995]);
 assert.equal(catalog.official.v20261210c4f.soul.sha256,c4fSource.soul.sha256);
});
