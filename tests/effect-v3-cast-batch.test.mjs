import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateEffectV3CastBatch,EFFECT_V3_CAST_SCHEMA,EFFECT_V3_CAST_IMPLEMENTED} from '../src/effect-v3-cast-batch.ts';
import registry from '../src/data/hans-card-abilities.json' with {type:'json'};
const card=(catalogId,level=1,slotId='s-'+catalogId)=>({catalogId,level,slotId});
const start={id:'start',kind:'start',time:0,evidence:'scenario'};
const event=(id,time,kind,fields={})=>({id,time,kind,evidence:'scenario',...fields});
const target=(id,distance,alive=true,kind='normal')=>({id,distance,kind,alive});
const run=(cards,events=[],mode='ordinary')=>simulateEffectV3CastBatch({schema:EFFECT_V3_CAST_SCHEMA,mode,cards,events:[start,...events]});
const rows=(r,eventId,id,kind)=>r.rows.filter(x=>x.eventId===eventId&&x.canonicalId===id&&(!kind||x.detail.kind===kind));
const single=(r,eventId,id,kind)=>{const list=rows(r,eventId,id,kind);assert.equal(list.length,1,JSON.stringify(list));return list[0].detail;};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('all 7 canonical exact 22 levels and known text-only 300009; hero identity and full raid ID survive',()=>{
 for(const id of EFFECT_V3_CAST_IMPLEMENTED)for(let level=1;level<=22;level++){
  const c=run([card(id,level)]).cards[0];
  assert.equal(c.support,'implemented');assert.deepEqual(c.params,registry[id].levels[level-1]);
  assert.equal(c.registryId,id);assert.equal(c.provenance.runtimeVerified,false);
 }
 const hero=run([card(34004977,17)]).cards[0];
 assert.equal(hero.canonicalId,4146);assert.equal(hero.registryId,4977);assert.equal(hero.catalogId,34004977);
 assert.deepEqual(hero.params,registry[4977].levels[16]);
 const r=run([card(300009,22)],[event('cast',1,'cast',{skillId:'a'})]);
 assert.equal(r.cards[0].support,'known-unsupported');
 assert.equal(rows(r,'cast',300009)[0].status,'unknown');assert.match(single(r,'cast',300009,'eligibility').reason,/903\.5/);
});

test('4131 explicit counted casts produce only a guarantee on ninth; unknown cast invalidates counter until explicit rebase',()=>{
 const cast=(id,time,fields={})=>event(id,time,'cast',{skillId:'a',countsForNineLives:true,canDouble:true,...fields});
 const r=run([card(4131)],[
  ...Array.from({length:8},(_,i)=>cast('c'+(i+1),i+1)),
  cast('uncounted',8.5,{countsForNineLives:false}),cast('ninth',9),cast('next',10),
  event('unknown',11,'cast',{skillId:'a'}),cast('after-unknown',12),
  cast('rebase',13,{nineLivesCounterBefore:8}),cast('non-double',14,{nineLivesCounterBefore:8,canDouble:false}),
  cast('unknown-reset',15),
 ]);
 for(let i=1;i<=8;i++)assert.equal(single(r,'c'+i,4131,'guarantee-double').guaranteed,false);
 assert.equal(rows(r,'uncounted',4131)[0].status,'excluded');
 assert.deepEqual(single(r,'ninth',4131,'guarantee-double'),{kind:'guarantee-double',skillId:'a',counterBefore:8,counterAfter:0,required:9,guaranteed:true});
 assert.equal(single(r,'next',4131,'guarantee-double').counterBefore,0);
 assert.equal(rows(r,'unknown',4131)[0].status,'unknown');assert.equal(rows(r,'after-unknown',4131)[0].status,'unknown');
 assert.equal(single(r,'rebase',4131,'guarantee-double').guaranteed,true);
 assert.equal(rows(r,'non-double',4131)[0].status,'unknown');assert.equal(rows(r,'unknown-reset',4131)[0].status,'unknown');
 assert.equal(r.rows.filter(x=>x.detail.kind==='damage').length,0);
});

