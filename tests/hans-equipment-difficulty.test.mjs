import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHAPTER4_LOOT,CHAPTER5_ENHANCED_PREVIEW,GEAR_DIFFICULTIES,GEAR_DIFFICULTY_SOURCE,stageEquipmentTiers,gearVersionKey,gearSetPieceEligible} from '../src/equipment-difficulty.ts';
import {equipmentVersionOptions,equipmentMatchesVersion} from '../src/tier.ts';
import {equipmentBaseStats,fixedEquipmentEffects,equipmentAffixPools,difficultyAffixOptions,gearRecord} from '../src/equipment-stats.ts';
import {equipmentBaseGs} from '../src/equipment-gs.ts';
import {equipmentChapterSuffix} from '../src/equipment-name.ts';
const read=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url),'utf8'));
const catalog=read('public/data/catalog.json'),raids=read('src/data/hans-raids.json'),sets=read('src/data/hans-gear-sets.json');
const stages=new Map(catalog.stages.map(s=>[s.id,s])),byId=new Map(catalog.items.map(i=>[i.id,i]));
const c4=s=>s.sourceType==='monsterDrop'&&s.stageRefs.some(r=>CHAPTER4_LOOT.stages.includes(r.stageId));
const normal=tier=>({tier,raid:false}),raid=(tier,difficulty)=>({tier,raid:true,...(difficulty?{difficulty}:{})});
test('C4 V0.21.0 T10 is conditional in laps 2-3 and guaranteed tier in laps 4-6',()=>{
 assert.deepEqual(CHAPTER4_LOOT.loot.map(x=>x.tier),[9,9,9,10,10,10]);
 assert.deepEqual(CHAPTER4_LOOT.loot.map(x=>x.t10?.p??0),[0,.01,.03,0,0,0]);
 assert.deepEqual(CHAPTER4_LOOT.advancedMaterialMultiplier,[8,8.4,8.8,9.2,9.6,10]);
 assert.equal(CHAPTER4_LOOT.fixedStageEquipmentReward,false);
 for(const id of CHAPTER4_LOOT.stages){
  assert.deepEqual(stageEquipmentTiers(stages.get(id),1),[9]);
  for(let lap=2;lap<=3;lap++)assert.deepEqual(stageEquipmentTiers(stages.get(id),lap),[9,10]);
  for(let lap=4;lap<=6;lap++)assert.deepEqual(stageEquipmentTiers(stages.get(id),lap),[10]);
 }
 const items=catalog.items.filter(i=>i.sources.some(c4));
 assert.equal(items.length,231);
 assert.equal(items.flatMap(i=>i.sources.filter(c4).flatMap(s=>s.stageRefs.filter(r=>CHAPTER4_LOOT.stages.includes(r.stageId)))).length,245);
 for(const item of items){
  assert.deepEqual(equipmentVersionOptions(item,stages,1,c4),[normal(9)]);
  assert.deepEqual(equipmentVersionOptions(item,stages,2,c4),[normal(9),normal(10)]);
  assert.deepEqual(equipmentVersionOptions(item,stages,6,c4),[normal(10)]);
  assert.ok(equipmentMatchesVersion(item,stages,'10','all',c4,6));
  assert.ok(!equipmentMatchesVersion(item,stages,'10','all',c4,1));
  assert.ok(!equipmentMatchesVersion(item,stages,'10','5',c4,6));
 }
});
test('all 487 raid pool links expand into six independent difficulty options',()=>{
 assert.deepEqual(GEAR_DIFFICULTIES.map(d=>[d.multiplier,d.affixMultiplier]),[[1.05,.7],[1.07,1.1],[1.09,1.5],[1.11,1.9],[1.13,2.3]]);
 const links=raids.raids.flatMap(r=>r.gear.map(id=>[r.tier,id]));
 assert.equal(links.length,487);
 assert.equal(new Set(links.map(x=>x[1])).size,299);
 for(const [tier,id] of links){
  const item={...(byId.get(id)??{...byId.get(raids.extraItems[id].baseId),id}),sources:[{sourceType:'raid',sourceTier:tier,verificationState:'official',stageRefs:[]}]};
  const options=equipmentVersionOptions(item,stages);
  assert.deepEqual(options,Array.from({length:6},(_,d)=>raid(tier,d)));
  assert.equal(new Set(options.map(gearVersionKey)).size,6);
  for(let d=0;d<=5;d++){
   assert.deepEqual(equipmentVersionOptions(item,stages,undefined,()=>true,String(d)),[raid(tier,d)]);
   assert.ok(!equipmentMatchesVersion(item,stages,String(tier+1),String(d)));
   assert.ok(gearRecord(item));
   assert.ok(Object.values(equipmentBaseGs(item,raid(tier,d),4).values).every(Number.isFinite));
  }
 }
});
test('T9/T10 and hell IV use effective tier, whole-item multiplier and unscaled flat GS',()=>{
 const dagger=byId.get(1202),shoe=byId.get(2426);
 assert.deepEqual(equipmentBaseStats(dagger,normal(9)),['ATK +54']);
 assert.deepEqual(equipmentBaseStats(dagger,normal(10)),['ATK +59']);
 assert.deepEqual(equipmentBaseStats(shoe,normal(9)),['DEF +18']);
 assert.deepEqual(equipmentBaseStats(shoe,normal(10)),['DEF +20']);
 const opt=raid(10,5);
 assert.deepEqual(equipmentBaseStats(shoe,opt),['DEF +24.9']);
 assert.deepEqual(fixedEquipmentEffects(shoe,opt),['傷害減免 +12.43%']);
 assert.ok(equipmentAffixPools(shoe,opt).attributes.includes('STR +12'));
 const affixes=difficultyAffixOptions(shoe,opt),str=affixes.find(x=>x.key==='str');
 assert.equal(str.rawValue,25);assert.equal(str.label,'STR +28');
 assert.equal(affixes.find(x=>x.key==='critDmg').rawValue,null);
 assert.equal(difficultyAffixOptions(shoe,normal(10)).length,0);
 const base=24.9*250*(21/101-20/100),fixed=250*.11,flat=3*11*2;
 assert.equal(equipmentBaseGs(shoe,opt,4).values.melee,Math.round(base+fixed*1.13+flat));
 assert.equal(equipmentBaseGs(shoe,opt,4,{stat:'str',value:25}).values.melee,Math.round(base+(fixed+25*3)*1.13+flat));
});
test('sets use minimum displayed tier and item identity rather than difficulty',()=>{
 assert.equal(sets.sets.length,24);assert.equal(sets.sets.filter(s=>s.tier>=8).length,19);
 assert.deepEqual(sets.sets.filter(s=>s.boundless).map(s=>[s.id,s.needT11]),[['south_sea',true],['b1_lava',true],['b1_marsh',true],['b1_relic',true],['b1_phantom',true]]);
 for(const s of sets.sets.filter(s=>s.tier&&!s.needT11)){
  const id=s.pieces[0][0].id;
  assert.ok(!gearSetPieceEligible(s,id,raid(s.tier-1,5)));
  assert.ok(gearSetPieceEligible(s,id,normal(s.tier)));
  assert.ok(gearSetPieceEligible(s,id,raid(s.tier,5)));
  assert.ok(gearSetPieceEligible(s,id,raid(s.tier+1,5)));
  assert.ok(!gearSetPieceEligible(s,-1,raid(10,5)));
 }
 const sand=sets.sets.find(s=>s.id==='sand_dynasty');
 assert.ok(sand&&sand.needT11);
 assert.ok(!gearSetPieceEligible(sand,5166,normal(10)));
 assert.ok(!gearSetPieceEligible(sand,5166,raid(10,5)));
 assert.ok(!gearSetPieceEligible(sand,5166,{tier:10,raid:false,enhanced:true,enhancedChapter:4}));
 assert.ok(gearSetPieceEligible(sand,5166,CHAPTER5_ENHANCED_PREVIEW));
 assert.equal(equipmentChapterSuffix({itemId:1202,tier:10,chapter4:true},false,false),'・四章T10');
 assert.equal(equipmentChapterSuffix({itemId:1202,tier:10,rg:1,dg:5},false,false),'・副本T10・地獄Ⅳ');
 assert.equal(GEAR_DIFFICULTY_SOURCE.coverage.gearRecords,784);
});
