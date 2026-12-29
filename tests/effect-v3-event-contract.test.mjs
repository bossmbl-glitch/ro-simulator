import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {EFFECT_V3_SCHEMA,EFFECT_V3_IMPLEMENTED,resolveEffectV3Card,simulateEffectV3} from '../src/effect-v3-event-contract.ts';
import registry from '../src/data/hans-card-abilities.json' with {type:'json'};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
const card=(id,level=1,slotId='slot-'+id)=>({slotId,catalogId:id,level});
const start={id:'start',kind:'start',time:0,evidence:'scenario'};
const evt=(id,time,kind,fields={})=>({id,time,kind,evidence:'scenario',...fields});
const target=(id,distance,kind='normal',alive=true)=>({id,distance,kind,alive});
const run=(cards,events=[],mode='ordinary')=>simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode,cards,events:[start,...events]});
const at=(result,id,source,kind)=>result.rows.filter(row=>row.eventId===id&&row.canonicalId===source&&(!kind||row.detail.kind===kind));
const one=(r,id,source,kind)=>{const rows=at(r,id,source,kind);assert.equal(rows.length,1,JSON.stringify(rows));return rows[0].detail;};

test('exact registry and level, raid suffix and hero identity, source hash and all 22 rows',()=>{
 for(const id of EFFECT_V3_IMPLEMENTED)for(let level=1;level<=22;level++){
  const resolved=resolveEffectV3Card(card(id,level));
  assert.equal(resolved.support,'implemented');
  assert.equal(resolved.registryId,id);
  assert.deepEqual(resolved.params,registry[id].levels[level-1]);
  assert.equal(resolved.provenance.runtimeVerified,false);
 }
 const hero=resolveEffectV3Card(card(34004969,17));
 assert.equal(hero.catalogId,34004969);assert.equal(hero.registryId,4969);assert.equal(hero.canonicalId,4363);
 assert.deepEqual(hero.params,registry['4969'].levels[16]);
 assert.equal(hero.provenance.numericReference,createHash('sha256').update(readFileSync(new URL('../src/data/hans-card-abilities.json',import.meta.url))).digest('hex'));
 assert.equal(resolveEffectV3Card(card(4144,23)),null);
 assert.equal(resolveEffectV3Card(card(4144),10),null);
 assert.equal(resolveEffectV3Card(card(999999)),null);
 assert.equal(resolveEffectV3Card(card(4430)).support,'known-unsupported');
});

test('start and confirmed first revival only, no inferred revive, duplicates do not stack',()=>{
 const r=run([card(4988),card(4988,2,'duplicate'),card(4144),card(4144,7,'dup-revive')],[
  evt('hit1',1,'hurt',{hpBefore:10,damageBeforeEffect:100,confirmedHpLoss:0}),
  evt('hit2',10,'hurt',{hpBefore:10,damageBeforeEffect:100}),
  evt('revive',12,'revive',{averageHit:100,targets:[target('near',4),target('far',4.01),target('dead',0,'normal',false)]}),
  evt('hit3',14,'hurt',{damageBeforeEffect:40}),
  evt('revive2',20,'revive',{averageHit:100,targets:[target('near',1)]}),
 ]);
 assert.equal(r.referenceOnly,true);
 assert.equal(one(r,'start',4988,'survival').until,10);
 assert.equal(one(r,'hit1',4988,'survival').candidatePreventedDamage,100);
 assert.equal(at(r,'hit2',4988).length,0);
 assert.equal(at(r,'hit1',4144).length,0);
 assert.equal(one(r,'revive',4144,'survival').until,15);
 assert.equal(one(r,'revive',4144,'damage').amount,800);
 assert.equal(one(r,'hit3',4144,'survival').candidatePreventedDamage,40);
 assert.equal(at(r,'revive2',4144)[0].status,'excluded');
 for(const mode of ['pvp','guild-war','battlefield','world-boss']){
  const disabled=run([card(4988)],[evt('hurt',5,'hurt',{damageBeforeEffect:100})],mode);
  assert.equal(at(disabled,'start',4988)[0].status,'excluded');assert.equal(at(disabled,'hurt',4988).length,0);
 }
});

