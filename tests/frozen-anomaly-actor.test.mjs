import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference,frozenJerryCatalogBundle,JERRY_REFERENCE_CHECKPOINT as checkpoint} from '../src/jerry-reference-checkpoint.ts';
import {releaseCardEvidence} from '../src/game-release-data.ts';
import {frozenNewCardRoleSources} from '../src/frozen-new-card-coverage.ts';
import {createFrozenAnomalyActor} from '../src/frozen-anomaly-actor.ts';
const snapshot=frozenJerryReference(index),read=k=>JSON.parse(gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs[k].file)));
const bundle=frozenJerryCatalogBundle(snapshot,read('catalog'),read('mechanics'));
const source={version:checkpoint.version,mechanicsSha:checkpoint.mechanicsSha,terminologyCommit:checkpoint.terminologyCommit};
const row=(id,rank,slot)=>{const e=releaseCardEvidence(bundle,String(id));return {catalogId:id,rank,params:e.levels[rank-1],description:(e.special.length?e.special:e.descriptions)[rank-1],source,slotId:slot,slotType:'weapon',cardKey:id+':'+rank,ability:null,effectId:null,status:'unresolved-effect'};};
const actor=(counts,extra={})=>{const rows=Object.entries(counts).flatMap(([id,count])=>Array.from({length:count},(_,i)=>row(+id,1,id+':'+i)));const r=frozenNewCardRoleSources(snapshot,bundle,rows);return createFrozenAnomalyActor(snapshot,bundle,r.sources,{time:0,hp:1000,maxHp:1000,hpBonusPercent:200,freshEncounter:true,mode:'ordinary',...extra});};
const receipt=(id,time,e)=>({id,time,confirmed:true,basis:'explicit-model-receipt',...e});
const hp=(before,after)=>({before,after,confirmed:true});
const op=(r,id,kind)=>r.operations.find(x=>x.effectId==='card:'+id&&x.kind===kind);
test('shared actor Ironblood + Blood Pact + Blood Flow retains the actual HP receipt and isolated cooldown multiplier',()=>{
 const a=actor({4700:1,4705:1,4706:1});assert.ok(a);
 let r=a.step(a.initialState,receipt('cast',1,{kind:'cast',skillId:'rolling_cutter',cooldownBefore:0,baseCooldownSeconds:4,hpCost:hp(1000,980)}));
 assert.equal(r.status,'stepped');assert.equal(r.state.hp,980);assert.equal(op(r,4700,'damage-modifier').value,60);
 assert.equal(op(r,4706,'cooldown-modifier').value,.7);assert.ok(Math.abs(op(r,4706,'cooldown-modifier').trace.isolatedCooldownSeconds-2.8)<1e-9);
 assert.equal(op(r,4706,'hp-cost').value,20);assert.equal(op(r,4705,'damage-modifier').value,2.4);
 r=a.step(r.state,receipt('hurt',2,{kind:'hurt',hp:hp(980,950)}));assert.equal(r.state.hp,950);assert.equal(op(r,4705,'damage-modifier').value,6);
 r=a.step(r.state,receipt('heal',3,{kind:'heal',hp:hp(950,1000)}));assert.equal(r.state.hp,1000);assert.equal(op(r,4705,'damage-modifier').value,6);
 r=a.step(r.state,receipt('hit',6,{kind:'hit',skillId:'rolling_cutter',origin:'native',attack:'skill',critical:false}));assert.equal(op(r,4705,'damage-modifier').value,null);
 r=a.step(r.state,receipt('hit2',6.1,{kind:'hit',skillId:'rolling_cutter',origin:'native',attack:'skill',critical:false}));assert.ok(Math.abs(op(r,4705,'damage-modifier').value-3.6)<1e-9);
 assert.equal(r.completeCombat,false);
});
test('Joker only resets observed matching skill; extra basic count uses explicit rolls and cannot recurse',()=>{
 const a=actor({4699:9,4707:6});
 let r=a.step(a.initialState,receipt('basic',1,{kind:'hit',skillId:'basic_attack',origin:'native',attack:'basic',critical:true,skillCooldownRemaining:2,extraRoll:.05}));
 assert.equal(op(r,4699,'cooldown-reset').value,1);assert.equal(r.state.cooldownObservations.basic_attack.remaining,0);
 assert.equal(op(r,4707,'extra-basic-count').value,2);assert.equal(op(r,4707,'extra-basic-count').trace.noSelfRecursion,true);
 r=a.step(r.state,receipt('extra',1.1,{kind:'hit',skillId:'basic_attack',origin:'extra-basic',attack:'basic',critical:true}));
 assert.equal(op(r,4707,'extra-basic-count').value,0);assert.equal(op(r,4699,'cooldown-reset').value,null);
 const b=actor({4699:1,4707:1});
 r=b.step(b.initialState,receipt('skill',1,{kind:'hit',skillId:'x',origin:'native',attack:'skill',critical:true,skillCooldownRemaining:4,resetRoll:.5}));
 assert.equal(op(r,4699,'cooldown-reset').value,0);assert.equal(r.state.cooldownObservations.x.remaining,4);
 assert.equal(op(r,4707,'extra-basic-count').value,0);
});
test('missing, duplicate, forged and low-HP receipts do not synthesize damage or HP; incomplete loss window remains unknown',()=>{
 const a=actor({4705:1,4706:1},{hp:10,freshEncounter:false});
 const cast={kind:'cast',skillId:'s',cooldownBefore:0,baseCooldownSeconds:5};
 assert.equal(a.step(a.initialState,receipt('cast',1,cast)).status,'blocked');
 assert.equal(a.step(a.initialState,receipt('cast',1,{...cast,hpCost:hp(10,0)})).status,'blocked');
 let r=a.step(a.initialState,receipt('cast',1,{...cast,hpCost:hp(10,9.8)}));
 assert.equal(r.status,'stepped');assert.ok(Math.abs(op(r,4706,'hp-cost').value-.2)<1e-9);
 assert.equal(op(r,4705,'damage-modifier').value,null);
 assert.equal(a.step(r.state,receipt('cast',1,{...cast,hpCost:hp(9.8,9.6)})).status,'blocked');
 assert.equal(a.step(r.state,receipt('hurt',2,{kind:'hurt',hp:hp(10,9)})).status,'blocked');
});
test('PvP disables Joker and halves source damage modifiers without declaring current server damage',()=>{
 const a=actor({4699:9,4700:1,4705:1},{mode:'pvp'});
 let r=a.step(a.initialState,receipt('hurt',1,{kind:'hurt',hp:hp(1000,980)}));
 assert.equal(op(r,4700,'damage-modifier').value,30);assert.equal(op(r,4705,'damage-modifier').value,1.2);
 r=a.step(r.state,receipt('hit',2,{kind:'hit',skillId:'x',origin:'native',attack:'skill',critical:true,skillCooldownRemaining:9}));
 assert.equal(op(r,4699,'cooldown-reset').value,0);assert.equal(r.state.cooldownObservations.x,undefined);
});
import {prepareFrozenAnomalyActorRules,createFrozenAnomalyActorFromBoundRules,replayFrozenAnomalyActor} from '../src/frozen-anomaly-actor.ts';
test('upstream bound DTO round-trips JSON without archive payload, worker replay equals wrapper',()=>{
 const initial={time:0,hp:1000,maxHp:1000,hpBonusPercent:200,freshEncounter:true,mode:'ordinary'};
 const rows=[row(4700,1,'a'),row(4705,1,'b'),row(4706,1,'c'),row(4699,1,'d'),row(4707,1,'e')];
 const groups=frozenNewCardRoleSources(snapshot,bundle,rows).sources;
 const dto=prepareFrozenAnomalyActorRules(snapshot,bundle,groups,initial);
 assert.ok(dto);assert.deepEqual(JSON.parse(JSON.stringify(dto)),dto);assert.ok(JSON.stringify(dto).length<5000);
 const receipts=[
  receipt('cast',1,{kind:'cast',skillId:'rolling_cutter',cooldownBefore:0,baseCooldownSeconds:4,hpCost:hp(1000,980)}),
  receipt('hit',1.1,{kind:'hit',skillId:'rolling_cutter',origin:'native',attack:'skill',critical:true,skillCooldownRemaining:2,resetRoll:.1}),
  receipt('basic',1.2,{kind:'hit',skillId:'basic_attack',origin:'native',attack:'basic',critical:false,extraRoll:.1}),
  receipt('hurt',2,{kind:'hurt',hp:hp(980,950)})
 ];
 const replay=replayFrozenAnomalyActor(JSON.parse(JSON.stringify(dto)),initial,receipts);
 assert.equal(replay.status,'reference');assert.equal(replay.operations.length>0,true);
 const wrapper=createFrozenAnomalyActor(snapshot,bundle,groups,initial);let state=wrapper.initialState;const operations=[];
 for(const e of receipts){const r=wrapper.step(state,e);state=r.state;operations.push(...r.operations);}
 assert.deepEqual(replay.state,state);assert.deepEqual(replay.operations,operations);
 assert.equal(replay.completeCombat,false);assert.ok(replay.coverage.every(e=>e.status==='unknown'));
 assert.equal(createFrozenAnomalyActorFromBoundRules({...dto,mechanicsSha:'wrong'},initial),null);
 assert.equal(createFrozenAnomalyActorFromBoundRules(dto,{...initial,hpBonusPercent:201}),null);
 const malformed=structuredClone(dto);malformed.rules[0].reference.rows[0].value=NaN;
 assert.equal(createFrozenAnomalyActorFromBoundRules(malformed,initial),null);
 const blocked=replayFrozenAnomalyActor(dto,initial,[receipts[0],receipts[0]]);
 assert.equal(blocked.status,'blocked');assert.equal(blocked.blockedReceiptId,'cast');assert.equal(blocked.state.hp,980);
});
