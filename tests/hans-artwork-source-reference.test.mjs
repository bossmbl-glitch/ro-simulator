import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import current from '../public/data/catalog.json' with {type:'json'};
import {hansArtworkSourceReference as ref} from '../src/hans-artwork-source-reference.ts';
const pack=index.snapshots.find(s=>s.version==='0.38.0').packs.catalog.file;
const hans=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/game-releases/'+pack,import.meta.url))))['public/data/catalog.json'];
test('all exact registered current and HANS preview artwork metadata resolves with no permission or requests',()=>{
 for(const c of [current,hans]){
  for(const item of c.items){
   const a=ref('item',item);
   assert.ok(a,item.id);
   assert.equal(a.renderAllowed,false);
   assert.equal(a.primary.path,item.image.officialPath);
   assert.equal(a.backup===null,item.image.officialPath===item.icon.officialPath);
  }
  for(const card of c.cards){
   const a=ref('card',card);
   assert.ok(a,card.id);assert.equal(a.renderAllowed,false);assert.equal(a.backup,null);
  }
 }
 const version=ref('item',hans.items.find(x=>x.id===2193));
 assert.match(version.primary.path,/2193_v2_art\.png$/);
 assert.equal(version.primary.availability,'unverified');
 assert.equal(ref('item',hans.items.find(x=>x.id===18691)).primary.availability,'head-200-image-png');
 assert.equal(ref('card',hans.cards.find(x=>x.id===4693)).primary.availability,'head-200-image-png');
 assert.equal(ref('item',hans.items.find(x=>x.id===1152)).backup,null);
});
test('malformed, cross-origin, invented or cross-ID evidence cannot become a candidate',()=>{
 const s=hans.cards.find(x=>x.id===4001);
 for(const officialPath of ['https://example.com/cards/4001.png','cards/4002.png','cards/4001.png?x=1','../cards/4001.png','items/4001.png']){
  assert.equal(ref('card',{...s,image:{...s.image,officialPath}}),null);
 }
 assert.equal(ref('card',{...s,image:{...s.image,assetId:'4002'}}),null);
 assert.equal(ref('card',{...s,image:{...s.image,renderAllowed:true}}),null);
});
