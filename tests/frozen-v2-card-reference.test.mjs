import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {releaseCardEvidence} from '../src/game-release-data.ts';
import {FROZEN_V2_REFERENCE_IDS,frozenV2CardReference as reference} from '../src/frozen-v2-card-reference.ts';
const s=frozenJerryReference(index),read=k=>JSON.parse(gunzipSync(readFileSync('public/data/game-releases/'+s.packs[k].file)));
test('48 exact ids ×22 stages source the entire numeric operand set from frozen archive only',()=>{
 const c=read('catalog'),m=read('mechanics');let count=0,changes=0,heroes=new Set();
 assert.equal(FROZEN_V2_REFERENCE_IDS.length,48);
 for(const id of FROZEN_V2_REFERENCE_IDS)for(let rank=1;rank<=22;rank++){
  const row=reference(s,c,m,id,rank);assert.equal(row.status,'known',id+':'+rank);
  assert.deepEqual(row.ability.params,releaseCardEvidence(m,String(id)).levels[rank-1]);
  assert.equal(row.referenceOnly,true);assert.equal(row.liveGameVerified,false);count++;
  if(row.paramsChangedFromLegacyAtA5839)changes++;if(row.ability.hero)heroes.add(id);
 }
 assert.equal(count,1056);assert.equal(changes,16);assert.equal(heroes.size,9);
});
test('whole exact id quarantined if any rank missing or incompatible, aliases not borrowed',()=>{
 const c=read('catalog'),m=read('mechanics');
 assert.equal(reference(s,c,m,4023,1).status,'unknown');
 assert.equal(reference(s,c,m,4651,0).status,'unknown');
 const h=structuredClone(m);h['src/data/hans-card-sets.json'].hero['4651']=4147;
 assert.equal(reference(s,c,h,4651,1).status,'unknown');
 const changed=structuredClone(m);changed['src/data/hans-card-abilities.json']['4456'].levels[21].dmg='broken';
 assert.equal(reference(s,c,changed,4456,1).status,'unknown');
 assert.equal(reference({...s,version:'0.39.0'},c,m,4456,1).status,'unknown');
});
