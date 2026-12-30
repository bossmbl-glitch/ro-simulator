import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {compareGameVersions,exactRelease,validateReleaseIndex,releaseRows,releaseCardEvidence,releaseChanges,releaseSide,readReleaseBoundary,saveReleaseBoundary,RELEASE_BOUNDARY_KEY} from '../src/game-release-data.ts';
const root='public/data/game-releases/';
const index=validateReleaseIndex(JSON.parse(readFileSync(root+'index.json')));
const cache=new Map();
function readPack(s,kind){
 const p=s.packs[kind];if(cache.has(p.file))return cache.get(p.file);
 const compressed=readFileSync(root+p.file);assert.equal(compressed.length,p.compressedBytes);
 const raw=gunzipSync(compressed);assert.equal(raw.length,p.bytes);assert.equal(createHash('sha256').update(raw).digest('hex'),p.sha256);
 const bundle=JSON.parse(raw);cache.set(p.file,bundle);return bundle;
}
test('explicit HANS reference checkpoints ordered numerically, no guessed missing version or Jerry runtime claim',()=>{
 assert.equal(index.snapshots.length,10);
 assert.equal(index.latestReference,'0.39.0');
 assert.equal(exactRelease(index,'0.40.0'),null);
 assert.equal(exactRelease(index,'0.28.36'),null);
 assert.equal(compareGameVersions('0.28.42','0.33.2'),-1);
 assert.equal(compareGameVersions('0.37.0','0.38.0'),-1);
 assert.equal(releaseSide('0.38.0','0.37.0'),'preview');
 assert.equal(releaseSide('0.37.0','0.37.0'),'through-boundary');
 assert.equal(releaseSide('0.38.0',''),'unassigned');
 assert.ok(index.snapshots.every(s=>s.coverage==='wiki-reference'));
 assert.throws(()=>compareGameVersions('0.28.35','0.28'));
});
test('all frozen packs match SHA-256, source path and version metadata; no arbitrary external asset or executable',()=>{
 const expectedFiles=new Set(['index.json']);
 for(const snapshot of index.snapshots){
  for(const kind of ['catalog','profession','mechanics']){
   const p=snapshot.packs[kind];expectedFiles.add(p.file);
   const bundle=readPack(snapshot,kind);
   assert.deepEqual(Object.keys(bundle).sort(),Object.entries(snapshot.files).filter(([,f])=>f.pack===kind).map(([path])=>path).sort());
  }
  const catalog=readPack(snapshot,'catalog')['public/data/catalog.json'];
  assert.equal(catalog.server,'hans');assert.equal(catalog.schemaVersion,2);
  for(const kind of ['items','cards','stages','monsters'])assert.equal(releaseRows(readPack(snapshot,'catalog'),kind).length,snapshot.counts[kind]);
  assert.equal(releaseRows(readPack(snapshot,'profession'),'skills').length,snapshot.counts.skills);
  assert.equal(releaseRows(readPack(snapshot,'mechanics'),'cardSets').length,snapshot.counts.cardSets);
  assert.equal(releaseRows(readPack(snapshot,'mechanics'),'gearSets').length,snapshot.counts.gearSets);
 }
 assert.deepEqual(readdirSync(root).sort(),[...expectedFiles].sort());
});
test('historical filter uses exact version content, not latest values or zero fallback',()=>{
 const a=exactRelease(index,'0.28.35'),b=exactRelease(index,'0.37.0'),c=exactRelease(index,'0.38.0');
 assert.deepEqual([a.counts.items,a.counts.cards,a.counts.stages,a.counts.monsters],[806,392,33,398]);
 assert.deepEqual([b.counts.items,b.counts.cards,b.counts.stages,b.counts.monsters],[878,482,46,487]);
 assert.deepEqual([c.counts.items,c.counts.cards,c.counts.stages,c.counts.monsters],[878,482,46,487]);
 const old=releaseRows(readPack(a,'catalog'),'items'),future=releaseRows(readPack(b,'catalog'),'items');
 const delta=releaseChanges(old,future);
 assert.ok(delta.some(d=>d.status==='added'&&!old.some(r=>r.id===d.id)));
 assert.equal(delta.filter(d=>d.status==='added').length-delta.filter(d=>d.status==='removed').length,72);
 const cards=releaseChanges(releaseRows(readPack(a,'catalog'),'cards'),releaseRows(readPack(b,'catalog'),'cards'));
 assert.equal(cards.filter(d=>d.status==='added').length-cards.filter(d=>d.status==='removed').length,90);
 assert.ok(cards.some(d=>d.status==='changed'));
 const mechanics=releaseChanges(releaseRows(readPack(b,'mechanics'),'mechanics'),releaseRows(readPack(c,'mechanics'),'mechanics'));
 assert.ok(mechanics.some(d=>d.status==='added'||d.status==='changed'));
});
test('boundary is read-only view preference, cannot use an unverified missing version or alter actual saves',()=>{
 const map=new Map([['ro-simulator:card-loadout:v1','original']]);
 const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
 assert.equal(readReleaseBoundary(storage,index),'');
 assert.equal(saveReleaseBoundary(storage,index,'0.37.0'),true);
 assert.equal(readReleaseBoundary(storage,index),'0.37.0');
 assert.equal(saveReleaseBoundary(storage,index,'0.40.0'),false);
 assert.equal(readReleaseBoundary(storage,index),'0.37.0');
 assert.equal(map.get('ro-simulator:card-loadout:v1'),'original');
 assert.equal(saveReleaseBoundary(storage,index,''),true);
 assert.equal(map.has(RELEASE_BOUNDARY_KEY),false);
});
test('source-only changes do not masquerade as changed ability, changed old record remains explicit',()=>{
 const row=(id,record)=>({id,name:id,path:'public/data/catalog.json',record});
 const a=[row('a',{id:'a',value:5,source:'old'}),row('b',{id:'b',value:3}),row('c',{id:'c',value:6})];
 const b=[row('a',{id:'a',value:5,source:'new'}),row('b',{id:'b',value:7}),row('d',{id:'d',value:9})];
 const diff=releaseChanges(a,b);
 assert.deepEqual(diff.map(r=>[r.id,r.status,r.fields]),[['a','same',[]],['b','changed',['value']],['c','removed',[]],['d','added',[]]]);
 assert.equal(diff.find(r=>r.id==='b').before.record.value,3);
 assert.equal(diff.find(r=>r.id==='b').after.record.value,7);
});

test('card evidence comes from exact snapshot and card id, never inherited from latest',()=>{
 const low=readPack(exactRelease(index,'0.28.35'),'mechanics'),high=readPack(exactRelease(index,'0.38.0'),'mechanics');
 assert.equal(Object.keys(low['src/data/hans-card-abilities.json']).length,101);
 assert.equal(Object.keys(high['src/data/hans-card-abilities.json']).length,170);
 const id=Object.keys(high['src/data/hans-card-abilities.json']).find(k=>!Object.hasOwn(low['src/data/hans-card-abilities.json'],k));
 assert.ok(id);
 assert.equal(releaseCardEvidence(low,id).levels.length,0);
 assert.ok(releaseCardEvidence(high,id).levels.length>0);
});
