import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateEffectV3FinalBatch,EFFECT_V3_FINAL_SCHEMA,EFFECT_V3_FINAL_IMPLEMENTED,resolveFinalBatchCard,finalDisplayFormula} from '../src/effect-v3-final-batch.ts';
import registry from '../src/data/hans-card-abilities.json' with {type:'json'};
import display from '../src/data/hans-mvp-descriptions.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import sourceMode from '../docs/HANS_V0221_SOURCE.json' with {type:'json'};
import {V0220} from '../src/v0220.ts';
const card=(catalogId,level=1,slotId='s-'+catalogId)=>({catalogId,level,slotId});
const start={id:'start',kind:'start',time:0,evidence:'scenario'};
const ev=(id,time,kind,fields={})=>({id,time,kind,evidence:'scenario',...fields});
const target=(id,distance,alive=true,kind='normal')=>({id,distance,kind,alive});
const run=(cards,events=[],mode='ordinary',catalog=undefined)=>simulateEffectV3FinalBatch({schema:EFFECT_V3_FINAL_SCHEMA,mode,cards,events:[start,...events],skillCatalog:catalog});
const rows=(r,eventId,id,kind)=>r.rows.filter(x=>x.eventId===eventId&&x.canonicalId===id&&(!kind||x.detail.kind===kind));
const one=(r,eventId,id,kind)=>{const list=rows(r,eventId,id,kind);assert.equal(list.length,1,JSON.stringify(list));return list[0].detail;};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const entry=(id,time,fields={})=>ev(id,time,'entry',{entryKind:'first',openingMode:'expedition',...fields});
const pick=(id,time,fields={})=>ev(id,time,'opening-choice',{extraPick:true,confirmedSelection:true,...fields});

test('all five exact identities, 22 registration ranks; structured vs rounded display vs fixed source provenance',()=>{
 for(const id of EFFECT_V3_FINAL_IMPLEMENTED)for(let level=1;level<=22;level++){
  const c=resolveFinalBatchCard(card(id,level));
  assert.equal(c.support,'implemented');assert.equal(c.registryId,id);assert.equal(c.provenance.runtimeVerified,false);
  if(id===4001){
   assert.equal(c.parameterKind,'fixed-opening');assert.equal(c.params.cardPicks,1);assert.equal(c.params.maxPicks,2);
   assert.equal(c.provenance.numericReference,V0220.source.main.sha256);assert.equal(c.provenance.descriptionSourceSha,sourceMode.main.sha256);
  }else{
   assert.deepEqual(c.params,registry[id].levels[level-1]);
   if(id===300244||id===300249){
    assert.equal(c.parameterKind,'reviewed-display-rounded');assert.deepEqual(c.params,{});
    assert.equal(c.displayFormula.sourceText,display.descriptions[id][level-1]);assert.equal(c.displayFormula.precision,'reviewed-display-rounded');
   }else assert.equal(c.parameterKind,'structured');
  }
 }
 assert.equal(resolveFinalBatchCard(card(34004001,17)),null);
 assert.equal(resolveFinalBatchCard(card(340099999,17)),null); // suffix is not the target registry
 assert.equal(resolveFinalBatchCard(card(34300272,17)),null); // no such raid variant in current catalogue
 const exact=resolveFinalBatchCard(card(300272,17));assert.equal(exact.catalogId,300272);assert.equal(exact.registryId,300272);
 assert.equal(finalDisplayFormula(300244,22).coefficient,732.9);assert.equal(finalDisplayFormula(300249,22).coefficient,912.6);
 assert.equal(finalDisplayFormula(300244,23),null);
});

test('300199 explicit timer and radius, nonboss slow/amp, boss applicability unknown, no DPS',()=>{
 const r=run([card(300199)],[
  ev('early',11,'interval',{source:300199,targets:[target('a',1)]}),
  ev('ready',12,'interval',{source:300199,targets:[target('n',3),target('b',2,true,'boss'),target('far',3.01),target('dead',1,false)]}),
  ev('fast',13,'interval',{source:300199,targets:[target('a',1)]}),
  ev('missing',24,'interval',{source:300199}),
 ]);
 assert.equal(rows(r,'early',300199)[0].status,'unknown');
 assert.deepEqual(one(r,'ready',300199,'target-control'),{kind:'target-control',targetId:'n',mechanic:'slow',rate:.3,duration:4,until:16});
 near(one(r,'ready',300199,'target-modifier').factor,1.2352);
 assert.equal(rows(r,'ready',300199,'eligibility')[0].status,'unknown');
 assert.equal(rows(r,'fast',300199)[0].status,'excluded');
 assert.equal(rows(r,'missing',300199)[0].status,'unknown');
 assert.ok(r.rows.every(x=>x.detail.kind!=='damage'));
});

