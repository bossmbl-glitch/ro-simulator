import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {fusionTier,jerryHiddenCard,jerryFusionTier,levelCost} from '../src/card-fusion.ts';
import {loadoutCostEstimator,loadoutRecipes} from '../src/loadout-cost.ts';
import {inventoryCardCategories} from '../src/loadout-inventory-categories.ts';
import {RAID_FUSION_PREVIEW,RAID_PLUS_FEES} from '../src/raid-fusion-preview.ts';

const {lapRules:rules}=catalog,stages=new Map(catalog.stages.map(s=>[s.id,s]));
const ordinary=[{cards:5,fee:1_500_000},{cards:20,fee:8_500_000},{cards:60,fee:29_000_000},{cards:120,fee:62_500_000},{cards:240,fee:130_500_000}];
const hidden=[{cards:3,fee:1_500_000},{cards:9,fee:7_000_000},{cards:27,fee:24_500_000},{cards:81,fee:78_000_000},{cards:243,fee:239_500_000}];
const levels=[1,2,3,4,5];

test('ordinary raid plus costs share the Jerry recurrence, with separate difficulty and material-only data',()=>{
 const cards=catalogCardVariants(catalog.cards.filter(c=>[4534,4984].includes(c.id)),rules);
 const options=cardOptions(cards,rules,'guillotine_cross');
 const recipes=loadoutRecipes(options,rules,stages);
 const find=(id,difficulty,plus)=>options.find(o=>o.card.raidVariant&&o.card.id%rules.cardStep===id&&o.card.raidDifficulty===difficulty&&o.plus===plus);
 for(const [id,max,kind] of [[4534,5,'mvp'],[4984,3,'mini']]){
  const base=find(id,0,0),previous=[base,...levels.map(level=>find(id,0,level))];
  for(let level=1;level<=max;level++){
   assert.deepEqual(recipes.find(r=>r.output===previous[level].key),{source:previous[level-1].key,output:previous[level].key,count:[5,4,3,2,2][level-1],fee:[1_500_000,2_500_000,3_500_000,4_500_000,5_500_000][level-1],level,raid:true});
   const result=loadoutCostEstimator({stock:{},recipes,ownedOnly:true},[])([previous[level]]);
   assert.deepEqual(result.missing,[{key:base.key,count:ordinary[level-1].cards}]);
   assert.equal(result.points,ordinary[level-1].fee);
  }
  assert.deepEqual(levels.map(level=>levelCost(level,kind)),ordinary);
  assert.equal(previous[max+1],undefined);
  // Existing difficulty variants keep separate IDs, no +N and no invented ordinary -> nightmare route.
  const nightmare=find(id,1,0),hell=find(id,2,0);
  assert.equal(recipes.find(r=>r.output===nightmare.key),undefined);
  const difficulty=recipes.find(r=>r.output===hell.key);
  assert.equal(difficulty.source,nightmare.key);assert.equal(difficulty.count,kind==='mini'?5:3);
  assert.equal(difficulty.fee,kind==='mini'?20000:100000);assert.equal(find(id,1,1),undefined);
 }
 assert.equal(RAID_FUSION_PREVIEW.mini.levels.length,3);
 assert.deepEqual(RAID_PLUS_FEES,[800000,1000000,1200000,1400000,1500000]); // HANS historical reference preserved.
});

test('explicit source and intruder identity determine Jerry hidden material class without inventing ordinary bosses or mixing variants',()=>{
 const byId=id=>catalog.cards.find(c=>c.id===id);
 // Existing explicitly classified HANS hidden rows, explicit text and structured intruder stage identity.
 for(const id of [4487,4516,4993,4318,4330,4419,4441,4996,4997]){
  const card=byId(id);assert.ok(card,id);assert.equal(jerryHiddenCard(card,stages),true,id);
  assert.equal(jerryFusionTier(card,stages),'hidden',id);
  const opts=cardOptions([card],rules,'guillotine_cross');
  const recipe=loadoutRecipes(opts,rules,stages).find(row=>row.output===id+':2');
  assert.equal(recipe.count,3,id);assert.equal(recipe.fee,2_500_000,id);
  assert.ok(inventoryCardCategories(opts[0],stages,'裝備').kind.includes('隱藏王'),id);
 }
 assert.deepEqual(levels.map(level=>levelCost(level,'hidden')),hidden);
 for(const id of [4001,4147,4988])assert.equal(jerryHiddenCard(byId(id),stages),false,id);
 assert.notEqual(fusionTier(byId(4318)),'hidden'); // Do not alter HANS card-effect class.
 const intruder=byId(4318);
 const fake={...intruder,id:12345,sources:intruder.sources.map(s=>({...s,monsterId:'ordinary_boss'}))};
 assert.equal(jerryHiddenCard(fake,stages),false);
 const badHint={...fake,sources:fake.sources.map(s=>({...s,detail:'隱藏王',verificationState:'candidate'}))};
 assert.equal(jerryHiddenCard(badHint,stages),false);
 const raidVariant={...intruder,raidVariant:true,raidDifficulty:0};
 assert.equal(jerryHiddenCard(raidVariant,stages),false);
});
