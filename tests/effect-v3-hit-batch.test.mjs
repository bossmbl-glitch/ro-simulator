import test from 'node:test';
import assert from 'node:assert/strict';
import {EFFECT_HIT_SCHEMA,replayEffectHitBatch} from '../src/effect-v3-hit-batch.ts';
const card=(id,level=1,slotId=String(id))=>({catalogId:id,level,slotId});
const common=(id,time)=>({id,time,evidence:'scenario'});
const hit=(i,patch={})=>({...common('hit-'+i,i),kind:'hit',targetId:'a',targetKind:'normal',eligible:true,...patch});
const kill=(i,patch={})=>({...common('kill-'+i,i),kind:'kill',targetId:'a',targetKind:'normal',...patch});
const target=(id,distance,kind='normal',hp=100,alive=true)=>({id,distance,kind,hp,alive});
const run=(cards,events,mode='ordinary')=>replayEffectHitBatch({schema:EFFECT_HIT_SCHEMA,mode,cards,events:[{...common('start',0),kind:'start'},...events]});
const damage=r=>r.rows.filter(r=>r.status==='modeled'&&r.detail.kind==='damage');
const controls=r=>r.rows.filter(r=>r.detail.kind==='control');
const modifiers=r=>r.rows.filter(r=>r.detail.kind==='modifier');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+' ≠ '+String(b));

