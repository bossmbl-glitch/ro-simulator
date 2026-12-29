import test from 'node:test';
import assert from 'node:assert/strict';
import {runRepeatReference,buildRepeatReferencePlan,repeatRunnerSupports} from '../src/effect-v3-repeat-scenario-ui.ts';
const card=(id,level=1)=>({slotId:'reference-only',catalogId:id,level});
const repeat=(id,choice,fields={},schedule={kind:'count',firstAt:1,count:2,every:2},extra={})=>({
 card:card(id),duration:30,mode:'ordinary',actor:'player',choice,schedule,fields,...extra
});
const r=(...args)=>runRepeatReference(repeat(...args));
const target={id:'target-a',kind:'normal',distance:2,alive:true};
test('paired ready/cast explicit schedule runs existing 4145 handler, no added DPS or mutation',()=>{
 const input=repeat(4145,'ready-cast',{skillId:'rolling_cutter',cooldownBeforeEffect:14},{kind:'count',firstAt:8,count:2,every:8},{castDelay:1});
 const before=structuredClone(input),out=runRepeatReference(input);
 assert.deepEqual(input,before);assert.equal(out.runner,'executed');assert.equal(out.projection.addedDamage,null);
 assert.deepEqual(out.projection.events.map(e=>[e.kind,e.time]),[['start',0],['interval',8],['cast',9],['interval',16],['cast',17]]);
 assert.deepEqual(out.rows.filter(row=>row.detail.kind==='cooldown').map(row=>row.detail.appliedSeconds),[7,7]);
 assert.throws(()=>runRepeatReference({...input,castDelay:undefined}),/delay/);
 assert.throws(()=>runRepeatReference({...input,duration:16}),/duration/);
});
test('4357 repeated hit eligibility does not infer death; explicit kill assumptions create separate stacks',()=>{
 const hit=r(4357,'hit',{targetId:'target',targetKind:'normal',hpAtExecuteCheck:5,maxTargetHp:100});
 assert.equal(hit.runner,'executed');assert.ok(hit.rows.every(row=>row.status==='eligible'));assert.ok(hit.rows.every(row=>row.detail.kind==='eligibility'));
 const kill=r(4357,'kill',{targetKind:'normal',cause:'execute4357'},{kind:'count',firstAt:1,count:3,every:1});
 assert.equal(kill.runner,'executed');assert.deepEqual(kill.rows.filter(row=>row.detail.kind==='modifier').map(row=>row.detail.stacks),[1,2,3]);
 assert.equal(new Set(kill.projection.events.filter(e=>e.kind==='kill').map(e=>e.targetId)).size,3);
});
test('4144 only first explicit revival, 4403 exact cooldown context, 4131 no guessed counting',()=>{
 const revive=r(4144,'revive',{averageHit:100,geometryFor:4144,radiusTargets:[target]});
 assert.equal(revive.rows.find(row=>row.detail.kind==='damage').detail.amount,800);
 assert.ok(revive.rows.some(row=>row.status==='excluded'));
 const cooldown=r(4403,'kill',{targetKind:'elite',cause:'ordinary',cooldowns:{skill:1}});
 assert.deepEqual(cooldown.rows.filter(row=>row.detail.kind==='cooldown').map(row=>row.detail.appliedSeconds),[1,1]);
 const cast=r(4131,'cast',{skillId:'skill',countsForNineLives:true,canDouble:true},{kind:'count',firstAt:1,count:9,every:1});
 assert.equal(cast.rows.filter(row=>row.detail.kind==='guarantee-double'&&row.detail.guaranteed).length,1);
 const unknown=r(4131,'cast',{skillId:'skill'},{kind:'count',firstAt:1,count:9,every:1});
 assert.ok(unknown.rows.every(row=>row.status==='unknown'));
});
test('unsupported common choice/batch remains only projection preview; missing fields stay omissions',()=>{
 const out=r(27209,'hit',{targetId:'target',targetKind:'normal',eligible:true});
 assert.equal(out.runner,'preview-only');assert.equal(out.rows.length,0);assert.ok(out.projection.events.length>1);
 const v2=r(4430,'kill',{targetKind:'normal'});assert.equal(v2.runner,'preview-only');assert.equal(v2.projection.batch,null);
 const missing=r(4145,'cast');assert.equal(missing.runner,'preview-only');assert.equal(missing.projection.events.length,1);assert.ok(missing.projection.omissions.length>0);
 const unsupportedChoice=r(4144,'cast',{skillId:'a'});assert.equal(unsupportedChoice.runner,'preview-only');assert.equal(repeatRunnerSupports(4144,'cast'),false);
});
test('opening immunity, mother mitigation, and fatal protection only when explicit timing and HP qualify',()=>{
 const out=r(4988,'hurt',{damageBeforeEffect:100},{kind:'count',firstAt:2,every:9,count:2});
 assert.deepEqual(out.rows.filter(x=>x.detail.candidatePreventedDamage!==undefined).map(x=>[x.time,x.detail.candidatePreventedDamage]),[[2,100]]);
 const mother=r(4363,'hurt',{hpBefore:1000,maxHp:1000,confirmedHpLoss:100,damageBeforeEffect:100});
 assert.ok(mother.rows.some(x=>x.detail.kind==='survival'&&x.detail.candidatePreventedDamage===49.7));
 assert.ok(r(4363,'hurt',{}).rows.every(x=>x.status==='eligible'));
 const fatal=r(4996,'hurt',{hpBefore:20,maxHp:100,damageBeforeEffect:30,averageHit:100,geometryFor:4996,radiusTargets:[target]});
 assert.equal(fatal.rows.filter(x=>x.detail.retainedHp===1).length,1);
 assert.ok(fatal.rows.some(x=>x.status==='excluded'));
 assert.ok(r(4996,'hurt',{}).rows.every(x=>x.status==='unknown'));
});
test('firecracker explicit kill and RNG, envelope explicit timer and branch',()=>{
 const fire=r(4994,'kill',{targetKind:'normal',cause:'ordinary',rollByCard:{4994:0},averageHit:100,geometryFor:4994,radiusTargets:[target]});
 assert.equal(fire.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.ok(r(4994,'kill',{targetKind:'normal',cause:'ordinary'}).rows.every(x=>x.status==='eligible'));
 const env=r(4995,'interval',{intervalSource:4995,intervalChoice:'heal',hpBefore:50,maxHp:100},{kind:'count',firstAt:20,count:2,every:20},{duration:60});
 assert.equal(env.rows.filter(x=>x.detail.kind==='survival').length,2);
 assert.ok(r(4995,'interval',{intervalSource:4995},{kind:'once',at:20}).rows.every(x=>x.status==='eligible'));
});
test('explicit hit triggers explosion/freeze without guessed RNG or frozen state',()=>{
 const fields={targetId:'a',targetKind:'normal',eligible:true,damageBeforeEffect:100,rollByCard:{4305:0},geometryFor:4305,radiusTargets:[target]};
 const out=r(4305,'hit',fields);
 assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.ok(r(4305,'hit',{...fields,rollByCard:undefined}).rows.every(x=>x.status!=='modeled'));
 const freeze=r(4318,'hit',{targetId:'a',targetKind:'normal',eligible:true,frozenBefore:false,rollByCard:{4318:0}});
 assert.equal(freeze.rows.filter(x=>x.detail.kind==='control').length,2);
 assert.equal(freeze.rows.filter(x=>x.detail.kind==='modifier').length,0);
 const kill=r(4318,'kill',{targetKind:'normal',frozenAtDeath:true,averageHit:100,geometryFor:4318,radiusTargets:[target]});
 assert.equal(kill.rows.filter(x=>x.detail.kind==='damage').length,2);
});
test('rock executes once on next hit, shock uses only independent explicit basis',()=>{
 const schedule={kind:'count',firstAt:1,count:12,every:1},fields={targetId:'a',targetKind:'normal',eligible:true,damageBeforeEffect:100,armor:0};
 const rock=r(4458,'hit',fields,schedule);
 assert.equal(rock.rows.filter(x=>x.detail.kind==='modifier').length,1);
 assert.ok(rock.rows.some(x=>x.status==='unknown'));
 const unknown=r(4458,'hit',{...fields,armor:10},schedule);
 assert.equal(unknown.rows.filter(x=>x.detail.kind==='modifier').length,0);
 const shock=r(4472,'hit',{...fields,geometryFor:4472,radiusTargets:[target],basisFor:4472,damageBasis:100},schedule);
 assert.equal(shock.rows.filter(x=>x.detail.kind==='damage').length,1);
 assert.equal(shock.rows.find(x=>x.detail.kind==='damage').detail.baseKind,'independent-observed-base');
 const noBasis=r(4472,'hit',{...fields,geometryFor:4472,radiusTargets:[target]},schedule);
 assert.equal(noBasis.rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.ok(noBasis.rows.some(x=>x.status==='eligible'));
 assert.equal(shock.projection.addedDamage,null);
});
