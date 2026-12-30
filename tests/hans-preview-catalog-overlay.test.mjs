import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {hansPreviewCatalogOverlay as overlay} from '../src/hans-preview-catalog-overlay.ts';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import current from '../public/data/catalog.json' with {type:'json'};
const snapshot=index.snapshots.find(s=>s.version==='0.38.0');
function pack(kind){
 const p=snapshot.packs[kind],bytes=gunzipSync(readFileSync(new URL('../public/data/game-releases/'+p.file,import.meta.url)));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256);
 return JSON.parse(bytes);
}
const c=pack('catalog'),m=pack('mechanics');
test('latest HANS preview contains exact registered differences and never mutates current JERRY or archived data',()=>{
 const before=JSON.stringify(c),beforeM=JSON.stringify(m),base=JSON.stringify(current);
 const got=overlay(snapshot,c,m);
 assert.ok(got);assert.equal(got.channel,'hans-preview');
 assert.equal(got.catalog.items.length,878);assert.equal(got.catalog.cards.length,482);
 const ci=new Set(current.items.map(x=>x.id)),cc=new Set(current.cards.map(x=>x.id));
 assert.deepEqual(got.catalog.items.filter(x=>!ci.has(x.id)).map(x=>x.id).sort((a,b)=>a-b),[...got.addedEquipmentIds].sort((a,b)=>a-b));
 assert.deepEqual(got.catalog.cards.filter(x=>!cc.has(x.id)).map(x=>x.id).sort((a,b)=>a-b),[...got.addedCardIds].sort((a,b)=>a-b));
 assert.equal(got.card(4698).card.name,'變異晶片卡片');assert.equal(got.addedCardIds.includes(4698),false);assert.equal(got.cardRank(4698,0).description,null);
 const gear=got.equipment(18691);assert.ok(gear.sourceVersions.every(s=>s.sourceTier===10&&s.hell5));assert.ok(gear.setReferences.some(s=>s.id==='hell_dragon'));
 assert.equal(got.card(4705).registeredRankCount,22);
 assert.ok(got.cardRank(4705,5));assert.equal(got.cardRank(4705,22),null);
 assert.ok(got.card(4705).card.bonuses.some(x=>x==='中毒、燃燒與出血傷害 +6%'));
 assert.ok(got.card(4065).card.effects.some(x=>x.stat==='dotDmg'&&x.value===.06));
 assert.equal(got.mechanics['src/data/hans-stat-labels.json'].dotDmg.label,'中毒、燃燒與出血傷害');
 assert.equal(JSON.stringify(c),before);assert.equal(JSON.stringify(m),beforeM);assert.equal(JSON.stringify(current),base);
 assert.equal(Object.isFrozen(got.catalog.cards[0]),true);
 assert.throws(()=>got.catalog.cards[0].bonuses.push('mutate'));
});
test('mismatched or malformed release source is rejected; no automatic catalog fallback',()=>{
 assert.equal(overlay({...snapshot,commit:'wrong'},c,m),null);
 assert.equal(overlay({...snapshot,version:'0.37.0'},c,m),null);
 assert.equal(overlay(snapshot,{'public/data/catalog.json':current},m),null);
 const malformed=structuredClone(c);malformed['public/data/catalog.json'].cards[0].id=malformed['public/data/catalog.json'].cards[1].id;
 assert.equal(overlay(snapshot,malformed,m),null);
 assert.equal(overlay(snapshot,c,{}),null);
});