test('4145 consumes exactly one explicit ready interval and handles missing cooldown values',()=>{
 const r=run([card(4145)],[
  evt('early',3,'cast',{skillId:'a',cooldownBeforeEffect:10}),
  evt('too-soon',7,'interval',{canonicalId:4145}),evt('ready',8,'interval',{canonicalId:4145}),
  evt('cast',9,'cast',{skillId:'b',cooldownBeforeEffect:14}),evt('cast2',9.1,'cast',{skillId:'c',cooldownBeforeEffect:10}),
  evt('ready2',16,'interval',{canonicalId:4145}),evt('cast3',17,'cast',{skillId:'d'}),
 ]);
 assert.equal(at(r,'early',4145)[0].status,'eligible');
 assert.equal(at(r,'too-soon',4145)[0].status,'unknown');
 assert.deepEqual(one(r,'cast',4145,'cooldown'),{kind:'cooldown',skillId:'b',requestedSeconds:7,appliedSeconds:7,factor:.5,remainingBefore:14});
 assert.equal(at(r,'cast2',4145,'cooldown').length,0);
 assert.equal(one(r,'cast3',4145,'cooldown').requestedSeconds,null);
});

test('4363 requires confirmed hurt, subsequent reduction and heal ticks are separate and bounded',()=>{
 const r=run([card(4363,2)],[
  evt('attempt',1,'hurt',{damageBeforeEffect:100}),evt('blocked',2,'hurt',{confirmedHpLoss:0,damageBeforeEffect:100}),
  evt('hurt',3,'hurt',{confirmedHpLoss:100,damageBeforeEffect:100}),
  evt('active',4,'hurt',{damageBeforeEffect:120,confirmedHpLoss:60}),
  evt('heal',4,'interval',{canonicalId:4363,maxHp:1000,hpBefore:995}),
  evt('double',4.2,'interval',{canonicalId:4363,maxHp:1000,hpBefore:500}),
  evt('last',8,'interval',{canonicalId:4363,maxHp:1000}),
  evt('late',8.1,'hurt',{confirmedHpLoss:100,damageBeforeEffect:100}),
  evt('heal-late',9,'interval',{canonicalId:4363,maxHp:1000}),
  evt('next',21,'hurt',{confirmedHpLoss:10,damageBeforeEffect:10}),
 ]);
 assert.equal(at(r,'attempt',4363)[0].status,'eligible');
 assert.equal(at(r,'blocked',4363).length,0);
 assert.equal(one(r,'hurt',4363,'survival').duration,5);
 assert.equal(one(r,'active',4363,'survival').candidatePreventedDamage,60);
 assert.equal(one(r,'heal',4363,'survival').requestedHp,15);assert.equal(one(r,'heal',4363,'survival').appliedHp,5);
 assert.equal(at(r,'double',4363)[0].status,'excluded');
 assert.equal(one(r,'last',4363,'survival').requestedHp,15);
 assert.equal(at(r,'late',4363).length,0);
 assert.equal(at(r,'heal-late',4363)[0].status,'excluded');
 assert.equal(one(r,'next',4363,'survival').until,26);
});

test('4403 explicit confirmed kill, actual per-skill remaining time, short-gap uncertainty and rolling budget',()=>{
 const kill=(id,t,kind='normal',fields={})=>evt(id,t,'kill',{targetId:id,targetKind:kind,cause:'ordinary',...fields});
 const r=run([card(4403,8)],[
  kill('a',1,'normal',{cooldowns:{a:.1,b:3}}),kill('b',1.25),kill('c',1.5),kill('d',1.75),
  kill('e',2.1,'elite',{cooldowns:{a:2,b:8}}),
  kill('f',2.2),kill('g',2.7),kill('h',3.8),
 ]);
 const cuts=at(r,'a',4403,'cooldown');assert.equal(cuts[0].detail.appliedSeconds,.1);near(cuts[1].detail.requestedSeconds,.1384);
 near(one(r,'d',4403,'cooldown').requestedSeconds,.5-.1384*3);
 assert.deepEqual(at(r,'e',4403,'cooldown').map(x=>x.detail.appliedSeconds),[2,3]);
 assert.equal(at(r,'f',4403)[0].status,'unknown');assert.equal(at(r,'g',4403)[0].status,'unknown');
 near(one(r,'h',4403,'cooldown').requestedSeconds,.1384);
});

test('4994 explicit RNG, big kill mode, no recursive/dead target, exact pair set',()=>{
 const kill=(id,t,kind='normal',fields={})=>evt(id,t,'kill',{targetId:'killed',targetKind:kind,cause:'ordinary',
  averageHit:100,targets:[target('killed',0),target('a',2),target('b',3.5),target('dead',1,'normal',false),target('far',3.6)],...fields});
 const r=run([card(4994),card(4995)],[
  kill('unknown',1),kill('small',2,'normal',{roll:.38}),kill('fail',3,'normal',{roll:.4}),
  kill('big',4,'elite'),kill('recursive',5,'boss',{cause:'firecracker4994'}),kill('cause',6,'boss',{cause:'unknown'}),
 ],'pvp');
 assert.equal(at(r,'unknown',4994)[0].status,'eligible');
 near(one(r,'small',4994,'damage').amount,213);
 assert.equal(at(r,'fail',4994)[0].status,'excluded');
 assert.deepEqual(at(r,'big',4994,'damage').map(x=>x.detail.targetId),['a','b']);
 near(at(r,'big',4994,'damage')[0].detail.amount,284);
 near(one(r,'big',4994,'modifier').factor,1.1704);
 assert.equal(at(r,'recursive',4994)[0].status,'excluded');
 assert.equal(at(r,'cause',4994)[0].status,'unknown');
});

