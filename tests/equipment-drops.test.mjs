import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {dropOptions,dropValueFor,dropPatch,gearDropKeys} from '../src/equipment-drops.ts';

test('掉落來源可還原五章與七種副本難度，切換時清除關卡與副本',()=>{
 assert.equal(dropOptions.length,13);
 for(const [value] of dropOptions){
  const patch=dropPatch(value,'raid');
  assert.equal(dropValueFor(patch),value);
  assert.equal(patch.stage,null);
  assert.equal(patch.raid,null);
  assert.equal(patch.source,value.startsWith('rd:')?'raid':'all');
  assert.equal(patch.stageChapter,value.startsWith('ch:')?value.slice(3):'all');
  assert.equal(patch.raidDifficulty,value.startsWith('rd:')?value.slice(3):'all');
 }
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
