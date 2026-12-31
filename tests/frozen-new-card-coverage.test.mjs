import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference,frozenJerryCatalogBundle,JERRY_REFERENCE_CHECKPOINT as checkpoint} from '../src/jerry-reference-checkpoint.ts';
import {releaseCardEvidence} from '../src/game-release-data.ts';
import {effectRegistryStatus} from '../src/effect-v3-coverage-registry.ts';
import {FROZEN_NEW_CARD_IDS,frozenNewCardRoleSources,frozenNewCardOperation} from '../src/frozen-new-card-coverage.ts';
import {createLatestRoleCardOptions} from '../src/latest-role-card-options.ts';
import {bindFrozenRoleCardSourcesFromTable} from '../src/shared-current-card-source-binding.ts';
const snapshot=frozenJerryReference(index),read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),snapshot.packs[k].sha256);return JSON.parse(raw)};
const bundle=frozenJerryCatalogBundle(snapshot,read('catalog'),read('mechanics'));
const source={version:checkpoint.version,mechanicsSha:checkpoint.mechanicsSha,terminologyCommit:checkpoint.terminologyCommit};
const row=(id,rank,slot=String(id)+':'+rank)=>{const e=releaseCardEvidence(bundle,String(id));return {catalogId:id,rank,params:e.levels[rank-1],description:(e.special.length?e.special:e.descriptions)[rank-1],source,slotId:slot,slotType:'weapon',cardKey:id+':'+rank,ability:null,effectId:null,status:'unresolved-effect'};};
const one=(id,rank,copies=1)=>frozenNewCardRoleSources(snapshot,bundle,Array.from({length:copies},(_,i)=>row(id,rank,id+':'+i))).sources[0];
test('exact 30 uncovered canonical IDs and all 660 rank parameter/description rows from frozen source, no alias fallback',()=>{
 const ids=Object.keys(bundle['src/data/hans-card-abilities.json']).map(Number).filter(id=>effectRegistryStatus(id)==='missing').sort((a,b)=>a-b);
 assert.deepEqual([...FROZEN_NEW_CARD_IDS],ids);assert.equal(ids.length,30);
 let n=0;
 for(const id of ids)for(let rank=1;rank<=22;rank++){
  const r=frozenNewCardRoleSources(snapshot,bundle,[row(id,rank)]);
  assert.equal(r.sources.length,1,id+':'+rank);assert.equal(r.sources[0].equipped[0].rank,rank);assert.equal(r.sources[0].effectId,'card:'+id);assert.ok(r.sources[0].templates.length);
  assert.equal(r.effects[0].status,'unknown');assert.equal(r.completeConfiguration,false);n++;
 }
 assert.equal(n,660);
});
test('actual role bindings preserve 15 mini cards and new anomaly IDs without re-resolving role selection',()=>{
 const table=createLatestRoleCardOptions(snapshot,bundle,'swordsman');
 for(const id of [4019,4699,4700,4706,4707]){
  const o=table.options.find(o=>o.card.id===id);assert.ok(o,id);
  const bound=bindFrozenRoleCardSourcesFromTable(snapshot,bundle,'swordsman',[{slotId:'a',slotType:o.card.equipSlot,cardKey:o.key}],table);
  const r=frozenNewCardRoleSources(snapshot,bundle,bound.rows);
  assert.equal(r.sources[0].catalogId,id);assert.equal(r.sources[0].equipped[0].cardKey,o.key);
 }
});
test('exact Ironblood, Blood Pact, Joker and extra-hit operations are reference only; mixed rank or changed parameter fails closed',()=>{
 const op=(id,rank,copies,ctx={})=>frozenNewCardOperation(snapshot,bundle,one(id,rank,copies),{mode:'ordinary',...ctx});
 const a=op(4700,1,2,{hpBonusPercent:200});assert.equal(a.status,'reference');assert.equal(a.rows[0].value,120);assert.equal(a.damage,null);
 const b=op(4706,1,3);assert.equal(b.status,'reference');assert.ok(Math.abs(b.rows[0].value-.7*.9**2)<1e-12);assert.equal(b.rows[1].value,3);
 const c=op(4699,1,9);assert.equal(c.rows[0].value,100);
 const d=op(4707,1,6);assert.equal(d.rows[0].value,1);assert.ok(Math.abs(d.rows[1].value-20)<1e-9);
 const mixed=frozenNewCardRoleSources(snapshot,bundle,[row(4700,1,'a'),row(4700,2,'b')]).sources[0];
 assert.equal(frozenNewCardOperation(snapshot,bundle,mixed,{mode:'ordinary',hpBonusPercent:200}).status,'unknown');
 const forged=row(4700,1,'b');forged.params={...forged.params,per:9};const r=frozenNewCardRoleSources(snapshot,bundle,[row(4700,1,'a'),forged]);assert.equal(r.sources.length,0);assert.equal(r.effects[0].status,'unknown');
 assert.equal(frozenNewCardRoleSources({...snapshot,version:'0.39.0'},bundle,[row(4700,1)]),null);
});
test('mini exact rank coefficient is not multiplied by 25% again; explicit low HP only',()=>{
 const r=frozenNewCardOperation(snapshot,bundle,one(4438,1),{mode:'ordinary',targetHpFraction:.1,targetBoss:false});
 assert.equal(r.status,'reference');assert.equal(r.rows[0].value,1.25);
 const healthy=frozenNewCardOperation(snapshot,bundle,one(4438,1),{mode:'ordinary',targetHpFraction:.15,targetBoss:false});
 assert.equal(healthy.rows[0].value,1);assert.equal(healthy.damage,null);
 assert.equal(frozenNewCardOperation(snapshot,bundle,one(4438,1,2),{mode:'ordinary',targetHpFraction:.1,targetBoss:false}).status,'unknown');
 const heal=frozenNewCardOperation(snapshot,bundle,one(4122,1),{mode:'ordinary',playerHpFraction:.1});assert.ok(Math.abs(heal.rows[0].value-10.21)<1e-10);assert.ok(Math.abs(heal.rows[1].value-.41)<1e-10);
});
