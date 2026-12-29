import assert from 'node:assert/strict';
import test from 'node:test';
import {EFFECT_V3_SCHEMA} from '../src/effect-v3-event-contract.ts';
import {simulateTimedEffectsV3} from '../src/effect-v3-timed.ts';
const card=(catalogId,level=1,slotId='slot:'+catalogId)=>({slotId,catalogId,level});
const event=(id,time,kind,extra={})=>({id,time,kind,evidence:'scenario',...extra});
const start=event('start',0,'start');
const target=(id,distance=0,kind='normal',alive=true)=>({id,distance,kind,alive});
const run=(cards,events,mode='ordinary')=>simulateTimedEffectsV3({schema:EFFECT_V3_SCHEMA,mode,cards,events:[start,...events]});
const damage=(result,id)=>result.rows.filter(r=>r.eventId===id&&r.detail.kind==='damage');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('4392 exact hero/rank, same-copy count, nearest and supplied blast geometry, nonboss extras and restricted factor',()=>{
 const t1=target('origin',2,'boss'),t2=target('other',3),blast=[target('origin',0,'boss'),target('other',2)];
 const shot=event('shot',.1,'turret-shot',{turretIndex:0,basicHit:100,haste:.2,primaryTargetId:t1.id,playerTargets:[t1,t2],blastTargets:blast});
 const invalidAim=event('not-nearest',.2,'turret-shot',{...shot,id:'not-nearest',time:.2,primaryTargetId:t2.id});
 const limited=event('cap',.3,'turret-shot',{...shot,id:'cap',time:.3,turretIndex:2});
 const missing=event('unknown',.4,'turret-shot',{...shot,id:'unknown',time:.4,haste:undefined});
 let r=run([card(4640,1,'a'),card(4640,1,'b')],[shot,invalidAim,limited,missing]);
 assert.equal(r.rows[0].detail.count,2);assert.equal(r.rows[0].detail.maximum,15);assert.equal(r.rows[0].detail.visualLimitPerSecond,4);
 assert.deepEqual(r.rows[0].relatedSources.map(c=>c.slotId),['a','b']);assert.equal(r.cards[0].registryId,4640);assert.equal(r.cards[0].canonicalId,4392);
 const out=damage(r,'shot');assert.equal(out.length,2);const base=100*.4*(1+.2*.851);
 close(out[0].detail.amount,base);close(out[1].detail.amount,base*1.5);
 assert.equal(out[1].formula.inputs.extraTargets,1);assert.equal(out[0].formula.inputs.extraTargets,0);
 assert.ok(out.every(row=>row.formula.value===row.detail.amount&&row.provenance.runtimeVerified===false&&row.evidence==='scenario'));
 for(const id of ['not-nearest','cap','unknown'])assert.equal(damage(r,id).length,0);
 assert.equal(r.rows.find(row=>row.eventId==='not-nearest').status,'excluded');
 assert.equal(r.rows.find(row=>row.eventId==='unknown').status,'unknown');
 r=run(Array.from({length:8},(_,i)=>card(4392,1,'copy'+i)),[shot],'pvp');
 assert.equal(r.rows[0].detail.count,6);close(damage(r,'shot')[0].detail.amount,base*.5);
 const mixed=run([card(4392,1),card(4640,1)],[shot]);assert.equal(damage(mixed,'shot').length,0);assert.ok(mixed.rows.every(row=>row.status==='unknown'));
});
test('4392 rejects an unsupported hit set and does not invent visual-cap damage or targets',()=>{
 const shot=event('too-many',1,'turret-shot',{turretIndex:0,basicHit:100,haste:0,primaryTargetId:'a',playerTargets:[target('a',1)],
  blastTargets:Array.from({length:6},(_,i)=>target(i===0?'a':'b'+i,i===0?0:1))});
 const r=run([card(4392)],[shot]);assert.equal(damage(r,'too-many').length,0);assert.equal(r.rows.at(-1).status,'unknown');
});
test('4419 explicit twelve-second grant and one-time observed break; no inferred shield refresh or damage',()=>{
 const grant=event('grant',12,'shield-grant',{maxHp:1000});
 const broke=event('break',13,'shield-break',{grantEventId:'grant',averageHit:200,targets:[target('near',2),target('far',2.01),target('dead',1,'normal',false)]});
 const r=run([card(4419)],[
  event('early',11,'shield-grant',{maxHp:1000}),grant,broke,
  event('again',14,'shield-break',{grantEventId:'grant',averageHit:200,targets:[target('near')]}),
  event('overlap-a',24,'shield-grant',{maxHp:1000}),event('overlap-b',36,'shield-grant',{maxHp:1000}),
  event('unknown-break',37,'shield-break',{grantEventId:'overlap-a',averageHit:200,targets:[target('near')]}),
  event('clear',38,'shield-end',{grantEventId:'overlap-b'})
 ]);
 assert.equal(r.rows.find(x=>x.eventId==='grant').detail.capacity,80);assert.equal(r.rows.find(x=>x.eventId==='grant').formula.value,80);
 assert.equal(r.rows.find(x=>x.eventId==='early').status,'excluded');
 assert.deepEqual(damage(r,'break').map(row=>[row.detail.targetId,row.detail.amount,row.formula.inputs]),[['near',400,{base:200,multiplier:2}]]);
 assert.equal(damage(r,'again').length,0);assert.equal(damage(r,'unknown-break').length,0);
 assert.equal(r.rows.find(x=>x.eventId==='overlap-b').status,'unknown');
});
test('4508 explicit spawn/tick with lifetime and cooldown; only caller supplied basis/target',()=>{
 const r=run([card(4508)],[
  event('early-spawn',7,'bee-spawn'),event('bee',8,'bee-spawn'),event('fast',8.5,'bee-sting',{spawnEventId:'bee',damageBase:100,target:target('a')}),
  event('tick',9,'bee-sting',{spawnEventId:'bee',damageBase:100,target:target('a')}),
  event('missing',10,'bee-sting',{spawnEventId:'bee'}),
  event('dead',11,'bee-sting',{spawnEventId:'bee',damageBase:100,target:target('dead',0,'normal',false)}),
  event('next-bee',16,'bee-spawn'),event('expiry',16,'bee-sting',{spawnEventId:'bee',damageBase:100,target:target('a')}),
  event('expired',17,'bee-sting',{spawnEventId:'bee',damageBase:100,target:target('a')}),
 ]);
 assert.equal(r.rows.find(x=>x.eventId==='bee').detail.until,16);assert.equal(r.rows.find(x=>x.eventId==='bee').detail.maximum,2);
 assert.deepEqual(damage(r,'tick').map(x=>x.detail.amount),[60]);
 assert.equal(damage(r,'tick')[0].formula.basis.includes('game basis unverified'),true);
 for(const id of ['early-spawn','fast','missing','dead','expiry','expired'])assert.equal(damage(r,id).length,0);
 assert.equal(r.rows.find(x=>x.eventId==='expiry').status,'unknown');assert.equal(r.rows.find(x=>x.eventId==='expired').status,'excluded');
});
test('4591 explicit cone geometry and ten-second minimum spacing, no treasure rate as damage',()=>{
 const targets=[{...target('edge',5),angleFromFacing:-35},{...target('outside-angle',1),angleFromFacing:35.01},
  {...target('outside-distance',5.01),angleFromFacing:0},{...target('boss',2,'boss'),angleFromFacing:20}];
 const r=run([card(4591)],[
  event('early',9,'cone-cast',{canonicalId:4591,damageBase:100,targets}),
  event('cast',10,'cone-cast',{canonicalId:4591,damageBase:100,targets}),
  event('cooldown',19,'cone-cast',{canonicalId:4591,damageBase:100,targets}),
  event('missing',20,'cone-cast',{canonicalId:4591,targets})
 ]);
 assert.equal(r.rows[0].detail.kind,'reward-modifier');assert.equal(r.rows[0].detail.ratio,.03);
 assert.deepEqual(damage(r,'cast').map(x=>x.detail.targetId),['edge','boss']);
 for(const row of damage(r,'cast')){close(row.detail.amount,979.8);assert.equal(row.formula.inputs.multiplier,9.798);}
 assert.equal(damage(r,'early').length,0);assert.equal(damage(r,'cooldown').length,0);assert.equal(r.rows.find(x=>x.eventId==='missing').status,'unknown');
});
test('timed scenario rejects duplicate IDs, malformed geometry/levels and keeps provenance exact',()=>{
 assert.throws(()=>run([card(4419)],[event('dup',12,'shield-grant'),event('dup',13,'shield-break',{grantEventId:'dup'})]),/order/);
 assert.throws(()=>run([card(4591)],[event('bad',10,'cone-cast',{canonicalId:4591,targets:[{...target('a'),angleFromFacing:181}]})]),/angle/);
 for(const catalogId of [4419,4508,4591,4392,4640])for(let level=1;level<=22;level++){
  const r=run([card(catalogId,level)],[]);assert.equal(r.cards.length,1);assert.equal(r.unresolved.length,0);assert.equal(r.cards[0].level,level);assert.equal(r.cards[0].catalogId,catalogId);
 }
 const invalid=run([card(4419,23)],[]);assert.equal(invalid.cards.length,0);assert.equal(invalid.unresolved.length,1);
});
