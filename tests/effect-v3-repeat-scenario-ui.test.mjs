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
 const out=r(4342,'dodge',{eligible:true,successful:true});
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
test('bat and ant require explicit ordered target; plunder only explicit elite/boss kill',()=>{
 const bat=r(4134,'basic-hit',{rollByCard:{4134:0},hitDamage:100,geometryFor:4134,chainTargets:[target],hpBefore:50,maxHp:100});
 assert.equal(bat.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(bat.rows.filter(x=>x.detail.kind==='survival').length,2);
 assert.ok(bat.rows.some(x=>x.detail.kind==='passive-rate'&&x.detail.alreadyInCardPanel));
 const missing=r(4134,'basic-hit',{rollByCard:{4134:0},hitDamage:100});assert.ok(missing.rows.some(x=>x.status==='unknown'));assert.equal(missing.rows.filter(x=>x.detail.kind==='damage').length,0);
 const ant=r(4146,'kill',{targetKind:'normal',cause:'ordinary',rollByCard:{4146:0},averageHit:100,geometryFor:4146,chainTargets:[target]});
 assert.equal(ant.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(4146,'kill',{targetKind:'normal',rollByCard:{4146:0},averageHit:100}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(r(4137,'kill',{targetKind:'boss'}).rows.filter(x=>x.detail.kind==='modifier').length,2);
 assert.ok(r(4137,'kill',{targetKind:'normal'}).rows.every(x=>x.status==='excluded'));
});
test('learned skill replay and echo require explicit selection, RNG and origin; no generated casts',()=>{
 const fields={rollByCard:{4980:0},learnedSkillIds:['skill'],selectedSkillId:'skill',skillDamageBeforeEffect:100};
 const doll=r(4980,'basic-hit',fields);
 assert.equal(doll.rows.filter(x=>x.detail.kind==='proc-skill').length,2);
 assert.equal(r(4980,'basic-hit',{...fields,learnedSkillIds:['other']}).rows.filter(x=>x.detail.kind==='proc-skill').length,0);
 const echo=r(4638,'double-cast',{skillId:'skill',fromEcho:false,rollByCard:{4638:0},skillDamageBeforeEffect:100});
 assert.equal(echo.rows.filter(x=>x.detail.kind==='proc-skill').length,2);
 assert.equal(r(4638,'double-cast',{skillId:'skill',rollByCard:{4638:0}}).runner,'preview-only');
 assert.ok(r(4638,'double-cast',{skillId:'skill',fromEcho:true,rollByCard:{4638:0}}).rows.every(x=>x.status==='unknown'));
 const demon=r(4991,'basic-hit',{...fields,rollByCard:{4991:0},geometryFor:4991,chainTargets:[target],basisFor:4991,chainBaseDamage:100});
 assert.equal(demon.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(demon.rows.filter(x=>x.detail.kind==='modifier').length,2);
 assert.equal(demon.projection.events.filter(x=>x.kind==='cast').length,0);
});
test('web timer and judgment explicit basis; non-DPS rows not summed',()=>{
 const web=r(300199,'interval',{intervalSource:300199,geometryFor:300199,radiusTargets:[target]},{kind:'count',firstAt:12,every:12,count:2});
 assert.equal(web.rows.filter(x=>x.detail.kind==='target-control').length,2);
 assert.equal(web.rows.filter(x=>x.detail.kind==='target-modifier').length,2);
 assert.ok(r(300199,'interval',{intervalSource:300199},{kind:'once',at:12}).rows.every(x=>x.status==='unknown'));
 const fields={targetId:'enemy',countsForJudgment:true,basisFor:300272,damageBasis:100,splashDamageBasis:50,geometryFor:300272,splashTargets:[target]};
 const schedule={kind:'count',firstAt:1,count:12,every:1};
 const judgment=r(300272,'hit',fields,schedule);
 assert.equal(judgment.rows.filter(x=>x.detail.kind==='target-damage').length,1);
 assert.equal(judgment.rows.filter(x=>x.detail.kind==='damage').length,1);
 assert.equal(r(300272,'hit',{...fields,damageBasis:undefined,splashDamageBasis:undefined},schedule).rows.filter(x=>['damage','target-damage'].includes(x.detail.kind)).length,0);
 assert.equal(judgment.projection.addedDamage,null);
});
test('S8 single-card owner costs and drain reference, no set or actual recovery inferred',()=>{
 const cooldown=r(4686,'cast',{skillId:'skill',cooldownBeforePenalty:10});
 assert.deepEqual(cooldown.rows.filter(x=>x.detail.kind==='penalty'&&x.detail.effectiveAmount!==undefined).map(x=>x.detail.effectiveAmount),[.8,.8]);
 const regen=r(4688,'regen',{regenSource:'natural',amountBeforePenalty:100});
 assert.deepEqual(regen.rows.filter(x=>x.detail.kind==='penalty'&&x.detail.effectiveAmount!==undefined).map(x=>x.detail.effectiveAmount),[50,50]);
 assert.ok(r(4688,'regen',{regenSource:'other',amountBeforePenalty:100}).rows.some(x=>x.status==='excluded'));
 const hit=r(4688,'hit',{countsForDrain:true,maxHp:100,hpBefore:50},{kind:'count',firstAt:1,every:1,count:8});
 assert.equal(hit.rows.filter(x=>x.detail.kind==='shield').length,1);
 assert.equal(hit.rows.filter(x=>x.detail.kind==='survival').length,1);
 assert.equal(r(4688,'hit',{maxHp:100,hpBefore:50},{kind:'count',firstAt:1,every:1,count:8}).rows.filter(x=>x.detail.kind==='shield').length,0);
});
test('repeated low-HP checks and fatal protection require explicit readiness and fatal confirmation',()=>{
 const plan={kind:'count',firstAt:1,count:2,every:50};
 const low={confirmedCheck:true,hpAtCheck:20,maxHp:100,readyByCard:{4143:true}};
 const angel=r(4143,'health-check',low,plan,{duration:100});
 assert.equal(angel.rows.filter(x=>x.detail.kind==='heal-rate').length,2);
 assert.equal(angel.projection.events.filter(x=>x.kind==='heal-tick').length,0);
 assert.ok(r(4143,'health-check',{...low,readyByCard:undefined}).rows.every(x=>x.status==='unknown'));
 const shield=r(4372,'health-check',{...low,readyByCard:{4372:true},averageHit:100,geometryFor:4372,radiusTargets:[target]},plan,{duration:100});
 assert.equal(shield.rows.filter(x=>x.detail.kind==='shield').length,2);
 assert.equal(shield.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(4372,'health-check',{...low,hpAtCheck:70,readyByCard:{4372:true}}).rows.filter(x=>x.detail.kind==='shield').length,0);
 const fatal=r(4197,'hurt',{hpBefore:20,maxHp:100,damageBeforeEffect:30,fatalCheckConfirmed:true,readyByCard:{4197:true}});
 assert.equal(fatal.rows.filter(x=>x.detail.retainedHp===1).length,1);
 assert.ok(fatal.rows.some(x=>x.status==='unknown'));
 assert.ok(r(4197,'hurt',{hpBefore:20,damageBeforeEffect:30,readyByCard:{4197:true}}).rows.every(x=>x.status==='unknown'));
});
test('repeated successful dodge grants documented survival benefit but no implicit fox hit',()=>{
 const data={successful:true,readyByCard:{4490:true}},schedule={kind:'count',firstAt:1,count:2,every:7};
 const fox=r(4490,'dodge',data,schedule);
 assert.equal(fox.rows.filter(x=>x.detail.kind==='charges').length,1);
 assert.ok(fox.rows.some(x=>x.status==='unknown'));
 assert.equal(fox.rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.ok(r(4490,'dodge',{successful:false,readyByCard:{4490:true}}).rows.every(x=>x.status==='excluded'));
 const heal=r(4983,'dodge',{successful:true,readyByCard:{4983:true},hpAtCheck:50,maxHp:100});
 assert.equal(heal.rows.filter(x=>x.detail.kind==='survival').length,2);
 assert.ok(r(4983,'dodge',{successful:true,readyByCard:{4983:true}}).rows.every(x=>x.status==='unknown'));
});
test('dodge windows require explicit success, readiness and eligibility; no spawned/follow-up attack',()=>{
 for(const id of [4510,4672]){
  const fields={successful:true,eligible:true,readyByCard:{[id]:true}};
  const out=r(id,'dodge',fields,{kind:'count',firstAt:1,count:2,every:7});
  assert.equal(out.rows.filter(x=>x.detail.kind==='state').length,2);
  assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,0);
  assert.equal(r(id,'dodge',{...fields,successful:undefined}).runner,'preview-only');
  assert.ok(r(id,'dodge',{...fields,successful:false}).rows.every(x=>x.status==='excluded'));
 }
});
test('banana damage requires independent basis, readiness and RNG; ink needs confirmed hurt and targets',()=>{
 const banana={successful:true,eligible:true,readyByCard:{4516:true},rollByCard:{4516:0},basisFor:4516,damageBasis:100,geometryFor:4516,radiusTargets:[target]};
 assert.equal(r(4516,'dodge',banana).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(4516,'dodge',{...banana,damageBasis:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(r(4516,'dodge',{...banana,rollByCard:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 const ink={confirmedHurt:true,eligible:true,readyByCard:{4525:true},rollByCard:{4525:0},geometryFor:4525,radiusTargets:[target]};
 assert.equal(r(4525,'hurt',ink,{kind:'count',firstAt:1,count:2,every:7}).rows.filter(x=>x.detail.kind==='control').length,2);
 assert.equal(r(4525,'hurt',{...ink,confirmedHurt:undefined}).runner,'preview-only');
 assert.ok(r(4525,'hurt',{...ink,confirmedHurt:false}).rows.every(x=>x.status==='excluded'));
});
test('explicit kill corpse damage requires independent basis and never infers recursive death',()=>{
 const fields={targetKind:'normal',cause:'ordinary',basisFor:4607,damageBasis:100,geometryFor:4607,radiusTargets:[target],maxHp:100,hpBefore:50};
 const corpse=r(4607,'kill',fields);
 assert.equal(corpse.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(corpse.rows.filter(x=>x.detail.kind==='survival').length,2);
 assert.equal(corpse.projection.events.filter(x=>x.kind==='kill').length,2);
 assert.equal(corpse.projection.addedDamage,null);
 assert.equal(r(4607,'kill',{...fields,damageBasis:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.ok(r(4607,'kill',{...fields,cause:'corpse4607'}).rows.every(x=>x.status==='unknown'));
});
test('kill opportunities never create offering, lava, ants or pickup/attack events',()=>{
 const offering=r(4376,'kill',{targetKind:'elite',cause:'ordinary'});
 assert.equal(offering.rows.filter(x=>x.detail.kind==='spawn-opportunity').length,2);
 assert.equal(r(4376,'kill',{targetKind:'normal',cause:'ordinary'}).rows.filter(x=>x.detail.kind==='spawn-opportunity').length,0);
 for(const id of [4669,4681]){
  const fields={targetKind:'normal',cause:'ordinary',rollByCard:{[id]:0}};
  const out=r(id,'kill',fields);
  assert.equal(out.rows.filter(x=>x.detail.kind==='spawn-opportunity').length,2);
  assert.ok(out.rows.every(x=>x.detail.kind!=='damage'&&x.detail.kind!=='entity'));
  assert.equal(out.projection.events.filter(x=>x.kind==='spawn').length,0);
  assert.ok(r(id,'kill',{...fields,rollByCard:undefined}).rows.every(x=>x.status==='unknown'));
  assert.ok(r(id,'kill',{...fields,cause:id===4669?'lava4669':'ant4681'}).rows.every(x=>x.status==='unknown'));
 }
});
test('bull explicit kill threshold does not create transform, snake reflect requires actual hit and caller basis',()=>{
 const bull=r(4684,'kill',{targetKind:'normal',cause:'ordinary'},{kind:'count',firstAt:1,count:21,every:1});
 assert.equal(bull.rows.filter(x=>x.detail.kind==='counter'&&x.detail.thresholdMet).length,1);
 assert.ok(bull.rows.some(x=>x.status==='eligible'));
 assert.ok(bull.rows.some(x=>x.status==='unknown'));
 assert.equal(bull.projection.events.filter(x=>x.kind==='transform').length,0);
 const fields={confirmedHit:true,attackerId:'attacker',attackerKind:'normal',basisFor:4683,damageBasis:100};
 const snake=r(4683,'hurt',fields);
 assert.equal(snake.rows.filter(x=>x.detail.kind==='target-damage').length,2);
 assert.equal(r(4683,'hurt',{...fields,damageBasis:undefined}).rows.filter(x=>x.detail.kind==='target-damage').length,0);
 assert.equal(r(4683,'hurt',{...fields,confirmedHit:false}).rows.filter(x=>x.detail.kind==='target-damage').length,0);
});
test('display formula rate isolated and exact target context, no ticks or total inferred',()=>{
 const trap={confirmedTrap:true,targetId:'a',targetKind:'normal',referenceDpsBasis:100,formulaMoveSpeedOperand:1};
 const out=r(300244,'move',trap);
 assert.equal(out.rows.filter(x=>x.detail.kind==='display-rate'&&x.detail.referenceRate!==undefined).length,2);
 assert.equal(r(300244,'move',{...trap,confirmedTrap:false}).rows.filter(x=>x.detail.kind==='display-rate').length,0);
 assert.ok(r(300244,'move',{...trap,formulaMoveSpeedOperand:undefined}).rows.every(x=>x.status==='eligible'));
 const lava={confirmedHurt:true,explicitTargetIds:['a','b'],referenceDpsBasis:100,formulaHpOperand:1};
 const out2=r(300249,'hurt',lava);
 assert.equal(out2.rows.filter(x=>x.detail.kind==='display-rate'&&x.detail.aggregation==='unresolved').length,2);
 assert.ok(r(300249,'hurt',{...lava,confirmedHurt:undefined}).rows.every(x=>x.status==='unknown'));
 assert.equal(out2.projection.addedDamage,null);
});
test('valkyrie only explicit windows and shared fatal grace exact cooldown/selected protection',()=>{
 const valk=r(27328,'interval',{intervalSource:27328,eligible:true},{kind:'count',firstAt:15,count:2,every:15},{duration:40});
 assert.equal(valk.rows.filter(x=>x.detail.kind==='modifier').length,2);
 assert.equal(r(27328,'interval',{intervalSource:27328}).runner,'preview-only');
 const grace={fatalConfirmed:true,graceSelected:true,sharedCooldownRemaining:0,hpBefore:20,damageBeforeEffect:30};
 const out=r(27308,'fatal',grace);
 assert.equal(out.rows.filter(x=>x.detail.kind==='survival').length,1);
 assert.equal(r(27308,'fatal',{...grace,sharedCooldownRemaining:5}).rows.filter(x=>x.detail.kind==='survival').length,0);
 assert.ok(r(27308,'fatal',{...grace,graceSelected:undefined}).rows.every(x=>x.status==='unknown'));
 assert.equal(r(27308,'fatal',{...grace,fatalConfirmed:undefined}).runner,'preview-only');
});
test('undying only confirmed fatal and ready window, never generate healing or expiry',()=>{
 const fields={fatalConfirmed:true,eligible:true,hpBefore:20,maxHp:100,damageBeforeEffect:30,readyByCard:{4692:true}};
 const out=r(4692,'fatal',fields);
 assert.equal(out.rows.filter(x=>x.detail.kind==='state').length,1);
 assert.ok(out.rows.some(x=>x.status==='unknown'));
 assert.ok(r(4692,'fatal',{...fields,readyByCard:undefined}).rows.every(x=>x.status==='unknown'));
 assert.equal(r(4692,'fatal',{...fields,fatalConfirmed:false}).rows.filter(x=>x.detail.kind==='state').length,0);
 assert.equal(out.projection.events.filter(x=>x.kind==='undying-expire'||x.kind==='lifesteal-hit').length,0);
});
test('tiger paired movement / hit schedule is entirely explicit and no inferred extra attacks',()=>{
 const input=repeat(4123,'move-hit',{continuousSeconds:2,tigerReady:true,tigerQualified:true,targetId:'enemy',eligibleForTiger:true,damageBeforeEffect:100,basisFor:4123,splashDamageBasis:100,geometryFor:4123,splashTargets:[target]},{kind:'count',firstAt:1,count:2,every:5},{hitDelay:1});
 const out=runRepeatReference(input);
 assert.deepEqual(out.projection.events.map(x=>[x.kind,x.time]),[['start',0],['move',1],['hit',2],['move',6],['hit',7]]);
 assert.equal(out.rows.filter(x=>x.detail.kind==='modifier').length,2);assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.throws(()=>runRepeatReference({...input,hitDelay:undefined}),/delay/);
 assert.equal(r(4123,'move',{continuousSeconds:2,tigerReady:true,tigerQualified:true}).rows.filter(x=>x.detail.kind==='damage').length,0);
});
test('explicit mark, servant opportunity and fox trail movement are not generated damage or entities',()=>{
 const mark=r(4399,'hit',{targetId:'enemy',confirmedHit:true,cause:'ordinary'});
 assert.equal(mark.rows.filter(x=>x.detail.kind==='mark').length,2);
 assert.equal(r(4399,'hit',{targetId:'enemy',cause:'ordinary'}).runner,'preview-only');
 const servant=r(4685,'kill',{targetKind:'normal',cause:'ordinary',rollByCard:{4685:0}});
 assert.ok(servant.rows.some(x=>x.detail.kind==='spawn-opportunity'));
 assert.ok(r(4685,'kill',{targetKind:'normal',cause:'ordinary'}).rows.some(x=>x.status==='unknown'));
 const trail=r(4687,'move',{distanceSinceLastTrail:1.5});
 assert.ok(trail.rows.some(x=>x.detail.kind==='spawn-opportunity'));
 assert.ok(r(4687,'move',{}).rows.every(x=>x.status==='unknown'));
 assert.equal(r(4687,'movement-state',{ownerStationary:true}).rows.filter(x=>x.detail.kind==='penalty').length,2);
 for(const result of [mark,servant,trail])assert.ok(result.rows.every(x=>!['entity','damage','target-damage'].includes(x.detail.kind)));
});
test('three textual Boundless ratios require explicit key-off and selected target, never turn rates into ticks',()=>{
 const common={targetId:'enemy',targetKind:'normal',targetAlive:true,distance:1,referenceDpsBasis:100,keyEffectActive:false};
 const guard=r(27304,'hit',{...common,previousHitConfirmed:true,penetrationRatio:1});
 const prayer=r(27310,'interval',{...common,intervalSource:27310,hpBefore:50,maxHp:100},{kind:'count',firstAt:10,count:2,every:10});
 const army=r(27329,'interval',{...common,intervalSource:27329,nearestConfirmed:true,hasteRatio:1});
 for(const result of [guard,prayer,army]){
  assert.equal(result.rows.filter(x=>x.detail.kind==='dps-reference').length,2);
  assert.equal(result.projection.addedDamage,null);
 }
 assert.ok(r(27304,'hit',{...common,previousHitConfirmed:true,penetrationRatio:1,keyEffectActive:undefined}).rows.every(x=>x.status==='unknown'));
 assert.ok(r(27329,'interval',{...common,intervalSource:27329,nearestConfirmed:false,hasteRatio:1}).rows.every(x=>x.status==='excluded'));
});
test('twin window and anger window require explicit dodge/hurt and readiness/counter',()=>{
 const twin=r(4354,'dodge',{successful:true,eligible:true,readyByCard:{4354:true}},{kind:'count',firstAt:1,count:2,every:6});
 assert.equal(twin.rows.filter(x=>x.detail.kind==='state').length,2);
 assert.equal(r(4354,'dodge',{eligible:true,readyByCard:{4354:true}}).runner,'preview-only');
 const anger=r(4690,'hurt',{confirmedHurt:true,eligible:true,counterBeforeByCard:{4690:14},readyByCard:{4690:true}});
 assert.equal(anger.rows.filter(x=>x.detail.kind==='state').length,1);
 assert.ok(anger.rows.some(x=>x.status==='unknown'));
 assert.equal(r(4690,'hurt',{eligible:true,counterBeforeByCard:{4690:14},readyByCard:{4690:true}}).runner,'preview-only');
});
test('poison hit and tick each require explicit target stack and confirmed basis; no generated ticks',()=>{
 const hit=r(27209,'hit',{targetId:'enemy',confirmedHit:true,poisonStacks:2,stackStateConfirmed:true});
 assert.deepEqual(hit.rows.filter(x=>x.detail.kind==='stack').map(x=>x.detail.after),[3,3]);
 assert.equal(hit.rows.filter(x=>x.detail.kind==='damage').length,0);
 const tickFields={targetId:'enemy',confirmedTick:true,poisonStacks:2,stackStateConfirmed:true,basisFor:27209,damageBasis:100,basisConfirmed:true};
 const tick=r(27209,'poison-tick',tickFields);
 assert.equal(tick.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(27209,'poison-tick',{...tickFields,basisConfirmed:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(r(27209,'poison-tick',tickFields,{kind:'count',firstAt:1,count:2,every:.5}).rows.filter(x=>x.detail.kind==='damage').length,1);
 assert.equal(tick.projection.addedDamage,null);
});
test('falcon distance and unique explicit candidate HP, no highest-HP inference from unknown target list',()=>{
 const fields={eligible:true,targetId:'main',targetKind:'normal',distance:3,damageBeforeEffect:100,averageHit:100,counterBeforeByCard:{4367:7},geometryFor:4367,radiusTargets:[target],falconTargetHp:100};
 const out=r(4367,'hit',fields);
 assert.equal(out.rows.filter(x=>x.detail.kind==='modifier').length,2);
 assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,2);
 const noHp=r(4367,'hit',{...fields,falconTargetHp:undefined});
 assert.equal(noHp.rows.filter(x=>x.detail.kind==='damage').length,0);assert.ok(noHp.rows.some(x=>x.status==='unknown'));
 const ambiguous=r(4367,'hit',{...fields,radiusTargets:[target,{...target,id:'other'}]});
 assert.equal(ambiguous.rows.filter(x=>x.detail.kind==='damage').length,0);
});
test('abyssal, rampage and quake only explicit center/target/basis; haste/control separate',()=>{
 const common={targetId:'main',eligible:true,areaCenterId:'center',basisConfirmed:true,damageBasis:100};
 for(const [id,count] of [[4526,9],[4582,7]]){
  const fields={...common,counterBeforeByCard:{[id]:count},basisFor:id,geometryFor:id,radiusTargets:[target]};
  assert.equal(r(id,'hit',fields).rows.filter(x=>x.detail.kind==='damage').length,2);
  assert.equal(r(id,'hit',{...fields,basisConfirmed:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
  assert.equal(r(id,'hit',{...fields,areaCenterId:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 }
 const ramp={...common,readyByCard:{4529:true},rollByCard:{4529:0},basisFor:4529,geometryFor:4529,radiusTargets:[target]};
 assert.equal(r(4529,'hit',ramp).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(4529,'hit',{...ramp,rollByCard:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 const quake=r(4582,'hit',{...common,counterBeforeByCard:{4582:7},basisFor:4582,geometryFor:4582,radiusTargets:[target]});
 assert.equal(quake.rows.filter(x=>x.detail.kind==='control').length,2);assert.equal(quake.rows.filter(x=>x.detail.additiveRate!==undefined).length,1);
});
test('death roll explicit threshold and readiness produces only a pending bite opportunity',()=>{
 const fields={targetId:'main',eligible:true,counterBeforeByCard:{4592:5},readyByCard:{4592:true}};
 const out=r(4592,'hit',fields);
 assert.ok(out.rows.some(x=>x.status==='eligible'));assert.ok(out.rows.some(x=>x.status==='unknown'));
 assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(out.projection.events.filter(x=>x.kind==='bite').length,0);
 assert.equal(r(4592,'hit',{...fields,readyByCard:undefined}).rows.filter(x=>x.status==='eligible').length,0);
});
test('reactive recoil and judgment require explicit counts, actual event qualification, center and range',()=>{
 const recoil={eligible:true,confirmedHurt:true,counterBeforeByCard:{4242:9},armor:10,averageHit:100,areaCenterId:'center',geometryFor:4242,radiusTargets:[target]};
 assert.equal(r(4242,'hurt',recoil).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(4242,'hurt',{...recoil,confirmedHurt:undefined}).runner,'preview-only');
 assert.equal(r(4242,'hurt',{...recoil,armor:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 const judgment={eligible:true,targetKind:'normal',cause:'ordinary',counterBeforeByCard:{4407:24},averageHit:100,areaCenterId:'center',geometryFor:4407,radiusTargets:[target]};
 assert.equal(r(4407,'kill',judgment).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(4407,'kill',{...judgment,areaCenterId:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
});
test('drill forward path, armor triggering-hit basis and scythe origin independently confirmed',()=>{
 const drill={eligible:true,targetId:'main',counterBeforeByCard:{4698:19},areaCenterId:'origin',pathConfirmed:true,forwardTargetConfirmed:true,basisFor:4698,basisConfirmed:true,damageBasis:100,geometryFor:4698,radiusTargets:[target]};
 assert.equal(r(4698,'hit',drill).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(4698,'hit',{...drill,pathConfirmed:false}).rows.filter(x=>x.detail.kind==='damage').length,0);
 const armor={targetId:'main',confirmedHit:true,counterBeforeByCard:{27298:9},armor:100,basisConfirmed:true,damageBeforeEffect:100};
 assert.equal(r(27298,'hit',armor).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(27298,'hit',{...armor,basisConfirmed:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 const scythe={confirmedHit:true,readyByCard:{27360:true},rollByCard:{27360:0},originConfirmed:true,basisFor:27360,damageBasis:100,basisConfirmed:true,geometryFor:27360,radiusTargets:[target]};
 assert.equal(r(27360,'hit',scythe).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(27360,'hit',{...scythe,originConfirmed:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
});
const timedTarget={targetId:'enemy',targetKind:'normal',targetAlive:true,distance:1};
test('explicit single-center turret shot with confirmed nearest, only one blast hit and independent basis',()=>{
 const fields={...timedTarget,eligible:true,turretIndex:0,hasteRatio:1,nearestConfirmed:true,soleBlastConfirmed:true,basisFor:4392,basisConfirmed:true,damageBasis:100};
 assert.equal(r(4392,'turret-shot',fields).rows.filter(x=>x.detail.kind==='damage').length,2);
 for(const field of ['nearestConfirmed','soleBlastConfirmed','basisConfirmed']){
  assert.equal(r(4392,'turret-shot',{...fields,[field]:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 }
 assert.equal(r(4392,'turret-shot',{...fields,turretIndex:1}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(r(4392,'turret-shot',{...fields,eligible:undefined}).runner,'preview-only');
});
test('shield grant/break and bee spawn/sting pair each explicit timestamp and exact matching identity',()=>{
 const shield=repeat(4419,'grant-break',{eligible:true,linkedConfirmed:true,maxHp:100,averageHit:100,geometryFor:4419,radiusTargets:[target]},{kind:'count',firstAt:12,count:2,every:12},{duration:30,linkedDelay:1});
 const out=runRepeatReference(shield);
 assert.deepEqual(out.projection.events.map(x=>[x.kind,x.time]),[['start',0],['shield-grant',12],['shield-break',13],['shield-grant',24],['shield-break',25]]);
 assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(runRepeatReference({...shield,fields:{...shield.fields,linkedConfirmed:undefined}}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.throws(()=>runRepeatReference({...shield,linkedDelay:undefined}),/delay/);
 const bee=repeat(4508,'spawn-sting',{...timedTarget,eligible:true,linkedConfirmed:true,basisFor:4508,basisConfirmed:true,damageBasis:100},{kind:'count',firstAt:8,count:2,every:8},{duration:30,linkedDelay:2});
 const b=runRepeatReference(bee);
 assert.deepEqual(b.projection.events.map(x=>[x.kind,x.time]),[['start',0],['bee-spawn',8],['bee-sting',10],['bee-spawn',16],['bee-sting',18]]);
 assert.equal(b.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(runRepeatReference({...bee,linkedDelay:.5}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(runRepeatReference({...bee,fields:{...bee.fields,linkedConfirmed:false}}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(r(4508,'bee-spawn',{eligible:true},{kind:'once',at:8}).rows.filter(x=>x.detail.kind==='damage').length,0);
});
test('explicit cone and rift casts have only supplied angle/target/base and no invented cadence',()=>{
 for(const [id,choice] of [[4591,'cone-cast'],[27225,'time-rift-cast']]){
  const fields={...timedTarget,eligible:true,angleFromFacing:15,basisFor:id,basisConfirmed:true,damageBasis:100};
  const schedule={kind:'count',firstAt:10,count:2,every:10};
  assert.equal(r(id,choice,fields,schedule).rows.filter(x=>x.detail.kind==='damage').length,2);
  assert.equal(r(id,choice,{...fields,angleFromFacing:90},schedule).rows.filter(x=>x.detail.kind==='damage').length,0);
  assert.equal(r(id,choice,{...fields,basisConfirmed:false},schedule).rows.filter(x=>x.detail.kind==='damage').length,0);
  assert.equal(r(id,choice,{...fields,eligible:undefined},schedule).runner,'preview-only');
  assert.throws(()=>r(id,choice,{...fields,angleFromFacing:181},schedule),/HP|operand/);
 }
});
test('holy ray and hex application use explicit preceding output, strongest target and no generated payments',()=>{
 const fields={...timedTarget,eligible:true,recent3SecDamage:100,strongestConfirmed:true};
 const schedule={kind:'count',firstAt:10,count:2,every:10};
 assert.equal(r(27306,'holy-ray',fields,schedule).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(27306,'holy-ray',{...fields,strongestConfirmed:undefined},schedule).rows.filter(x=>x.detail.kind==='damage').length,0);
 const hex=r(300145,'hex-apply',fields,schedule);
 assert.equal(hex.rows.filter(x=>x.detail.kind==='periodic-budget').length,2);
 assert.equal(hex.rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(hex.projection.events.filter(x=>x.kind==='hex-payment').length,0);
});
test('tidal range coefficient and charm current targets require exact independent inputs',()=>{
 const fields={confirmedHit:true,counterBeforeByCard:{300148:7},rangeStat:1,rangeStatUnitConfirmed:true,keyEffectActive:false,originConfirmed:true,basisFor:300148,damageBasis:100,basisConfirmed:true,geometryFor:300148,radiusTargets:[target]};
 assert.equal(r(300148,'hit',fields).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(300148,'hit',{...fields,keyEffectActive:true}).rows.filter(x=>x.detail.kind==='damage').length,0);
 const charm={...timedTarget,confirmedHit:true,eligible:true,activeCharmIds:[],rollByCard:{4674:0}};
 assert.equal(r(4674,'hit',charm).rows.filter(x=>x.detail.kind==='control').length,2);
 assert.equal(r(4674,'hit',{...charm,activeCharmIds:undefined}).rows.filter(x=>x.detail.kind==='control').length,0);
 assert.equal(r(4674,'hit',{...charm,activeCharmIds:['enemy']}).rows.filter(x=>x.detail.kind==='control').length,0);
 assert.equal(r(4674,'hit',{...charm,confirmedHit:undefined}).runner,'preview-only');
});
test('eclipse/bee explicit rate windows need key state, count and stable assumptions; never generate damage',()=>{
 for(const id of [4457,4509]){
  const fields={keyEffectActive:false,activeCount:1,confirmedThroughout:true,windowDuration:1,referenceDpsBasis:100,statFraction:.2};
  const out=r(id,'rate-window',fields);
  assert.equal(out.rows.filter(x=>x.detail.kind==='rate').length,2);
  assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,0);
  assert.equal(r(id,'rate-window',{...fields,keyEffectActive:undefined}).rows.filter(x=>x.detail.kind==='rate').length,0);
  assert.throws(()=>r(id,'rate-window',{...fields,windowDuration:3}),/windows/);
 }
 const a=r(4457,'hurt',{confirmedHurt:true,eligible:true,confirmedHpLoss:10,activeCount:1,keyEffectActive:false});
 assert.equal(a.rows.filter(x=>x.detail.kind==='state').length,2);
 const b=r(4509,'dodge',{successful:true,eligible:true,activeCount:1,newBeeObserved:true,keyEffectActive:false});
 assert.equal(b.rows.filter(x=>x.detail.kind==='state').length,2);
});
test('energy storage is independent explicit state, only independently confirmed discharge can damage',()=>{
 for(const id of [4342,4676]){
  const fields={confirmedHurt:true,eligible:true,maxHp:100,energyBefore:10,energyBasisKind:'actual-hp-loss',basisFor:id,basisConfirmed:true,damageBasis:100,areaCenterId:'center',geometryFor:id,radiusTargets:[target],dischargeConfirmed:true,shieldAmountConfirmed:15};
  const out=r(id,'hurt',fields);
  assert.equal(out.rows.filter(x=>x.detail.kind==='energy').length,2);
  assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,2);
  assert.equal(r(id,'hurt',{...fields,dischargeConfirmed:false}).rows.filter(x=>x.detail.kind==='damage').length,0);
  assert.equal(r(id,'hurt',{...fields,energyBefore:undefined}).rows.filter(x=>x.detail.kind==='energy').length,0);
 }
});
test('summon identity must be explicitly confirmed, no overlapped reset or generated attacks',()=>{
 const fields={targetKind:'normal',cause:'ordinary',rollByCard:{27025:0},liveSummons:0,summonConfirmed:true};
 const out=r(27025,'kill',fields,{kind:'count',firstAt:1,count:2,every:11});
 assert.equal(out.rows.filter(x=>x.detail.kind==='summon').length,2);
 assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.equal(r(27025,'kill',{...fields,summonConfirmed:undefined}).rows.filter(x=>x.detail.kind==='summon').length,0);
 assert.throws(()=>r(27025,'kill',fields),/Overlapping/);
});
test('flame HP owner and paired shield grant/break must be explicit',()=>{
 const flame={confirmedHit:true,confirmedHpLoss:10,readyByCard:{27125:true},rollByCard:{27125:0},flameOwner:'player',flameBasisAmount:100,basisConfirmed:true,geometryFor:27125,radiusTargets:[target]};
 assert.equal(r(27125,'hurt',flame).rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(27125,'hurt',{...flame,flameOwner:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 const fields={confirmedHit:true,confirmedHpLoss:10,readyByCard:{27224:true},maxHp:100,existingShield:false,shieldGrantConfirmed:true,linkedConfirmed:true,basisFor:27224,damageBasis:100,basisConfirmed:true,geometryFor:27224,radiusTargets:[target]};
 const shield=repeat(27224,'hurt-shield-break',fields,{kind:'count',firstAt:1,count:2,every:7},{linkedDelay:1});
 const out=runRepeatReference(shield);
 assert.equal(out.rows.filter(x=>x.detail.kind==='shield').length,2);
 assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(runRepeatReference({...shield,fields:{...fields,linkedConfirmed:false}}).rows.filter(x=>x.detail.kind==='damage').length,0);
 assert.throws(()=>r(27224,'hurt',fields),/Repeated shield grants/);
});
test('dragon prior gap and single explicit serpent tick/cycle identity, never generates other ticks',()=>{
 const fields={eligible:true,priorOpportunityGap:8,originConfirmed:true,forwardTargetConfirmed:true,basisFor:300019,damageBasis:100,basisConfirmed:true,geometryFor:300019,radiusTargets:[target]};
 const dragon=r(300019,'dragon-opportunity',fields,{kind:'count',firstAt:8,count:2,every:8});
 assert.equal(dragon.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(r(300019,'dragon-opportunity',{...fields,priorOpportunityGap:undefined}).rows.filter(x=>x.detail.kind==='damage').length,0);
 const serpent=repeat(300195,'cycle-tick',{eligible:true,priorOpportunityGap:10,linkedConfirmed:true,firstTickDelay:1,tickIndex:1,originConfirmed:true,basisFor:300195,damageBasis:100,basisConfirmed:true,geometryFor:300195,radiusTargets:[target]},{kind:'count',firstAt:10,count:2,every:10},{linkedDelay:1});
 const out=runRepeatReference(serpent);
 assert.equal(out.rows.filter(x=>x.detail.kind==='cycle').length,2);
 assert.equal(out.rows.filter(x=>x.detail.kind==='tick').length,2);
 assert.equal(out.rows.filter(x=>x.detail.kind==='damage').length,2);
 assert.equal(runRepeatReference({...serpent,fields:{...serpent.fields,linkedConfirmed:false}}).rows.filter(x=>x.detail.kind==='damage').length,0);
});
test('nightmare exact per-target before-state and opening-only Poring never repeats',()=>{
 const fields={targetId:'enemy',targetKind:'normal',targetAlive:true,eligible:true,confirmedHit:true,markStacks:5,markActive:true};
 assert.equal(r(4590,'hit',fields).rows.filter(x=>x.detail.kind==='control').length,2);
 assert.equal(r(4590,'hit',{...fields,markActive:undefined}).rows.filter(x=>x.detail.kind==='control').length,0);
 assert.equal(r(4590,'hit',{...fields,targetKind:'boss'}).rows.filter(x=>x.detail.kind==='control').length,0);
 assert.throws(()=>r(4001,'entry',{openingMode:'expedition',entryKind:'first'}),/opening-only/);
 assert.equal(repeatRunnerSupports(4001,'entry'),false);
});