test('4995 random branch unknown, exact set cadence, explicit heal and one next-main multiplier with competitive reduction',()=>{
 const interval=(id,t,choice,fields={})=>evt(id,t,'interval',{canonicalId:4995,choice,...fields});
 const r=run([card(4994),card(4995)],[
  interval('early',14,'damage'),interval('unknown',15),evt('unknown-hit',16,'main-attack',{damageBeforeEffect:100}),
  interval('heal',30,'heal',{maxHp:1000,hpBefore:900}),interval('buff',45,'damage'),interval('main',60,'next-main'),
  evt('main1',61,'main-attack',{damageBeforeEffect:100}),evt('main2',62,'main-attack',{damageBeforeEffect:100}),
  interval('pending1',75,'next-main'),interval('pending2',90,'next-main'),evt('overlap-hit',91,'main-attack',{damageBeforeEffect:100}),
 ],'world-boss');
 assert.equal(at(r,'early',4995)[0].status,'unknown');
 assert.equal(one(r,'unknown',4995,'eligibility').alternatives.length,3);
 assert.equal(at(r,'unknown-hit',4995)[0].status,'unknown');
 assert.equal(one(r,'heal',4995,'survival').appliedHp,100);
 near(one(r,'buff',4995,'modifier').factor,1.213);
 near(one(r,'main1',4995,'modifier').factor,2.065);near(one(r,'main1',4995,'modifier').incrementDamage,106.5);
 assert.equal(at(r,'main2',4995).length,0);
 assert.equal(at(r,'overlap-hit',4995)[0].status,'unknown');
});

test('4996 fatal protection requires HP >1 and true fatal hit; frost radius, nonboss freeze, restricted mode, cooldown',()=>{
 const hurt=(id,t,fields)=>evt(id,t,'hurt',{maxHp:1000,averageHit:100,targets:[target('near',3.5),target('boss',2,'boss'),target('far',3.51)],...fields});
 const r=run([card(4996)],[
  hurt('unknown',1,{}),hurt('safe',2,{hpBefore:100,damageBeforeEffect:99}),hurt('one',3,{hpBefore:1,damageBeforeEffect:100}),
  hurt('fatal',4,{hpBefore:100,damageBeforeEffect:100}),hurt('cooldown',5,{hpBefore:50,damageBeforeEffect:51}),
  hurt('ready',124,{hpBefore:50,damageBeforeEffect:51}),
 ],'battlefield');
 assert.equal(at(r,'unknown',4996)[0].status,'unknown');
 assert.equal(at(r,'safe',4996)[0].status,'excluded');assert.equal(at(r,'one',4996)[0].status,'excluded');
 assert.equal(one(r,'fatal',4996,'survival').retainedHp,1);
 assert.equal(one(r,'fatal',4996,'control').targetId,'near');
 assert.deepEqual(at(r,'fatal',4996,'damage').map(x=>x.detail.targetId),['near','boss']);
 near(at(r,'fatal',4996,'damage')[0].detail.amount,326.6);
 assert.equal(at(r,'cooldown',4996)[0].status,'excluded');
 assert.equal(one(r,'ready',4996,'survival').retainedHp,1);
});

test('4357 execute eligibility never invents death; only explicit execute kill stacks; elite, boss and expiry',()=>{
 const hit=(id,t,kind,hp)=>evt(id,t,'hit',{targetId:id,targetKind:kind,maxTargetHp:1000,hpAtExecuteCheck:hp});
 const kill=(id,t,kind,cause)=>evt(id,t,'kill',{targetId:id,targetKind:kind,cause});
 const r=run([card(4357)],[
  hit('eligible',1,'normal',80),hit('boss',2,'boss',1),hit('not',3,'normal',81),
  kill('normal-kill',4,'normal','ordinary'),kill('execute-kill',5,'normal','execute4357'),
  kill('elite-kill',6,'elite','execute4357'),kill('boss-kill',7,'boss','execute4357'),
  kill('later',12,'normal','execute4357'),
 ]);
 assert.equal(at(r,'eligible',4357)[0].status,'eligible');assert.equal(at(r,'eligible',4357,'modifier').length,0);
 assert.equal(at(r,'boss',4357)[0].status,'excluded');assert.equal(at(r,'not',4357)[0].status,'excluded');
 assert.equal(at(r,'normal-kill',4357).length,0);
 assert.equal(one(r,'execute-kill',4357,'modifier').stacks,1);
 assert.equal(one(r,'elite-kill',4357,'modifier').stacks,4);
 assert.equal(at(r,'boss-kill',4357)[0].status,'excluded');
 assert.equal(one(r,'later',4357,'modifier').stacks,1);
});

