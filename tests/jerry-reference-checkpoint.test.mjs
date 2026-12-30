import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference,frozenJerryCatalogBundle,JERRY_REFERENCE_CHECKPOINT} from '../src/jerry-reference-checkpoint.ts';
import {releaseSide,releaseRows,releaseCardRows,releaseItemRows} from '../src/game-release-data.ts';
const read=(s,kind)=>JSON.parse(gunzipSync(readFileSync('public/data/game-releases/'+s.packs[kind].file)));
test('pinned December checkpoint stays at 0.38.0 even when HANS latest increases',()=>{
 const s=frozenJerryReference(index);
 assert.equal(s.version,'0.38.0');assert.equal(s.commit,JERRY_REFERENCE_CHECKPOINT.sourceCommit);
 assert.equal(frozenJerryReference({...index,latestReference:'0.39.0'}),s);
 assert.equal(releaseSide('0.39.0',s.version),'preview');assert.equal(releaseSide('0.38.0',s.version),'through-boundary');
 assert.equal(JERRY_REFERENCE_CHECKPOINT.runtimeVerified,false);
 const futureChanged=structuredClone(index);futureChanged.snapshots.find(s=>s.version==='0.39.0').packs.profession.sha256='0'.repeat(64);
 assert.equal(frozenJerryReference(futureChanged)?.version,'0.38.0');
 const changed=structuredClone(index);changed.snapshots.find(s=>s.version==='0.38.0').packs.profession.sha256='0'.repeat(64);
 assert.equal(frozenJerryReference(changed),null);
});
test('checkpoint uses archived complete catalogue and the exact f404 term correction without mutating input',()=>{
 const s=frozenJerryReference(index),catalog=read(s,'catalog'),mechanics=read(s,'mechanics');
 const previous=JSON.stringify(catalog);const result=frozenJerryCatalogBundle(s,catalog,mechanics);
 assert.equal(releaseItemRows(result).length,878);assert.equal(releaseCardRows(result).length,482);
 assert.equal(releaseRows(result,'stages').length,46);assert.equal(releaseRows(result,'monsters').length,487);
 const corrected=releaseCardRows(result).find(c=>c.id==='4065');
 assert.ok(corrected.record.bonuses.some(b=>b.startsWith('中毒、燃燒與出血傷害 +')));
 assert.equal(JSON.stringify(catalog),previous);
 assert.equal(frozenJerryCatalogBundle({...s,commit:'wrong'},catalog,mechanics),null);
});
