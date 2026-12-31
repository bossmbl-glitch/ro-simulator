import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {linkedRoleGearRule,linkedRoleDifficultyChoices} from '../src/role-gear-rules.ts';import {loadoutAffixOptions,loadoutGearVersions,evaluateLoadoutGear} from '../src/loadout-equipment.ts';import {gearVersionKey} from '../src/equipment-difficulty.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};import index from '../public/data/game-releases/index.json' with {type:'json'};
const snapshot=index.snapshots.find(x=>x.version==='0.38.0');const bundle=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/game-releases/'+snapshot.packs.mechanics.file,import.meta.url))));
const item=catalog.items.find(x=>x.id===5166);const known=(v,k)=>linkedRoleDifficultyChoices(item,v,bundle,'dual').flatMap(g=>g.choices).find(x=>x.key===k);
test('role uses the same difficulty table rows and raw affix numbers, without multiplying whole twice',()=>{
 const eight={tier:8,raid:true,difficulty:6,hell5:true},ten={tier:10,raid:true,difficulty:4},boundless={tier:10,raid:false,enhanced:true,enhancedChapter:60};
 assert.equal(linkedRoleGearRule(eight,bundle).whole,1.65);assert.equal(linkedRoleGearRule(eight,bundle).extra,2.3);assert.equal(known(eight,'vit').value,'21');assert.equal(known(ten,'hp').value,'105');assert.equal(known(ten,'str').value,'21');assert.equal(linkedRoleGearRule(ten,bundle).whole,1.11);assert.equal(known(boundless,'armor').value,'5.72');assert.equal(linkedRoleGearRule(boundless,bundle).whole,1.08);
 assert.equal(known(eight,'critDmg'),undefined);assert.deepEqual(linkedRoleDifficultyChoices(item,{tier:8,raid:false},bundle,'dual'),[]);
 assert.equal(loadoutAffixOptions(item,ten,'dual',undefined,undefined,bundle).difficulty.flatMap(x=>x.choices).find(x=>x.key==='hp').value,'105');
});
test('T11 role options use exact shared source coefficients; unavailable extra formula is not guessed',()=>{
 const stages=new Map(catalog.stages.map(s=>[s.id,s]));const versions=loadoutGearVersions(item,stages,bundle,[]);const t11=versions.filter(v=>v.t11);assert.deepEqual(t11.map(gearVersionKey),['gacha:11','gacha:11:6','raid:11:6']);
 assert.deepEqual(t11.map(v=>{const r=linkedRoleGearRule(v,bundle);return [r.whole,r.extra]}),[[2.44,1.3],[1.94,2.7],[1.94,null]]);
 assert.deepEqual(linkedRoleDifficultyChoices(item,t11[0],bundle,'dual'),[]);
 assert.ok(!loadoutGearVersions(item,stages,undefined,[]).some(v=>v.t11));
 const r=evaluateLoadoutGear(item,{itemId:item.id,version:'gacha:11',quality:4,refine:0,stars:0,affixes:[]},stages,'melee','dual',undefined,bundle,[]);assert.equal(r.partial,true);assert.equal(r.gearGs,undefined);
});
