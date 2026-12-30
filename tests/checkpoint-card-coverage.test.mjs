import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {checkpointCardCoverage} from '../src/checkpoint-card-coverage.ts';
const s=frozenJerryReference(index),read=k=>JSON.parse(gunzipSync(readFileSync('public/data/game-releases/'+s.packs[k].file)));
test('every exact checkpoint registration has all 22 parameters and descriptions; no silent new runtime',()=>{
 const c=checkpointCardCoverage(s,read('catalog'),read('mechanics'));
 assert.equal(c.rows.length,482);assert.equal(c.rows.filter(x=>x.registered).length,170);
 assert.equal(c.rows.flatMap(x=>x.ranks).length,3740);assert.equal(c.rows.filter(x=>x.added).length,15);
 assert.equal(c.rows.filter(x=>x.catalogStatsChanged).length,12);assert.equal(c.rows.filter(x=>x.parametersChanged).length,8);
 assert.equal(c.groupIds.length,17);assert.ok(c.rows.every(r=>r.checkpointRuntime==='reference-only'&&!r.liveGameVerified));assert.equal(c.rows.find(x=>x.id===4698).ranks.length,22);
});
test('missing, shortened and mismatched exact-ID evidence fails rather than silently omitting a rank',()=>{
 const catalog=read('catalog'),m=read('mechanics');
 delete m['src/data/hans-mvp-descriptions.json'].descriptions['27209'];assert.equal(checkpointCardCoverage(s,catalog,m),null);
 const n=read('mechanics');n['src/data/hans-card-sets.json'].special['4693'].pop();assert.equal(checkpointCardCoverage(s,catalog,n),null);
 assert.equal(checkpointCardCoverage({...s,version:'0.39.0'},catalog,read('mechanics')),null);
});
