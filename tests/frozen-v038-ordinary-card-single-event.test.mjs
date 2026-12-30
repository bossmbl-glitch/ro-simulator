import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {prepareFrozenOrdinarySingleEvent as prepare,ORDINARY_EVENT_SOURCE as src} from '../src/frozen-v038-ordinary-card-single-event.ts';
const load=(name)=>Uint8Array.from(gunzipSync(readFileSync(new URL('../public/data/game-releases/'+name,import.meta.url)))).buffer;
const c=load('catalog-'+src.catalogSha+'.json.gz'),m=load('mechanics-'+src.mechanicsSha+'.json.gz'),reference=await prepare(c,m);
const common={targetId:'explicit-target',confirmedSingleCard:true};
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
const ids=[4023,4019,4072,4074,4089];
test('exact all 110 ranks and source pin, no guessed keys/other card',()=>{
 const mechanics=JSON.parse(new TextDecoder().decode(m));
 for(const id of ids)for(let rankIndex=1;rankIndex<=22;rankIndex++){
  const row=reference.reference(id,rankIndex);
  assert.deepEqual(row.params,mechanics['src/data/hans-card-abilities.json'][id].levels[rankIndex-1]);
  assert.equal(row.description,mechanics['src/data/hans-card-sets.json'].special[id][rankIndex-1]);
 }
 for(const rank of [0,23,1.5,'1'])assert.equal(reference.reference(4023,rank),null);
 assert.equal(reference.reference(4677,1),null);
});
test('D107 1/11/22 exact coefficients for all five single-event references, no second *0.25',()=>{
 const expected={
  4023:[[.0229,.0913],[.1307,.5206],[.161,.6428]],
  4019:[.6124,3.4907,4.3111],4072:[[.2,.0075],[1.14,.0429],[1.408,.0528]],
  4074:[[.8165,.2041],[4.6542,1.1636],[5.7482,1.437]],4089:[1.0206,5.8174,7.1852]};
 [1,11,22].forEach((rankIndex,i)=>{
  const input={...common,rankIndex};
  const wolf=reference.evaluate({...input,id:4023,biteConfirmed:true,prior3sDps:1000,critRateRatio:1.5});
  const [dK,xK]=expected[4023][i];approx(wolf.amount,1000*1.5*dK*(1+1.5*xK));
  const ant=reference.evaluate({...input,id:4019,killConfirmed:true,cooldownReady:true,roll:.1,targetBiteConfirmed:true,averageHit:200});
  approx(ant.amount,200*expected[4019][i]);
  const guard=reference.evaluate({...input,id:4072,receivedHitConfirmed:true,attackerCooldownReady:true,attackerId:common.targetId,reflectionBasisConfirmed:true,reflectedDamageBasis:100,maxHp:1000});
  approx(guard.amount,100*expected[4072][i][0]);approx(guard.shieldAmount,1000*expected[4072][i][1]);
  const stomp=reference.evaluate({...input,id:4074,thresholdConfirmed:true,targetInRadiusConfirmed:true,targetBoss:false,mode:'raid',averageHit:100,maxHpBonusRatio:2});
  approx(stomp.amount,100*expected[4074][i][0]*(1+2*expected[4074][i][1]));assert.deepEqual(stomp.slow,{factor:.5,seconds:2});
  const burrow=reference.evaluate({...input,id:4089,thresholdConfirmed:true,cooldownReady:true,lineHitConfirmed:true,triggeringHit:100});
  approx(burrow.amount,100*expected[4089][i]);
  for(const result of [wolf,ant,guard,stomp,burrow]){assert.equal(result.status,'reference');assert.equal(result.actualDamage,null);assert.equal(result.dps,null);}
 });
});
test('no assumed timing, target count, RNG, stacking or shield basis; exact exclusion and unknown',()=>{
 const i={...common,rankIndex:1};
 const ant={...i,id:4019,killConfirmed:true,cooldownReady:true,roll:.3,targetBiteConfirmed:true,averageHit:100};
 assert.equal(reference.evaluate(ant).status,'excluded');
 assert.equal(reference.evaluate({...ant,roll:.299999}).status,'reference');
 assert.equal(reference.evaluate({...ant,roll:undefined}).status,'unknown');
 assert.equal(reference.evaluate({...ant,roll:.1,killConfirmed:false}).status,'excluded');
 assert.equal(reference.evaluate({...ant,roll:.1,targetBiteConfirmed:false}).status,'excluded');
 const guard={...i,id:4072,receivedHitConfirmed:true,attackerCooldownReady:true,attackerId:common.targetId,reflectionBasisConfirmed:false,reflectedDamageBasis:0,maxHp:1000};
 assert.equal(reference.evaluate(guard).status,'unknown');
 const block=reference.evaluate({...guard,reflectionBasisConfirmed:true});assert.equal(block.amount,0);assert.equal(block.shieldAmount,7.5);
 assert.equal(reference.evaluate({...guard,attackerId:'wrong'}).status,'unknown');
 assert.equal(reference.evaluate({...guard,reflectionBasisConfirmed:true,attackerCooldownReady:false}).status,'excluded');
 const stomp={...i,id:4074,thresholdConfirmed:true,targetInRadiusConfirmed:true,targetBoss:false,mode:'raid',averageHit:100,maxHpBonusRatio:2};
 const normal=reference.evaluate(stomp);
 for(const mode of ['pvp','guild-war','battlefield','world-boss']){const r=reference.evaluate({...stomp,mode});approx(r.amount,normal.amount*.5);assert.equal(r.slow,null);}
 assert.equal(reference.evaluate({...stomp,targetBoss:true}).slow,null);
 assert.equal(reference.evaluate({...stomp,targetInRadiusConfirmed:false}).status,'excluded');
 assert.equal(reference.evaluate({...stomp,mode:'unknown'}).status,'unknown');
 assert.equal(reference.evaluate({...stomp,confirmedSingleCard:false}).status,'unknown');
 const burrow={...i,id:4089,thresholdConfirmed:true,cooldownReady:true,lineHitConfirmed:true,triggeringHit:100};
 assert.equal(reference.evaluate({...burrow,triggeringHit:NaN}).status,'unknown');
 assert.equal(reference.evaluate({...burrow,cooldownReady:false}).status,'excluded');
 assert.equal(reference.evaluate({...burrow,lineHitConfirmed:undefined}).status,'unknown');
 assert.equal(reference.evaluate({...burrow,rankIndex:23}).status,'unknown');
 assert.equal(reference.evaluate({...i,id:4023,biteConfirmed:false,prior3sDps:100,critRateRatio:1}).status,'excluded');
});
test('reject mutated frozen input, no mutable rank evidence injection',async()=>{
 const bad=m.slice(0);new Uint8Array(bad)[0]^=1;
 await assert.rejects(prepare(c,bad),/SHA mismatch/);
 const row=reference.reference(4023,1);assert.throws(()=>{row.params.dK=999;},TypeError);
 assert.equal(reference.reference(4023,1).params.dK,.0229);
});
