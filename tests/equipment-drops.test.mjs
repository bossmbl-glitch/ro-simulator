import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {dropOptions,dropValueFor,dropPatch,gearDropKeys} from '../src/equipment-drops.ts';

test('掉落來源可還原無際篇章、無際專屬新裝、五章與七種副本難度，切換時清除關卡與副本',()=>{
 assert.equal(dropOptions.length,15);
 assert.deepEqual(dropOptions.map(([value])=>value),['all','ch:60','bd1new','ch:1','ch:2','ch:3','ch:4','ch:5','rd:0','rd:1','rd:2','rd:3','rd:4','rd:5','rd:6']);
 assert.deepEqual(dropOptions.slice(0,3).map(([,label])=>label),['全部來源','無際篇章','無際專屬新裝']);
 for(const previous of ['raid','bd1new']){
  for(const [value] of dropOptions){
   const patch=dropPatch(value,previous);
   assert.equal(dropValueFor(patch),value);
   assert.equal(patch.stage,null);
   assert.equal(patch.raid,null);
   assert.equal(patch.source,value.startsWith('rd:')?'raid':value==='bd1new'?'bd1new':'all');
   assert.equal(patch.stageChapter,value.startsWith('ch:')?value.slice(3):'all');
   assert.equal(patch.raidDifficulty,value.startsWith('rd:')?value.slice(3):'all');
  }
 }
});

test('無際專屬新裝往返後不殘留章節或副本難度',()=>{
 const patch=dropPatch('bd1new','bossDrop');
 assert.deepEqual({source:patch.source,stageChapter:patch.stageChapter,raidDifficulty:patch.raidDifficulty},{source:'bd1new',stageChapter:'all',raidDifficulty:'all'});
 assert.equal(dropValueFor({stageChapter:'all',raidDifficulty:'all',source:'bd1new'}),'bd1new');
 assert.equal(dropPatch('ch:60','bd1new').source,'all');
 assert.equal(dropPatch('all','bd1new').source,'all');
 assert.equal(dropPatch('rd:3','bd1new').source,'raid');
 assert.equal(dropValueFor(dropPatch('all',dropPatch('bd1new','all').source)),'all');
});

test('副本不限難度可切回全部，其他取得方式可搭配章節',()=>{
 const legacy={stageChapter:'all',raidDifficulty:'all',source:'raid'};
 assert.equal(dropValueFor(legacy),'raid');
 assert.equal(dropValueFor({...legacy,source:'all',raidDifficulty:'0'}),'rd:0');
 assert.equal(dropPatch('all','raid').source,'all');
 assert.equal(dropPatch('ch:4','bossDrop').source,'bossDrop');
});

test('主線、節慶分開列出，未確認來源不套用掉落規則',()=>{
 const sources=catalog.items.flatMap(item=>item.sources);
 for(const [stageId,key] of [['c4_biolab3','chapter4'],['c4f_dongzhi','festival4'],['c5_rift','chapter5'],['c5f_frost','festival5']]){
  const source=sources.find(s=>s.sourceType==='monsterDrop'&&s.stageRefs.some(r=>r.stageId===stageId&&r.verified));
  assert.ok(source,stageId);
  assert.ok(gearDropKeys(source).includes(key));
  assert.deepEqual(gearDropKeys({...source,verificationState:'unknown'}),[]);
  assert.deepEqual(gearDropKeys({...source,stageRefs:source.stageRefs.map(r=>({...r,verified:false}))}),[]);
 }
});