test('300244 reviewed rounded display rate only with explicit trap, raw operand and basis; boss half; no generated ticks',()=>{
 const r=run([card(300244)],[
  ev('no-trap',1,'move',{confirmedTrap:false,targetId:'a',targetKind:'normal'}),
  ev('unknown',2,'move',{targetId:'a',targetKind:'normal',referenceDpsBasis:1000}),
  ev('missing-basis',3,'move',{confirmedTrap:true,targetId:'a',targetKind:'normal',formulaMoveSpeedOperand:.5}),
  ev('normal',4,'move',{confirmedTrap:true,targetId:'a',targetKind:'normal',formulaMoveSpeedOperand:.5,referenceDpsBasis:1000}),
  ev('boss',5,'move',{confirmedTrap:true,targetId:'b',targetKind:'boss',formulaMoveSpeedOperand:.5,referenceDpsBasis:1000}),
 ]);
 assert.equal(rows(r,'no-trap',300244)[0].status,'excluded');assert.equal(rows(r,'unknown',300244)[0].status,'unknown');
 assert.equal(rows(r,'missing-basis',300244)[0].status,'eligible');assert.equal(one(r,'missing-basis',300244,'display-rate').referenceRate,undefined);
 const normal=one(r,'normal',300244,'display-rate');near(normal.referenceRate,497.5);
 near(one(r,'boss',300244,'display-rate').referenceRate,248.75);
 assert.equal(normal.formula.coefficient,7.95);assert.equal(normal.precision,'reviewed-display-rounded');
 assert.ok(r.rows.every(x=>x.detail.kind!=='damage'));
});

test('300249 explicit confirmed hurt and caller raw HP operand; unknown target distribution, no per-target DPS aggregation',()=>{
 const r=run([card(300249)],[
  ev('not-hurt',1,'hurt',{confirmedHurt:false,targetIds:['a']}),
  ev('too-many',2,'hurt',{confirmedHurt:true,targetIds:['a','b','c','d','e','f'],referenceDpsBasis:1000,formulaHpOperand:.5}),
  ev('unknown-operand',3,'hurt',{confirmedHurt:true,targetIds:['a'],referenceDpsBasis:1000}),
  ev('rate',4,'hurt',{confirmedHurt:true,targetIds:['a','b'],referenceDpsBasis:1000,formulaHpOperand:.5}),
 ]);
 assert.equal(rows(r,'not-hurt',300249)[0].status,'excluded');assert.equal(rows(r,'too-many',300249)[0].status,'unknown');
 assert.equal(rows(r,'unknown-operand',300249)[0].status,'eligible');
 const rate=one(r,'rate',300249,'display-rate');
 assert.equal(rate.aggregation,'unresolved');assert.deepEqual(rate.targetIds,['a','b']);assert.equal(rate.formula.targetCap,5);
 near(rate.referenceRate,371.875);
 assert.ok(r.rows.every(x=>x.detail.kind!=='damage'));
});

test('300272 exact 12-hit counter, independent main/splash bases and radius, no inferred counter after unknown',()=>{
 const hit=(id,t,fields={})=>ev(id,t,'hit',{targetId:'main',countsForJudgment:true,...fields});
 const events=Array.from({length:11},(_,i)=>hit('h'+(i+1),i+1));
 events.push(hit('uncounted',11.5,{countsForJudgment:false}),hit('proc',12,{judgmentDamageBasis:100,splashDamageBasis:200,
  splashTargets:[target('main',0),target('a',2),target('far',2.01),target('dead',1,false)]}),
  ev('unknown',13,'hit',{targetId:'main'}),hit('unknown-count',14),hit('rebase',15,{judgmentCounterBefore:11}));
 const r=run([card(300272)],events);
 assert.equal(one(r,'h11',300272,'counter').thresholdMet,false);assert.equal(rows(r,'uncounted',300272)[0].status,'excluded');
 assert.equal(one(r,'proc',300272,'counter').thresholdMet,true);
 near(one(r,'proc',300272,'target-damage').amount,783.84);assert.equal(one(r,'proc',300272,'damage').amount,100);
 assert.equal(rows(r,'unknown',300272)[0].status,'unknown');assert.equal(rows(r,'unknown-count',300272)[0].status,'unknown');
 assert.equal(one(r,'rebase',300272,'counter').thresholdMet,true);assert.equal(rows(r,'rebase',300272,'target-damage').length,0);
});

