import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/hans-run-items.json' with {type:'json'};
import updates from '../src/data/wiki-updates.json' with {type:'json'};
import {findLookupResults} from '../src/site-lookup.ts';

const items=data.categories.flatMap(category=>category.items);
const href='?page=combat#run-items';

test('寶箱道具分類與品質權重',()=>{
 assert.deepEqual(data.categories.map(c=>[c.name,c.items.length]),[
  ['藥水',11],['靈藥',10],['祝福',10],['料理',6],['神格',13],
 ]);
 assert.equal(items.length,50);
 assert.deepEqual(data.tiers.map(t=>t.weight),[55,25,13,6.6,1.5]);
 for(const item of items){
  assert.ok(item.effects.length,item.name);
  for(const effect of item.effects)assert.equal(effect.byTier.length,5,item.name);
 }
});

test('藥水與生機之神的品質數值',()=>{
 const values=(name,label)=>items.find(i=>i.name===name).effects.find(e=>e.label===label).byTier;
 assert.equal(values('傷害藥水','傷害')[4],'+40%');
 assert.equal(values('冷卻藥水','急速')[0],'+6 點');
 const regen=values('生機之神','HP 恢復');
 assert.deepEqual([regen[0],regen[4]],['+5 HP／5 秒','+10 HP／5 秒']);
 // 客戶端兩種百分比格式：傷害／範圍／近戰距離／移速一律一位小數，其他 10% 以上取整數
 assert.deepEqual(values('傷害藥水','傷害'),['+18%','+23.5%','+29%','+34.5%','+40%']);
 assert.deepEqual(values('速度藥水','移動速度'),['+10%','+12.5%','+15%','+17.5%','+20%']);
 assert.deepEqual(values('貪欲藥水','Zeny 獲得'),['+10%','+13%','+15%','+18%','+20%']);
 assert.deepEqual(values('廣域祝福','範圍'),['+10%','+13%','+15%','+18%','+20%']);
 assert.deepEqual(values('戰神','暴擊率'),['+3%','+3%','+4%','+5%','+5%']);
});

test('寶箱道具更新與全站搜尋連結',()=>{
 assert.equal(updates[0].date,'2026-12-18');
 assert.equal(updates[0].items[0].href,href);
 for(const {name} of items)assert.ok(findLookupResults([],name).some(r=>r.href===href),name);
});