test('4134 separates already counted passive lifesteal, explicit bat RNG, ordered targets and bounded per-target heal',()=>{
 const basic=(id,t,fields={})=>event(id,t,'basic-hit',fields);
 const r=run([card(4134)],[
  basic('unknown',1),basic('short',1.2,{rolls:{4134:.01}}),
  basic('fail',2,{rolls:{4134:.09}}),
  basic('proc',3,{rolls:{4134:.01},hitDamage:100,maxHp:1000,hpBefore:995,chainTargets:[target('a',4),target('b',4),target('c',4.1),target('d',1)]}),
  basic('short-after',3.25,{rolls:{4134:.01},hitDamage:100,chainTargets:[target('a',1)]}),
  basic('missing-targets',4,{rolls:{4134:.01},hitDamage:100}),
 ]);
 assert.deepEqual(single(r,'start',4134,'passive-rate'),{kind:'passive-rate',mechanic:'lifesteal',rate:.02,capRatePerSecond:.03,alreadyInCardPanel:true});
 assert.equal(rows(r,'unknown',4134)[0].status,'eligible');
 assert.equal(rows(r,'short',4134)[0].status,'unknown');
 assert.equal(rows(r,'fail',4134)[0].status,'excluded');
 assert.deepEqual(rows(r,'proc',4134,'damage').map(x=>x.detail.amount),[60,60]);
 assert.equal(single(r,'proc',4134,'survival').requestedHp,6);assert.equal(single(r,'proc',4134,'survival').appliedHp,5);
 assert.ok(rows(r,'proc',4134,'eligibility').some(x=>x.status==='unknown'));
 assert.equal(rows(r,'short-after',4134)[0].status,'unknown');assert.ok(rows(r,'missing-targets',4134).every(x=>x.status==='unknown'));
});

test('4980 no arbitrary learned skill, explicit RNG/cooldown and power only',()=>{
 const basic=(id,t,fields)=>event(id,t,'basic-hit',fields);
 const data={rolls:{4980:.05},learnedSkillIds:['skill-a'],selectedSkillId:'skill-a',skillDamageBeforeEffect:200};
 const r=run([card(4980)],[
  basic('unknown',1,{}),basic('unknown-cd',1.5,data),
  basic('bad-skill',3,{...data,selectedSkillId:'skill-b'}),basic('proc',4,data),
  basic('cooldown',4.5,data),basic('fail',5,{...data,rolls:{4980:.12}}),
  basic('no-base',6,{...data,skillDamageBeforeEffect:undefined}),
 ]);
 assert.equal(rows(r,'unknown',4980)[0].status,'eligible');assert.equal(rows(r,'unknown-cd',4980)[0].status,'unknown');
 assert.equal(rows(r,'bad-skill',4980)[0].status,'unknown');
 assert.deepEqual(single(r,'proc',4980,'proc-skill'),{kind:'proc-skill',mechanic:'doll learned-skill replay',skillId:'skill-a',factor:.6,sourceDamage:200,resultDamage:120});
 assert.equal(rows(r,'cooldown',4980)[0].status,'excluded');
 assert.equal(rows(r,'fail',4980)[0].status,'excluded');
 assert.equal(single(r,'no-base',4980,'proc-skill').resultDamage,undefined);
});

test('4638 only explicit double-cast, replay recursion unresolved, no fabricated next cast',()=>{
 const r=run([card(4638)],[
  event('normal',1,'cast',{skillId:'a'}),
  event('unknown',2,'double-cast',{skillId:'a'}),
  event('fail',3,'double-cast',{skillId:'a',roll:.2}),
  event('proc',4,'double-cast',{skillId:'a',roll:.05,skillDamageBeforeEffect:100}),
  event('echo',5,'double-cast',{skillId:'a',roll:.001,fromEcho:true}),
 ]);
 assert.equal(rows(r,'normal',4638).length,0);
 assert.equal(rows(r,'unknown',4638)[0].status,'eligible');
 assert.equal(rows(r,'fail',4638)[0].status,'excluded');
 assert.equal(single(r,'proc',4638,'proc-skill').resultDamage,60);
 assert.equal(rows(r,'echo',4638)[0].status,'unknown');
});

test('4137 only explicit elite/boss kill window; no damage output or assumed refresh/stack',()=>{
 const kill=(id,t,targetKind)=>event(id,t,'kill',{targetId:id,targetKind});
 const r=run([card(4137)],[kill('normal',1,'normal'),kill('elite',2,'elite'),kill('boss',3,'boss')]);
 assert.equal(rows(r,'normal',4137)[0].status,'excluded');
 assert.equal(single(r,'elite',4137,'modifier').factor,1.2);assert.equal(single(r,'elite',4137,'modifier').until,14);
 assert.equal(single(r,'boss',4137,'modifier').factor,1.2);assert.equal(single(r,'boss',4137,'modifier').until,15);
 assert.ok(r.rows.every(x=>x.detail.kind!=='damage'));
});

test('4146 exact confirmed kill and RNG, cooldown, no dead target or inferred chain',()=>{
 const kill=(id,t,fields={})=>event(id,t,'kill',{targetId:'dead',targetKind:'normal',...fields});
 const context={roll:.1,averageHit:100,chainTargets:[target('a',4),target('b',2),target('dead',1),target('c',1)]};
 const r=run([card(4146)],[kill('unknown',1),kill('unknown2',2,context),kill('fail',4,{...context,roll:.4}),kill('proc',5,context),kill('cooldown',6,context),kill('no-basis',7,{roll:.1,chainTargets:[target('a',1)]})]);
 assert.equal(rows(r,'unknown',4146)[0].status,'eligible');assert.equal(rows(r,'unknown2',4146)[0].status,'unknown');
 assert.equal(rows(r,'fail',4146)[0].status,'excluded');
 assert.deepEqual(rows(r,'proc',4146,'damage').map(x=>x.detail.targetId),['a','b']);
 near(rows(r,'proc',4146,'damage')[0].detail.amount,244.95);
 assert.equal(rows(r,'cooldown',4146)[0].status,'excluded');
 assert.equal(rows(r,'no-basis',4146)[0].status,'unknown');
});

