import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {replayFrozenV2Events as replay} from '../src/frozen-v2-event-replay.ts';
const s=frozenJerryReference(index),read=k=>JSON.parse(gunzipSync(readFileSync('public/data/game-releases/'+s.packs[k].file)));
const scene={confirmed:true,duration:4,gap:1,targetCount:2,targetsHit:2,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:1000,hits:{primaryNormal:100,primaryCritical:200,otherNormal:100,otherCritical:200}};
test('explicit frozen replay produces traced modeled damage only from configured exact supported card rank',()=>{
 const c=read('catalog'),m=read('mechanics');
 const r=replay(s,c,m,scene,[{slotId:'a',id:4678,rankIndex:1},{slotId:'b',id:4023,rankIndex:1}]);
 assert.equal(r.modelId,'jerry:reference-replay:20261230:0.38.0');assert.equal(r.completeDps,false);assert.equal(r.liveGameVerified,false);
 assert.equal(r.rows.find(x=>x.source==='direct').hits,8);
 assert.ok(r.rows.some(x=>x.source==='ambush'&&x.damage>0));
 assert.equal(r.omissions[0].id,4023);assert.ok(!r.rows.some(x=>x.source==='sandWolves'));
 assert.ok(r.events.every(e=>Number.isFinite(e.amount)));assert.ok(Math.abs(r.events.reduce((a,e)=>a+e.amount,0)/scene.duration-r.allDps)<1e-8);
});
test('unsupported duplicate families are quarantined instead of guessed highest-tier stacking',()=>{
 const c=read('catalog'),m=read('mechanics');
 const r=replay(s,c,m,scene,[{slotId:'a',id:4352,rankIndex:1},{slotId:'b',id:4651,rankIndex:2}]);
 assert.equal(r.omissions.length,2);assert.equal(r.rows.length,1);assert.equal(r.rows[0].source,'direct');
 assert.throws(()=>replay(s,c,m,{...scene,confirmed:false},[]));
 assert.throws(()=>replay(s,c,m,scene,[{slotId:'a',id:4678,rankIndex:1},{slotId:'a',id:4430,rankIndex:1}]));
});
