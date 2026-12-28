import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {roleDifficultyReferences} from '../src/role-version-impact.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const items=new Map(catalog.items.map(item=>[item.id,item])),stages=new Map(catalog.stages.map(stage=>[stage.id,stage]));
const known=new Set(['difficulty:5']);
test('saved role exact difficulty references preserve shared equipment and separate weapon plans',()=>{
 const gear={itemId:5170,version:'raid:10:5'};
 const unknown={itemId:5170,version:'raid:98:5'};
 const draft={gearLoadout:{'head-top':gear,main:unknown},weaponPlans:{active:0,stored:[{gearLoadout:{main:gear}}, {gearLoadout:{'head-top':gear,main:gear}},null,{gearLoadout:{main:{itemId:999999,version:'raid:10:5'}}}]}};
 const result=roleDifficultyReferences(draft,items,stages,known);
 assert.deepEqual(result.map(({plan,slot,key,status})=>({plan,slot,key,status})),[
 {plan:null,slot:'head-top',key:'difficulty:5',status:'tracked'},
 {plan:0,slot:'main',key:null,status:'unknown'},
 {plan:1,slot:'main',key:'difficulty:5',status:'tracked'},
 {plan:3,slot:'main',key:null,status:'unknown'}]);
 assert.equal(roleDifficultyReferences(draft,items,stages,new Set())[0].status,'unknown');
 assert.deepEqual(roleDifficultyReferences({},items,stages,known),[]);
 const regular=roleDifficultyReferences({gearLoadout:{main:{itemId:1104,version:'normal:4'}}},items,stages,known);
 assert.equal(regular[0].status,'untracked');assert.equal(regular[0].key,null);
});