test('4001 fixed nonstacking opening grant, updated modes, rebirth and no inferred selected skill',()=>{
 for(const [mode,openingMode] of [['ordinary','expedition'],['ordinary','raid'],['ordinary','tower'],['world-boss','world-boss']]){
  const r=run([card(4001,1),card(4001,12,'duplicate')],[entry('entry',0,{openingMode,rebirth:10,roleJobId:'guillotine_cross'})],mode,skills);
  assert.equal(rows(r,'start',4001)[0].status,'excluded');
  const grant=one(r,'entry',4001,'opening-picks');
  assert.equal(grant.cardAdditionalPicks,1);assert.equal(grant.rebirthAdditionalPicks,1);assert.equal(grant.totalAdditionalPicks,2);
  assert.equal(grant.roleRegistryVerified,true);assert.equal(grant.skillPoolKnown,false);
  assert.ok(r.rows.every(x=>x.detail.kind!=='opening-choice'&&x.detail.kind!=='damage'));
 }
 for(const mode of ['pvp','guild-war','battlefield']){
  const r=run([card(4001)],[entry('entry',0,{openingMode:mode,rebirth:15})],mode);
  assert.equal(rows(r,'entry',4001)[0].status,'excluded');
 }
 const r=run([card(4001)],[entry('entry',0,{rebirth:9}),entry('reconnect',1,{entryKind:'reconnect',rebirth:9})]);
 assert.equal(one(r,'entry',4001,'opening-picks').totalAdditionalPicks,1);
 assert.equal(rows(r,'reconnect',4001)[0].status,'excluded');
 const continuation=run([card(4001)],[entry('entry',0,{openingMode:'tower',entryKind:'tower-continuation',rebirth:10})]);
 assert.equal(rows(continuation,'entry',4001)[0].status,'excluded');
 const unknown=run([card(4001)],[entry('entry',0,{openingMode:'unknown',rebirth:10})]);
 assert.equal(rows(unknown,'entry',4001)[0].status,'unknown');
});

test('4001 explicit extra choice exact role ancestry and actual offered IDs, capacity and unknown consumption',()=>{
 const r=run([card(4001)],[entry('entry',0,{roleJobId:'guillotine_cross',rebirth:10}),
  pick('bad-offer',.1,{selectedSkillId:'rolling_cutter',offeredSkillIds:['cross_impact']}),
  pick('blocked-unknown',.2,{selectedSkillId:'rolling_cutter',offeredSkillIds:['rolling_cutter']}),
  pick('valid',.3,{selectedSkillId:'rolling_cutter',offeredSkillIds:['rolling_cutter'],extraPicksAlreadyConsumed:0}),
  pick('wrong-job',.4,{selectedSkillId:'firebolt',offeredSkillIds:['firebolt']}),
  pick('valid2',.5,{selectedSkillId:'cross_impact',offeredSkillIds:['cross_impact'],extraPicksAlreadyConsumed:1}),
  pick('third',.6,{selectedSkillId:'dark_claw',offeredSkillIds:['dark_claw']}),
 ],'ordinary',skills);
 assert.equal(rows(r,'bad-offer',4001)[0].status,'unknown');assert.equal(rows(r,'blocked-unknown',4001)[0].status,'unknown');
 assert.equal(one(r,'valid',4001,'opening-choice').skillId,'rolling_cutter');
 assert.equal(rows(r,'wrong-job',4001)[0].status,'unknown');assert.equal(one(r,'valid2',4001,'opening-choice').extraPickOrdinal,2);
 assert.equal(rows(r,'third',4001)[0].status,'excluded');
 const unknownRebirth=run([card(4001)],[entry('entry',0,{roleJobId:'guillotine_cross'}),
  pick('first',.1,{selectedSkillId:'rolling_cutter',offeredSkillIds:['rolling_cutter']}),
  pick('second',.2,{selectedSkillId:'dark_claw',offeredSkillIds:['dark_claw']})],'ordinary',skills);
 assert.equal(one(unknownRebirth,'entry',4001,'opening-picks').totalAdditionalPicks,null);
 assert.equal(one(unknownRebirth,'first',4001,'opening-choice').extraPickOrdinal,1);
 assert.equal(rows(unknownRebirth,'second',4001)[0].status,'unknown');
 const noRegistry=run([card(4001)],[entry('entry',0,{roleJobId:'guillotine_cross',rebirth:10}),pick('pick',.1,{selectedSkillId:'rolling_cutter',offeredSkillIds:['rolling_cutter']})]);
 assert.equal(rows(noRegistry,'pick',4001)[0].status,'unknown');
});

test('invalid identities, operands, mode conflict and no input mutation',()=>{
 const s={schema:EFFECT_V3_FINAL_SCHEMA,mode:'pvp',cards:[card(4001),card(999999)],events:[start,entry('wrong',0,{openingMode:'raid',rebirth:10})]};
 const before=structuredClone(s),r=simulateEffectV3FinalBatch(s);
 assert.deepEqual(s,before);assert.equal(r.unresolved.length,1);assert.equal(rows(r,'wrong',4001)[0].status,'unknown');
 assert.throws(()=>run([card(300244)],[ev('bad',1,'move',{referenceDpsBasis:Infinity})]),/operand/);
 assert.throws(()=>run([card(300249)],[ev('bad',1,'hurt',{targetIds:['a','a']})]),/target/);
 assert.throws(()=>run([card(4001)],[entry('bad',0,{rebirth:3.5})]),/entry/);
});
