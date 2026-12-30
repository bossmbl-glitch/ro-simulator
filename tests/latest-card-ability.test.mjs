import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {latestAbilityRank,latestAbilityRankLabel,latestAbilityDisplay,latestPairEffect} from '../src/latest-card-ability.ts';
import {cardSets,chapterSets} from '../src/card-abilities.ts';
const s=frozenJerryReference(index),p=s.packs.mechanics;
const raw=gunzipSync(readFileSync('public/data/game-releases/'+p.file));
assert.equal(createHash('sha256').update(raw).digest('hex'),p.sha256);
const m=JSON.parse(raw),abilities=m['src/data/hans-card-abilities.json'],special=m['src/data/hans-card-sets.json'].special,descriptions=m['src/data/hans-mvp-descriptions.json'].descriptions;
test('all 170 registered cards have 22 exact user-facing descriptions (no reconstructed or alias values)',()=>{
 assert.equal(Object.keys(abilities).length,170);
 let total=0;
 for(const id of Object.keys(abilities))for(let rank=1;rank<=22;rank++){
  const r=latestAbilityDisplay(m,Number(id),rank);
  assert.equal(r.status,'known',`${id} rank ${rank}`);
  assert.equal(r.description,(special[id]??descriptions[id])[rank-1]);total++;
 }
 assert.equal(total,3740);
 assert.match(latestAbilityDisplay(m,4023,22).description,/16\.1%/);
 assert.match(latestAbilityDisplay(m,4705,22).description,/11\.52%/);
 assert.equal(latestAbilityDisplay(m,999999,1).status,'absent');
});
test('ordinary & raid levels are exact; no unsupported +N or Hell V substitution of base stats',()=>{
 const ordinary={raidVariant:false},raid=d=>({raidVariant:true,raidDifficulty:d});
 assert.deepEqual(Array.from({length:6},(_,i)=>latestAbilityRank(ordinary,i+1,0)),[1,2,3,4,5,6]);
 assert.deepEqual(Array.from({length:5},(_,i)=>latestAbilityRank(ordinary,6,i+1)),[8,9,10,11,12]);
 assert.equal(latestAbilityRank(raid(0),1,0),7);
 assert.deepEqual(Array.from({length:5},(_,i)=>latestAbilityRank(raid(0),6,i+1)),[18,19,20,21,22]);
 assert.deepEqual(Array.from({length:6},(_,i)=>latestAbilityRank(raid(i+1),6,0)),[13,14,15,16,17,17]);
 assert.equal(latestAbilityRank(raid(5),6,1),null);
 assert.equal(latestAbilityRank(ordinary,5,1),null);
 assert.equal(latestAbilityRank(ordinary,7,0),null);
 assert.equal(latestAbilityRank(raid(6),6,0),17);
 assert.equal(latestAbilityRankLabel(17,6),'地獄Ⅴ');
 assert.equal(latestAbilityRankLabel(17,5),'地獄Ⅳ');
 assert.equal(latestAbilityDisplay(m,4023,null).status,'unknown');
});
test('pair recipes are complete and use exact rank values; archived chapter groups match existing visible groups',()=>{
 assert.deepEqual(chapterSets,m['src/data/hans-card-sets.json'].sets);
 assert.equal(cardSets.length,10);
 for(const set of cardSets)for(let rank=1;rank<=22;rank++)assert.ok(latestPairEffect(m,set.sealed,rank),`${set.name} rank${rank}`);
 assert.equal(latestPairEffect(m,4490,null),undefined);
 const invalid=structuredClone(m); delete invalid['src/data/hans-card-abilities.json']['4490'].levels[0].setBounce;
 assert.equal(latestPairEffect(invalid,4490,1),undefined);
});
test('missing rank data is not silently substituted',()=>{
 const invalid=structuredClone(m);invalid['src/data/hans-card-sets.json'].special['4023'].pop();
 assert.equal(latestAbilityDisplay(invalid,4023,1).status,'unknown');
 assert.equal(latestAbilityDisplay(invalid,4023,22).status,'unknown');
});
test('latest card ability filters can find all 170 exact cards and leave legacy search unchanged',async()=>{
 const {latestAbilityMeta,latestAbilitySearchLines}=await import('../src/latest-card-ability.ts');
 const {attributeMatches,queryMatches,entryMatches}=await import('../src/search.ts');
 const c=JSON.parse(gunzipSync(readFileSync('public/data/game-releases/'+s.packs.catalog.file)))['public/data/catalog.json'];
 for(const id of Object.keys(abilities)){
  const card=c.cards.find(x=>x.id===Number(id)),meta=latestAbilityMeta(Number(id));
  assert.ok(meta?.trigger,id);
  assert.ok(latestAbilitySearchLines(m,Number(id)).length,id);
  assert.ok(attributeMatches(card,'special',m),id);
  assert.ok(attributeMatches(card,'trigger:'+meta.trigger,m),id);
 }
 const wolf=c.cards.find(c=>c.id===4023);
 assert.ok(queryMatches(wolf,'狼群',m));
 assert.ok(entryMatches(wolf,'狼群','special',m));
 assert.equal(attributeMatches(wolf,'special'),false,'legacy search should be unmodified');
});
