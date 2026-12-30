import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {JERRY_REFERENCE_CHECKPOINT as c,frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {createJerryFrozenEquipmentReference as make} from '../src/jerry-frozen-equipment-reference.ts';
const snapshot=frozenJerryReference(index);
const read=kind=>{const p=snapshot.packs[kind],raw=gunzipSync(readFileSync('public/data/game-releases/'+p.file));assert.equal(createHash('sha256').update(raw).digest('hex'),p.sha256);return JSON.parse(raw);};
const catalog=read('catalog'),mechanics=read('mechanics');const original=JSON.stringify([catalog,mechanics]);const adapter=make(snapshot,catalog,mechanics);
const pieces=adapter.hellSetPieces();
const slotFor=(p,index)=>p.slot==='acc'?(index===4?'acc_left':'acc_right'):p.slot;
const proof=(p,i,extra={})=>({checkpointId:c.id,itemId:p.id,referenceVersionKey:p.referenceVersionKey,physicalSlot:slotFor(p,i),origin:'hell-v-boss-converted',originConfirmed:true,...extra});
const all=id=>pieces.filter(p=>p.setId===id);
const stat=(r,name)=>r.bonuses.find(x=>x.name===name);
test('frozen checkpoint metadata, exact 18 H5 items and no legacy version keys or T11 guess',()=>{
 assert.equal(pieces.length,18);assert.equal(new Set(pieces.map(p=>p.id)).size,18);
 for(const p of pieces){const r=adapter.equipment(p.id);assert.equal(r.versionRows.length,1);const row=r.versionRows[0];assert.match(row.referenceVersionKey,/^jerry-reference-20261230:equipment:\d+:t10-hell-v$/);
  assert.equal(row.difficulty,'hell-v');assert.equal(row.tier,10);assert.equal(row.wholeMultiplier,1.65);assert.equal(row.displayAffixScale,1.13);assert.equal(row.affixMultiplier,2.3);assert.equal(row.actualGs,null);assert.equal(row.dropChance,null);assert.equal(row.actualDamage,null);assert.ok(r.recordedSources.every(s=>s.hell5&&s.tier===10));assert.equal(r.recordedSources.length,8);
  assert.equal(r.source.sourceCommit,c.sourceCommit);assert.equal(r.source.terminologyCommit,c.terminologyCommit);assert.equal(r.source.runtimeVerified,false);
 }
 const oldId=catalog['public/data/catalog.json'].items.find(x=>!pieces.some(p=>p.id===x.id)).id;const old=adapter.equipment(oldId);assert.deepEqual(old.versionRows,[]);assert.match(old.unresolvedReason,/不產生推測版本/);
 assert.equal(adapter.equipment(999999999),null);assert.equal(JSON.stringify([catalog,mechanics]),original);
 assert.deepEqual(adapter.qualityFactors.map(x=>x.factor),[1,1.05,1.1,1.15,1.2]);
 assert.equal(adapter.t11GeneralReference.find(r=>r.name==='T11・地獄Ⅴ').whole,1.94);assert.equal(adapter.t11GeneralReference.find(r=>r.name==='T11・地獄Ⅴ').extraAffix,null);
 assert.equal(adapter.hell5AffixExample().displayPrimary,28);
});
test('each full six-piece set and 2/4/6 threshold; exact sets and cross set cap',()=>{
 for(const id of ['hell_dragon','hell_crimson','hell_abyss']){
  for(const n of [0,1,2,3,4,5,6]){
   const r=adapter.evaluateHellSetSelection(all(id).slice(0,n).map(proof));assert.equal(r.status,'known');assert.equal(r.counts[id],n);assert.equal(r.dps,null);
   assert.equal(stat(r,'傷害').applied,n>=6?18:n>=4?9:0);
  }
 }
 const [d,cr,a]=['hell_dragon','hell_crimson','hell_abyss'].map(all);
 const mixed=[proof(d[0],0),proof(d[1],1),proof(cr[2],2),proof(cr[3],3),proof(a[4],4),proof(a[5],5)];
 const r=adapter.evaluateHellSetSelection(mixed);assert.deepEqual(r.counts,{hell_dragon:2,hell_crimson:2,hell_abyss:2});
 assert.deepEqual([stat(r,'最大 HP').raw,stat(r,'最大 HP').applied,stat(r,'減傷').raw,stat(r,'減傷').applied],[14,10,7,5]);
 assert.equal(r.actualDamage,null);
});
test('refuse ordinary/hell-IV, duplicate slots or item, wrong set slot, unknown provenance, wrong checkpoint',()=>{
 const d=all('hell_dragon'),a=all('hell_abyss');
 for(const bad of [
  [proof(d[0],0,{referenceVersionKey:'raid:10:5'})],[proof(d[0],0,{checkpointId:'hans-future'})],[proof(d[0],0,{originConfirmed:false})],[proof(d[0],0,{origin:'ordinary-drop'})],
  [proof(d[0],0,{physicalSlot:'acc_left'})],[proof(d[0],0),proof(a[0],0)],[proof(d[4],4),proof(d[4],5)],[...d.map(proof),proof(a[0],0)]])assert.equal(adapter.evaluateHellSetSelection(bad).status,'unknown');
 assert.equal(adapter.evaluateHellSetSelection([proof(d[0],0,{origin:'hell-v-set-exchange'})]).status,'known');
 assert.equal(make({...snapshot,version:'0.39.0'},catalog,mechanics),null);
 assert.equal(make({...snapshot,packs:{...snapshot.packs,mechanics:{...snapshot.packs.mechanics,sha256:'0'.repeat(64)}}},catalog,mechanics),null);
 const altered=structuredClone(catalog),items=altered['public/data/catalog.json'].items;items.find(x=>x.id===18691).sources[0].hell5=false;
 assert.equal(make(snapshot,altered,mechanics),null);
});
