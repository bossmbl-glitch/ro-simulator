import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import current from '../public/data/catalog.json' with {type:'json'};
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {catalogArtworkCandidates as candidates,isPrivateCatalogArtworkEnabled as enabled,CATALOG_ARTWORK_ATTRIBUTION} from '../src/catalog-artwork-display.ts';
const preview=JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/data/game-releases/'+index.snapshots.find(s=>s.version==='0.38.0').packs.catalog.file,import.meta.url))))['public/data/catalog.json'];
const privateEnv={VITE_JERRY_PRIVATE_ARTWORK:'1',VITE_JERRY_PRIVATE_SITE:'1'};
const root='https://ro.hans-webgametw.com/assets/';
test('public or default requests remain disabled unless both private opt-ins are set',()=>{
 for(const env of [{},{VITE_JERRY_PRIVATE_ARTWORK:true},{VITE_JERRY_PRIVATE_ARTWORK:'0'},{VITE_JERRY_PRIVATE_ARTWORK:'1'},{VITE_JERRY_PRIVATE_SITE:'1'},{...privateEnv,VITE_JERRY_PRIVATE_SITE:'0'}]){
  assert.equal(enabled(env),false);assert.deepEqual(candidates('item',current.items[0],env),[]);assert.deepEqual(candidates('card',preview.cards[0],env),[]);
 }
 assert.equal(enabled(privateEnv),true);
});
test('all catalog rows have a candidate and preserve exact source paths, including icon-only and timeout fallback',()=>{
 for(const catalog of [current,preview]){
  for(const item of catalog.items){
   const list=candidates('item',item,privateEnv);
   assert.ok(list.length,item.id);
   assert.ok(list.every(v=>[item.image.officialPath,item.icon.officialPath].some(p=>v.url===root+p)));
   assert.equal(new Set(list.map(v=>v.url)).size,list.length);
  }
  for(const card of catalog.cards){const list=candidates('card',card,privateEnv);assert.equal(list.length,1);assert.deepEqual(list[0],{url:root+card.image.officialPath,className:'card-image'});}
 }
 const find=id=>preview.items.find(v=>v.id===id);
 assert.deepEqual(candidates('item',find(2193),privateEnv),[{url:root+find(2193).icon.officialPath,className:'art-icon-image'}]);
 assert.equal(candidates('item',find(1152),privateEnv).length,1);
 assert.equal(candidates('item',find(1101),privateEnv)[0].className,'art-image');
 assert.equal(candidates('item',find(1101),privateEnv)[1].className,'art-icon-image');
 assert.match(CATALOG_ARTWORK_ATTRIBUTION,/HANS 官方遊戲.*未取得再散布授權/);
});
test('malformed evidence, wrong kind, and no artwork cannot produce a request, but valid icon is usable',()=>{
 const i=preview.items.find(v=>v.id===1101), c=preview.cards[0];
 assert.deepEqual(candidates('item',c,privateEnv),[]);assert.deepEqual(candidates('card',i,privateEnv),[]);assert.deepEqual(candidates('card',null,privateEnv),[]);
 assert.deepEqual(candidates('item',{...i,image:{...i.image,officialPath:'https://evil.example/asset.png'},icon:null},privateEnv),[]);
 assert.deepEqual(candidates('item',{...i,image:{...i.image,officialPath:'items/1111_art.png'}},privateEnv),[{url:root+i.icon.officialPath,className:'art-icon-image'}]);
});
test('component has bounded fallback progression, private gate usage, no tracking or copy',()=>{
 const component=fs.readFileSync(new URL('../src/CatalogOfficialArtwork.tsx',import.meta.url),'utf8'),main=fs.readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
 assert.match(main,/catalogArtworkCandidates\(kind,entity as Equipment\|Card\|null\|undefined,\{VITE_JERRY_PRIVATE_ARTWORK:import\.meta\.env\.VITE_JERRY_PRIVATE_ARTWORK,VITE_JERRY_PRIVATE_SITE:import\.meta\.env\.VITE_JERRY_PRIVATE_SITE\}\)/);
 assert.match(component,/if\(!candidate\)return <>{fallback}<\/>/);
 assert.match(component,/onError=\{\(\)=>setIndex\(i=>i===index\?i\+1:i\)\}/);
 assert.match(component,/loading="lazy" referrerPolicy="no-referrer"/);
 assert.doesNotMatch(component,/\bfetch\(|XMLHttpRequest|localStorage|indexedDB/);
});
