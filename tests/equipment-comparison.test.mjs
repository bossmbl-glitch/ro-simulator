import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CURRENT_MODEL,PREVIEW_MODEL,catalogTierRange,catalogDifficultyIdsByTier,itemComparisonOptions,modelDifficulty,compareEquipmentModel,comparisonRelative} from '../src/equipment-comparison.ts';
import {equipmentBaseValues,difficultyAffixValue} from '../src/equipment-stats.ts';
import {GEAR_DIFFICULTIES} from '../src/equipment-difficulty.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const stages=new Map(catalog.stages.map(s=>[s.id,s]));
test('difficulty fields preserve actual source metadata and unresolved preview never falls back',()=>{
 for(const row of GEAR_DIFFICULTIES){
  assert.equal(modelDifficulty(CURRENT_MODEL,row.id).value.multiplier,row.multiplier);
  assert.equal(modelDifficulty(CURRENT_MODEL,row.id).evidence.sourceVersion,'0.20.0');
  assert.equal(modelDifficulty(PREVIEW_MODEL,row.id).status,'unknown');
 }
 assert.equal(modelDifficulty(CURRENT_MODEL,6).status,'missing','Hell V loot source is not a new equipment multiplier');
});
test('tiers come from source data; higher fixture tiers are listed without changing the game clamp',()=>{
 const synthetic={sources:[{sourceTier:13,sourceType:'raid',verificationState:'official',stageRefs:[]}]};
 assert.deepEqual(catalogTierRange([synthetic],new Map()),Array.from({length:13},(_,i)=>i+1));
 assert.deepEqual(catalogTierRange([],new Map()),[]);
});
test('same-item comparison reuses legacy models; missing versions stay separate from unknown previews',()=>{
 const item=catalog.items.find(i=>itemComparisonOptions(i,stages).length);
 const option=itemComparisonOptions(item,stages)[0];
 const result=compareEquipmentModel(item,option,CURRENT_MODEL,0,'str');
 assert.deepEqual(result.values,equipmentBaseValues(item,option,0));
 assert.equal(compareEquipmentModel(item,option,PREVIEW_MODEL,0,'str').status,'unknown');
 assert.equal(compareEquipmentModel(item,undefined,CURRENT_MODEL,0,'str').status,'not-existent');
 const hell=GEAR_DIFFICULTIES.find(d=>d.id===5);
 assert.equal(difficultyAffixValue('str',10,hell).displayValue,'+28');
 // Existing IEEE-754 boundary is 56 (50*1.13 is slightly below 56.5).
 // Preserve the current game-code model until rounding evidence is available.
 assert.equal(difficultyAffixValue('str',10,hell,2).displayValue,'+56');
 assert.equal(difficultyAffixValue('critDmg',10,hell).rawValue,null);
 assert.equal(difficultyAffixValue('critDmg',10,hell,1,.01).rawValue,.253);
});

test('growth chart includes only verified raid difficulty options at the selected tier, not Hell V loot or candidate tiers',()=>{
 const item={sources:[{sourceTier:6,sourceType:'raid',verificationState:'official',stageRefs:[]},{sourceTier:9,sourceType:'raid',verificationState:'candidate',stageRefs:[]},{sourceTier:1,sourceType:'monsterDrop',verificationState:'official',stageRefs:[]}]};
 const byTier=catalogDifficultyIdsByTier([item],new Map());
 assert.deepEqual([...byTier.keys()],[6]);assert.deepEqual([...byTier.get(6)],[1,2,3,4,5]);assert.equal(byTier.has(1),false);assert.equal(byTier.has(9),false);
});
test('A/B comparison reports separate model multipliers and relative change; zero override is not promoted to 1',()=>{
 const item=catalog.items.find(i=>i.id===1104),option={tier:6,raid:true,difficulty:5};
 const known=compareEquipmentModel(item,option,CURRENT_MODEL,0,'str');
 assert.equal(known.wholeMultiplier,1.13);assert.equal(known.extraAffixMultiplier,2.3);
 const zero=compareEquipmentModel(item,option,CURRENT_MODEL,0,'str',0);
 assert.equal(zero.affix,null);assert.deepEqual(zero.values,known.values);
 assert.equal(comparisonRelative(0,5),null);assert.equal(comparisonRelative(null,5),null);assert.ok(Math.abs(comparisonRelative(100,125)-25)<1e-9);
});