test('4123 documented base movement threshold and explicit readiness, one charged hit; reduced speed threshold unknown',()=>{
 const move=(id,t,fields={})=>event(id,t,'move',fields),hit=(id,t,fields={})=>event(id,t,'hit',{targetId:'main',...fields});
 const r=run([card(4123)],[
  move('charge',2,{continuousSeconds:2,tigerReady:true}),
  hit('hit',3,{eligibleForTiger:true,damageBeforeEffect:100,splashDamageBasis:200,targets:[target('main',0),target('other',2),target('far',2.01),target('dead',1,false)]}),
  hit('no-charge',3.5,{eligibleForTiger:true,damageBeforeEffect:100}),
  move('not-ready',4,{continuousSeconds:2,tigerReady:false}),
  move('reduced-unknown',7,{continuousSeconds:1.6,moveSpeedBonus:.5,tigerReady:true}),hit('unknown-hit',8,{eligibleForTiger:true,damageBeforeEffect:100}),
 ]);
 assert.equal(rows(r,'charge',4123)[0].status,'modeled');
 assert.equal(single(r,'hit',4123,'modifier').resultDamage,200);assert.equal(single(r,'hit',4123,'modifier').incrementDamage,100);
 assert.equal(single(r,'hit',4123,'damage').targetId,'other');assert.equal(single(r,'hit',4123,'damage').amount,120);
 assert.equal(rows(r,'no-charge',4123).length,0);
 assert.equal(rows(r,'not-ready',4123)[0].status,'excluded');
 assert.equal(rows(r,'reduced-unknown',4123)[0].status,'unknown');assert.equal(rows(r,'unknown-hit',4123)[0].status,'unknown');
 const explicit=run([card(4123)],[move('confirmed',1.5,{continuousSeconds:1.5,tigerReady:true,tigerQualified:true}),hit('consume',2,{eligibleForTiger:true,damageBeforeEffect:100})]);
 assert.equal(single(explicit,'consume',4123,'modifier').resultDamage,200);
 assert.equal(rows(explicit,'consume',4123,'eligibility')[0].status,'unknown');
});

test('duplicate effects, invalid numeric/event input and no input mutation',()=>{
 const input={schema:EFFECT_V3_CAST_SCHEMA,mode:'ordinary',cards:[card(4131),card(4131,2,'dup'),card(999999)],events:[start,event('cast',1,'cast',{skillId:'a',countsForNineLives:true,canDouble:true})]};
 const snapshot=structuredClone(input),r=simulateEffectV3CastBatch(input);
 assert.deepEqual(input,snapshot);assert.equal(r.unresolved.length,1);assert.equal(r.rows.length,2);assert.ok(r.rows.every(x=>x.status==='unknown'));
 assert.throws(()=>run([card(4134)],[event('x',1,'basic-hit',{hitDamage:Infinity})]),/operand/);
 assert.throws(()=>run([card(4980)],[event('x',1,'basic-hit',{rolls:{4980:1}})]),/roll/);
 assert.throws(()=>run([card(4134)],[event('x',1,'basic-hit',{hpBefore:20,maxHp:10})]),/HP/);
});

test('source-specific mercenary exclusion does not increment cast counter or consume learned skill proc',()=>{
 const r=run([card(4131),card(4980)],[
  event('merc-cast',1,'cast',{actor:'mercenary',skillId:'a',countsForNineLives:true,canDouble:true,nineLivesCounterBefore:8}),
  event('player-cast',2,'cast',{skillId:'a',countsForNineLives:true,canDouble:true}),
  event('merc-hit',3,'basic-hit',{actor:'mercenary',rolls:{4980:0},learnedSkillIds:['a'],selectedSkillId:'a',skillDamageBeforeEffect:100}),
  event('player-hit',3.1,'basic-hit',{rolls:{4980:0},learnedSkillIds:['a'],selectedSkillId:'a',skillDamageBeforeEffect:100}),
 ]);
 assert.equal(rows(r,'merc-cast',4131)[0].status,'excluded');assert.equal(single(r,'player-cast',4131,'guarantee-double').counterBefore,0);
 assert.equal(rows(r,'merc-hit',4980)[0].status,'excluded');assert.equal(single(r,'player-hit',4980,'proc-skill').resultDamage,60);
});