test('4991 requires explicit RNG, learned skill selection, chain damage basis and ordered targets; set uses known HP',()=>{
 const basic=(id,t,fields)=>evt(id,t,'basic-hit',fields);
 const r=run([card(4991),card(4989)],[
  basic('unknown-hp',1,{roll:.1}),
  basic('unknown-rng',2,{hpBefore:100,maxHp:1000}),
  basic('unknown-cd',2.2,{roll:.1,hpBefore:100,maxHp:1000}),
  basic('not-learned',3.1,{roll:.1,hpBefore:100,maxHp:1000,learnedSkillIds:['known'],selectedSkillId:'unknown'}),
  basic('proc',4,{roll:.29,hpBefore:100,maxHp:1000,learnedSkillIds:['known'],selectedSkillId:'known',skillDamageBeforeEffect:100,
   chainBaseDamage:10,chainTargets:[target('a',5),target('b',5.01),target('c',1)]}),
  basic('cooldown',4.5,{roll:.1,hpBefore:100,maxHp:1000}),
  basic('ordinary-fail',5,{roll:.29,hpBefore:1000,maxHp:1000}),
 ]);
 assert.equal(at(r,'unknown-hp',4991)[0].status,'unknown');
 assert.equal(at(r,'unknown-rng',4991)[0].status,'eligible');
 assert.equal(at(r,'unknown-cd',4991)[0].status,'unknown');
 assert.equal(at(r,'not-learned',4991)[0].status,'unknown');
 near(one(r,'proc',4991,'modifier').resultDamage,97.98);
 near(one(r,'proc',4991,'damage').amount,35.926);
 assert.equal(at(r,'cooldown',4991)[0].status,'excluded');
 assert.equal(at(r,'ordinary-fail',4991)[0].status,'excluded');
});

test('unknown duplicate and unsupported / unresolved identity stay explicit, no mutation or invalid values',()=>{
 const scenario={schema:EFFECT_V3_SCHEMA,mode:'ordinary',cards:[card(4363),card(4969),card(4430),card(999999)],events:[start,evt('hit',1,'hurt',{confirmedHpLoss:1})]};
 const before=structuredClone(scenario),result=simulateEffectV3(scenario);
 assert.deepEqual(scenario,before);
 assert.equal(result.unresolved.length,1);assert.equal(result.rows.length,3);
 assert.ok(result.rows.every(x=>x.status==='unknown'));
 assert.throws(()=>run([card(4144)],[evt('bad',1,'revive',{averageHit:Infinity})]),/operand/);
 assert.throws(()=>run([card(4144)],[evt('bad',1,'revive',{averageHit:1e100})]),/operand/);
 assert.throws(()=>run([card(4144)],[evt('dupe',1,'revive'),evt('dupe',2,'revive')]),/order/);
 assert.throws(()=>run([card(4144)],[evt('bad',1,'hurt',{hpBefore:10,maxHp:5})]),/HP exceeds/);
});

test('frost set chained source context and mode uncertainty remain separate from stomp and base burst',()=>{
 const event=evt('fatal',5,'hurt',{hpBefore:100,maxHp:500,damageBeforeEffect:101,averageHit:100,targets:[target('a',1)],
  chainTargets:[target('b',4),target('c',4),target('d',4),target('e',4)]});
 const cards=[card(4996),card(4462)];
 const ordinary=run(cards,[event]);
 const damage=at(ordinary,'fatal',4996,'damage');
 assert.equal(damage.length,4);assert.ok(damage.every(row=>row.relatedSources[0].registryId===4462));
 assert.deepEqual(damage.slice(1).map(row=>row.detail.targetId),['b','c','d']);
 near(damage[1].detail.amount,326.6);
 const restricted=run(cards,[event],'pvp');
 assert.equal(at(restricted,'fatal',4996,'damage').length,1);
 assert.ok(at(restricted,'fatal',4996).some(row=>row.status==='unknown'&&row.detail.mechanic==='長夜寒冬'));
});