test('4305 uses exact rank, independent roll and supplied triggering hit; cooldown/target radius boundaries',()=>{
 const list=[target('a',0),target('b',2.5,'boss'),target('far',2.51),target('dead',1,'normal',0,false)];
 const result=run([card(4305,1)],[hit(1,{rolls:{4305:0},damageBeforeEffect:100,explosionTargets:list}),hit(2,{time:1.5,rolls:{4305:0},damageBeforeEffect:999,explosionTargets:list}),hit(3,{time:1.8,rolls:{4305:.15},damageBeforeEffect:100,explosionTargets:list})]);
 assert.deepEqual(damage(result).map(r=>r.detail.targetId),['a','b']);
 close(damage(result)[0].detail.amount,391.92);assert.equal(damage(result)[0].parameters.mult,3.9192);
 assert.ok(result.rows.some(r=>r.eventId==='hit-2'&&r.status==='excluded'));
 const high=run([card(4305,22)],[hit(1,{rolls:{4305:0},damageBeforeEffect:100,explosionTargets:list})]);close(damage(high)[0].detail.amount,4054.19);
 const missing=run([card(4305)],[hit(1,{explosionTargets:list,damageBeforeEffect:100}),hit(2,{time:1.4,rolls:{4305:0},damageBeforeEffect:100,explosionTargets:list}),hit(3,{time:1.8,rolls:{4305:0},explosionTargets:list})]);
 assert.equal(damage(missing).length,0);assert.ok(missing.rows.some(r=>r.status==='unknown'));
});
test('4318 rejects bosses, does not amplify newly frozen hit, uses explicit prior state and real kill/shatter targets',()=>{
 const result=run([card(4318,1)],[
 hit(1,{rolls:{4318:0},damageBeforeEffect:100,frozenBefore:false}),
 hit(2,{rolls:{4318:.8},damageBeforeEffect:100,frozenBefore:true}),
 hit(3,{rolls:{4318:0},targetKind:'boss',frozenBefore:true,damageBeforeEffect:100}),
 kill(4,{frozenAtDeath:true,averageHit:100,shatterTargets:[target('a',0),target('b',2),target('far',2.1)]}),
 kill(5,{frozenAtDeath:false,averageHit:100,shatterTargets:[target('b',0)]}),
 kill(6,{averageHit:100,shatterTargets:[target('b',0)]})
 ]);
 assert.equal(controls(result).length,1);assert.equal(controls(result)[0].detail.until,2.5);
 assert.equal(modifiers(result).length,1);close(modifiers(result)[0].detail.resultDamage,130);
 assert.deepEqual(damage(result).map(r=>[r.detail.targetId,r.detail.amount]),[['b',300]]);
 assert.ok(result.rows.some(r=>r.eventId==='kill-6'&&r.status==='unknown'));
 const noRoll=run([card(4305),card(4318)],[hit(1,{rolls:{4305:0},damageBeforeEffect:100,explosionTargets:[target('a',0)],frozenBefore:false})]);
 assert.equal(controls(noRoll).length,0);assert.ok(damage(noRoll).length===1);
});
test('4367 distance threshold/cap and exact highest current HP falcon target; set alters threshold and cap; no tie or missing HP chosen',()=>{
 const targets=[target('a',2,'normal',30),target('b',8,'boss',90),target('c',8.1,'normal',999)];
 const events=Array.from({length:8},(_,i)=>hit(i+1,{distance:i===0?1:i===1?2:20,damageBeforeEffect:100,averageHit:100,falconTargets:targets}));
 const result=run([card(4367)],events);
 close(modifiers(result)[0].detail.factor,1);close(modifiers(result)[1].detail.factor,1.0426);close(modifiers(result)[2].detail.factor,1.2556);
 assert.deepEqual(damage(result).map(r=>[r.eventId,r.detail.targetId,r.detail.amount]),[['hit-8','b',426]]);
 const set=run([card(4367),card(4365)],events.slice(0,6));close(modifiers(set)[2].detail.factor,1.3834);assert.equal(damage(set)[0].eventId,'hit-6');
 const tie=run([card(4367)],events.slice(0,7).concat(hit(8,{averageHit:100,falconTargets:[target('a',1,'normal',100),target('b',2,'normal',100)]})));
 assert.equal(damage(tie).length,0);assert.ok(tie.rows.some(r=>r.detail.reason?.includes('tied')));
 const cooldown=run([card(4367)],[
 ...Array.from({length:8},(_,i)=>hit(i+1,{time:i*.01,averageHit:100,falconTargets:targets})),
 ...Array.from({length:8},(_,i)=>hit(i+9,{time:.1+i*.01,averageHit:100,falconTargets:targets})),
 hit(17,{time:1,averageHit:100,falconTargets:targets}),hit(18,{time:2,averageHit:100,falconTargets:targets,countersBefore:{4367:{count:7}}})
 ]);
 assert.deepEqual(damage(cooldown).map(r=>r.eventId),['hit-8','hit-18']);
 assert.ok(cooldown.rows.some(r=>r.eventId==='hit-16'&&r.status==='unknown'));
});
test('4458 arms after tenth hit; next eligible hit only, cap and formula composition expressly supplied; missing composition does not fabricate',()=>{
 const events=Array.from({length:10},(_,i)=>hit(i+1));
 const result=run([card(4458)],events.concat(hit(11,{eligible:false,armor:100,damageBeforeEffect:100}),hit(12,{armor:100,armorComposition:'multiplicative',damageBeforeEffect:100}),hit(13,{armor:0,damageBeforeEffect:100})));
 assert.equal(result.rows.filter(r=>r.detail.kind==='count').at(-1).detail.armed,true);
 assert.equal(modifiers(result).length,1);assert.equal(modifiers(result)[0].eventId,'hit-12');close(modifiers(result)[0].detail.factor,3.9);
 close(modifiers(result)[0].detail.armorExtra,.3);close(modifiers(result)[0].detail.resultDamage,390);
 const unknown=run([card(4458)],events.concat(hit(11,{armor:10,damageBeforeEffect:100})));
 assert.equal(modifiers(unknown).length,0);assert.ok(unknown.rows.some(r=>r.detail.reason?.includes('composition')));
 const zero=run([card(4458,22)],[hit(1,{countersBefore:{4458:{count:10,armed:true}},armor:0,damageBeforeEffect:100})]);
 assert.equal(modifiers(zero)[0].detail.resultDamage,2400);
});
test('4472 exact counter, supplied shock basis and area, no stun for boss or damage without base',()=>{
 const events=Array.from({length:9},(_,i)=>hit(i+1));
 const list=[target('a',1,'normal'),target('boss',2.5,'boss'),target('far',2.6,'elite')];
 const result=run([card(4472)],events.concat(hit(10,{shockBase:{amount:100,basis:'independent-observed-base'},shockTargets:list})));
 assert.deepEqual(damage(result).map(r=>r.detail.targetId),['a','boss']);close(damage(result)[0].detail.amount,587.88);
 assert.equal(controls(result).length,1);assert.equal(controls(result)[0].detail.targetId,'a');
 const unknown=run([card(4472)],events.concat(hit(10,{shockTargets:list,damageBeforeEffect:100,averageHit:200})));
 assert.equal(damage(unknown).length,0);assert.ok(unknown.rows.some(r=>r.status==='eligible'));
});
test('duplicates/unknown rank and restricted scenes do not fabricate results; malformed inputs rejected',()=>{
 const dup=run([card(4305,1,'a'),card(4305,2,'b')],[hit(1,{rolls:{4305:0},damageBeforeEffect:10,explosionTargets:[target('x',1)]})]);
 assert.equal(dup.unresolved.length,2);assert.equal(dup.rows.length,0);
 const fakeRaid=run([card(6_004_305)],[hit(1,{rolls:{4305:0},damageBeforeEffect:100,explosionTargets:[target('x',1)]})]);
 assert.equal(fakeRaid.unresolved.length,1);assert.equal(fakeRaid.rows.length,0);
 const mode=run([card(4305)],[hit(1,{rolls:{4305:0},damageBeforeEffect:100,explosionTargets:[target('x',1)]})],'pvp');
 assert.equal(damage(mode).length,0);assert.equal(mode.rows[0].status,'unknown');
 assert.throws(()=>run([card(4305,23)],[hit(1)]),/Invalid/);
 assert.throws(()=>run([card(4305)],[hit(1,{rolls:{4305:1}})]),/Invalid/);
 assert.throws(()=>run([card(4305)],[hit(1,{explosionTargets:[target('a',0),target('a',1)]})]),/Invalid/);
 assert.throws(()=>run([card(4458)],[hit(1,{countersBefore:{4458:{count:10}}})]),/Invalid/);
 assert.equal(mode.referenceOnly,true);assert.equal(mode.rows[0].provenance.runtimeVerified,false);
});
test('strict shared replay cannot turn incomplete receipt stream into readiness or inferred counts',()=>{
 const cards=[card(4305),card(4367),card(4458),card(4472)],targets=[target('a',0)];
 const events=Array.from({length:12},(_,i)=>hit(i+1,{rolls:{4305:0},damageBeforeEffect:100,averageHit:100,explosionTargets:targets,falconTargets:targets,shockTargets:targets,shockBase:{amount:100,basis:'triggering-hit'}}));
 const result=replayEffectHitBatch({schema:EFFECT_HIT_SCHEMA,mode:'ordinary',cards,events:[{...common('start',0),kind:'start'},...events],explicitStateOnly:true});
 assert.equal(damage(result).length,0);
 assert.ok(result.rows.some(r=>r.canonicalId===4305&&r.status==='unknown'));
 assert.ok(result.rows.some(r=>r.canonicalId===4472&&r.status==='unknown'));
});
