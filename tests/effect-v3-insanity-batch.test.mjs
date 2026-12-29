import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateEffectV3InsanityBatch,EFFECT_V3_INSANITY_SCHEMA,EFFECT_V3_INSANITY_IMPLEMENTED} from '../src/effect-v3-insanity-batch.ts';
import registry from '../src/data/hans-card-abilities.json' with {type:'json'};
const card=(catalogId,level=1,slotId='s-'+catalogId,equippedBy='player')=>({catalogId,level,slotId,equippedBy});
const start={id:'start',kind:'start',time:0,evidence:'scenario'};
const ev=(id,time,kind,fields={})=>({id,time,kind,evidence:'scenario',...fields});
const kill=(id,time,fields={})=>ev(id,time,'kill',{targetId:id,targetKind:'normal',cause:'ordinary',...fields});
const target=(id,distance,alive=true,kind='normal')=>({id,distance,kind,alive});
const spawn=(id,t,source,parentEventId,fields={})=>ev(id,t,'spawn',{source,parentEventId,entityId:id,...fields});
const run=(cards,events=[],mode='ordinary',setPolicy='external')=>simulateEffectV3InsanityBatch({schema:EFFECT_V3_INSANITY_SCHEMA,mode,cards,events:[start,...events],setPolicy});
const rows=(r,eventId,id,kind)=>r.rows.filter(x=>x.eventId===eventId&&x.canonicalId===id&&(!kind||x.detail.kind===kind));
const one=(r,eventId,id,kind)=>{const list=rows(r,eventId,id,kind);assert.equal(list.length,1,JSON.stringify(list));return list[0].detail;};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('six exact canonical cards and all 22 registry levels, full catalog ID and card actor',()=>{
 for(const id of EFFECT_V3_INSANITY_IMPLEMENTED)for(let level=1;level<=22;level++){
  const c=run([card(id,level)]).cards[0];
  assert.equal(c.support,'implemented');assert.deepEqual(c.params,registry[id].levels[level-1]);assert.equal(c.registryId,id);
  assert.equal(c.provenance.runtimeVerified,false);
 }
 const c=run([card(34004685,17,'s','mercenary')]).cards[0];
 assert.equal(c.catalogId,34004685);assert.equal(c.registryId,4685);assert.equal(c.equippedBy,'mercenary');
 assert.deepEqual(c.params,registry[4685].levels[16]);
});

test('4683 confirmed incoming hit, explicit basis and boss attacker; owner cost on mercenary',()=>{
 const r=run([card(4683,1,'merc','mercenary')],[
  ev('attempt',1,'hurt',{actor:'mercenary',confirmedHit:false,attackerId:'boss',attackerKind:'boss',reflectBasisDamage:100}),
  ev('unknown',2,'hurt',{actor:'mercenary',confirmedHit:true,attackerId:'boss',attackerKind:'boss'}),
  ev('player-hurt',3,'hurt',{confirmedHit:true,attackerId:'boss',attackerKind:'boss',reflectBasisDamage:100}),
  ev('reflect',4,'hurt',{actor:'mercenary',confirmedHit:true,attackerId:'boss',attackerKind:'boss',reflectBasisDamage:100}),
 ]);
 const cost=one(r,'start',4683,'penalty');assert.equal(cost.owner,'player');near(cost.factor,1.06);
 assert.equal(rows(r,'attempt',4683)[0].status,'excluded');assert.equal(rows(r,'unknown',4683)[0].status,'unknown');
 assert.equal(rows(r,'player-hurt',4683).length,0);
 assert.equal(one(r,'reflect',4683,'target-damage').amount,120);
 assert.equal(rows(r,'reflect',4683,'target-damage')[0].actor,'mercenary');
});

test('4684 explicit 20 kills and linked transformation, active/post owner costs and no splash outside active window',()=>{
 const events=Array.from({length:20},(_,i)=>kill('k'+(i+1),i+1));
 events.push(ev('before',20,'basic-hit',{hitDamage:100,splashTargets:[target('a',1)]}),
  ev('transform',20,'transform',{parentKillId:'k20'}),ev('splash',21,'basic-hit',{hitDamage:100,splashTargets:[target('a',1),target('dead',1,false)]}),
  kill('during',22),ev('after',27,'basic-hit',{hitDamage:100,splashTargets:[target('a',1)]}),kill('unknown-counter',28),
  kill('rebase',29,{bullCounterBefore:0}));
 const r=run([card(4684)],events);
 assert.equal(one(r,'k19',4684,'counter').thresholdMet,false);assert.equal(one(r,'k20',4684,'counter').thresholdMet,true);
 assert.equal(rows(r,'before',4684)[0].status,'excluded');
 assert.equal(one(r,'transform',4684,'modifier').factor,1.3);
 const penalties=rows(r,'transform',4684,'penalty').map(x=>x.detail);
 assert.deepEqual(penalties.map(x=>[x.stat,x.factor,x.from,x.until]),[['move-speed',.75,20,27],['damage',.8,27,30]]);
 assert.equal(one(r,'splash',4684,'target-damage').amount,50);
 assert.equal(rows(r,'during',4684)[0].status,'unknown');assert.equal(rows(r,'after',4684)[0].status,'excluded');
 assert.equal(rows(r,'unknown-counter',4684)[0].status,'unknown');assert.equal(one(r,'rebase',4684,'counter').after,1);
});

test('4685 explicit RNG, linked servant spawn, nonfatal owner HP cost, explicit bite cadence and actor',()=>{
 const events=[
  kill('no-roll',1,{actor:'mercenary'}),spawn('unknown-spawn',1,4685,'no-roll',{actor:'mercenary',ownerHpBefore:100}),
  kill('fail',2,{actor:'mercenary',rolls:{4685:.8}}),
  kill('proc',3,{actor:'mercenary',rolls:{4685:.1}}),spawn('servant',3,4685,'proc',{actor:'mercenary',ownerHpBefore:1.01}),
  ev('early',3.2,'tick',{actor:'mercenary',source:4685,entityId:'servant',averageHit:100,selectedTarget:target('a',1)}),
  ev('bite',4.2,'tick',{actor:'mercenary',source:4685,entityId:'servant',averageHit:100,selectedTarget:target('a',10)}),
  ev('fast',4.5,'tick',{actor:'mercenary',source:4685,entityId:'servant',averageHit:100,selectedTarget:target('a',1)}),
  kill('self-kill',5,{actor:'mercenary',cause:'servant4685',rolls:{4685:0}}),
  ev('expired',13.1,'tick',{actor:'mercenary',source:4685,entityId:'servant',averageHit:100,selectedTarget:target('a',1)}),
 ];
 const r=run([card(4685,1,'merc','mercenary')],events);
 assert.equal(rows(r,'no-roll',4685)[0].status,'unknown');assert.equal(rows(r,'unknown-spawn',4685)[0].status,'unknown');
 assert.equal(rows(r,'fail',4685)[0].status,'excluded');assert.equal(rows(r,'proc',4685,'spawn-opportunity')[0].status,'eligible');
 const cost=one(r,'servant',4685,'penalty');assert.equal(cost.owner,'player');near(cost.effectiveAmount,.01);
 assert.equal(one(r,'servant',4685,'entity').until,13);
 assert.equal(rows(r,'early',4685)[0].status,'unknown');assert.equal(one(r,'bite',4685,'target-damage').amount,60);
 assert.equal(rows(r,'fast',4685)[0].status,'excluded');assert.equal(rows(r,'self-kill',4685)[0].status,'unknown');
 assert.equal(rows(r,'expired',4685)[0].status,'excluded');
});

test('4686 fake chest elite guaranteed/normal RNG, explicit spawn and explosion delay/radius, owner cooldown cost',()=>{
 const t=[target('a',3),target('far',3.01),target('boss',0)];
 const r=run([card(4686)],[
  ev('cast',.5,'cast',{skillId:'a',cooldownBeforePenalty:10}),
  kill('boss',1,{targetKind:'boss'}),spawn('big',1,4686,'boss'),
  ev('early',1.5,'explode',{entityId:'big',averageHit:100,targets:t}),
  ev('burst',2,'explode',{entityId:'big',averageHit:100,targets:t}),
  ev('repeat',2.1,'explode',{entityId:'big',averageHit:100,targets:t}),
  kill('unknown',3),kill('normal-fail',4,{rolls:{4686:.2}}),kill('normal-success',5,{rolls:{4686:.05}}),
  spawn('small',5,4686,'normal-success'),ev('small-burst',6,'explode',{entityId:'small',averageHit:100,targets:t}),
 ]);
 near(one(r,'start',4686,'penalty').factor,1.08);near(one(r,'cast',4686,'penalty').effectiveAmount,.8);
 assert.equal(rows(r,'boss',4686,'spawn-opportunity')[0].status,'eligible');assert.equal(rows(r,'boss',4686,'damage').length,0);
 assert.equal(rows(r,'early',4686)[0].status,'excluded');assert.deepEqual(rows(r,'burst',4686,'damage').map(x=>x.detail.amount),[500]);
 assert.equal(rows(r,'repeat',4686)[0].status,'excluded');assert.equal(rows(r,'unknown',4686)[0].status,'unknown');
 assert.equal(rows(r,'normal-fail',4686)[0].status,'excluded');assert.equal(one(r,'small-burst',4686,'damage').amount,150);
});

test('4687 explicit movement distance, linked trail, explicit speed basis and owner stationary state; no inferred path',()=>{
 const tick=(id,t,fields={})=>ev(id,t,'tick',{source:4687,entityId:'fox',averageHit:100,targets:[target('a',1),target('far',1.1)],...fields});
 const r=run([card(4687)],[
  ev('unknown-move',1,'move'),ev('short',2,'move',{distanceSinceLastTrail:1.49}),
  ev('move',3,'move',{distanceSinceLastTrail:1.5}),spawn('fox',3,4687,'move'),
  tick('unknown-speed',3.5),tick('zero-speed',4,{moveSpeedBonus:0}),tick('explicit-speed',4.5,{effectiveSpeedFactor:1.2}),
  ev('moving',4.6,'movement-state',{ownerStationary:false}),ev('stationary',4.7,'movement-state',{ownerStationary:true}),
  tick('expired',5.6,{moveSpeedBonus:0}),
 ]);
 assert.equal(rows(r,'unknown-move',4687)[0].status,'unknown');assert.equal(rows(r,'short',4687)[0].status,'excluded');
 assert.equal(one(r,'move',4687,'spawn-opportunity').count,1);assert.equal(rows(r,'move',4687,'damage').length,0);
 assert.equal(rows(r,'unknown-speed',4687)[0].status,'unknown');assert.equal(one(r,'zero-speed',4687,'damage').amount,50);
 near(one(r,'explicit-speed',4687,'damage').amount,60);
 assert.equal(rows(r,'moving',4687)[0].status,'excluded');near(one(r,'stationary',4687,'penalty').factor,.85);
 assert.equal(rows(r,'expired',4687)[0].status,'excluded');
});

test('4688 explicit eight-hit threshold, separate heal and shield, natural/moving regen cost only',()=>{
 const events=Array.from({length:8},(_,i)=>ev('h'+(i+1),i+1,'hit',{countsForDrain:true,actorMaxHp:1000,actorHpBefore:995}));
 events.push(ev('regen',9,'regen',{source:'natural',amountBeforePenalty:20}),ev('other',10,'regen',{source:'other',amountBeforePenalty:20}),
  ev('unknown',11,'hit'),ev('counter',12,'hit',{countsForDrain:true}),ev('missing-hp',13,'hit',{countsForDrain:true,drainCounterBefore:7}));
 const r=run([card(4688)],events);
 assert.equal(one(r,'h7',4688,'counter').thresholdMet,false);assert.equal(one(r,'h8',4688,'counter').thresholdMet,true);
 assert.equal(one(r,'h8',4688,'survival').requestedHp,15);assert.equal(one(r,'h8',4688,'survival').appliedHp,5);
 assert.equal(one(r,'h8',4688,'shield').requestedHp,50);
 assert.equal(one(r,'regen',4688,'penalty').effectiveAmount,10);assert.equal(rows(r,'other',4688)[0].status,'excluded');
 assert.equal(rows(r,'unknown',4688)[0].status,'unknown');assert.equal(rows(r,'counter',4688)[0].status,'unknown');
 assert.equal(rows(r,'missing-hp',4688,'eligibility')[0].status,'eligible');
});

test('S8 cost ownership external default, exact local 3/5 tiers and separate max HP, no double application',()=>{
 const three=[card(4683),card(4686),card(4688)],five=[...three,card(4684),card(4685)];
 const external=run(three),local=run(three,[],'ordinary','local-reference'),fiveLocal=run(five,[],'ordinary','local-reference');
 assert.equal(external.setContext.costScale,null);assert.equal(one(external,'start',4683,'penalty').effectiveFraction,null);
 assert.equal(local.setContext.costScale,.5);near(one(local,'start',4683,'penalty').effectiveFraction,.03);
 near(one(local,'start',4686,'penalty').effectiveFraction,.04);near(one(local,'start',4688,'penalty').effectiveFraction,.25);
 assert.equal(fiveLocal.setContext.costScale,0);
 const all=fiveLocal.rows.filter(x=>x.detail.kind==='penalty').map(x=>x.detail);
 assert.equal(all.filter(x=>x.setId==='S8'&&x.stat==='max-hp').length,1);
 assert.equal(all.find(x=>x.stat==='max-hp').factor,.85);assert.ok(all.filter(x=>x.setId===undefined).every(x=>x.effectiveFraction===0));
});

test('S8 7-piece explicit rage only, no inferred rage points, ordinary doubles chance/halves count; restricted disables',()=>{
 const cards=[4683,4684,4685,4686,4687,4688,4689].map(id=>card(id));
 const events=[
  ev('invalid-rage',1,'rage-start',{ragePoints:99,confirmed:true}),
  ev('rage',2,'rage-start',{ragePoints:100,confirmed:true}),
  kill('k',3,{bullCounterBefore:9,rolls:{4685:.2,4686:.15}}),
  ev('hit',4,'hit',{countsForDrain:true,drainCounterBefore:3,actorMaxHp:1000}),
 ];
 const ordinary=run(cards,events,'ordinary','local-reference'),restricted=run(cards,events,'pvp','local-reference');
 assert.equal(ordinary.rows.find(x=>x.eventId==='invalid-rage').status,'unknown');
 assert.equal(ordinary.rows.find(x=>x.eventId==='rage'&&x.detail.kind==='rage').detail.chanceFactor,2);
 assert.equal(ordinary.rows.filter(x=>x.eventId==='rage'&&x.detail.kind==='penalty'&&x.detail.stat==='damage').length,1);
 assert.equal(one(ordinary,'k',4684,'counter').required,10);assert.equal(one(ordinary,'k',4684,'counter').thresholdMet,true);
 assert.equal(one(ordinary,'k',4685,'spawn-opportunity').chance,.24);
 assert.equal(one(ordinary,'k',4686,'spawn-opportunity').chance,.2);
 assert.equal(one(ordinary,'hit',4688,'counter').required,4);assert.equal(one(ordinary,'hit',4688,'shield').requestedHp,50);
 assert.equal(restricted.rows.find(x=>x.eventId==='rage'&&x.detail.kind==='rage').detail.chanceFactor,1);
 assert.equal(one(restricted,'k',4684,'counter').required,20);assert.equal(one(restricted,'k',4684,'counter').thresholdMet,false);
 assert.equal(rows(restricted,'k',4685)[0].status,'excluded');
 assert.equal(rows(restricted,'k',4686)[0].status,'excluded');
 assert.equal(one(restricted,'hit',4688,'counter').required,8);
});

test('duplicate, mixed actor set ambiguity, invalid numeric input and immutable inputs',()=>{
 const s={schema:EFFECT_V3_INSANITY_SCHEMA,mode:'ordinary',setPolicy:'local-reference',
 cards:[card(4683),card(4683,2,'dup'),card(4685,1,'merc','mercenary'),card(4686)],events:[start,kill('k',1)]};
 const before=structuredClone(s),r=simulateEffectV3InsanityBatch(s);
 assert.deepEqual(s,before);assert.equal(r.setContext.costScale,null);
 assert.equal(rows(r,'start',4683).filter(x=>x.detail.mechanic==='duplicate').length,2);
 assert.throws(()=>run([card(4683)],[ev('bad',1,'hurt',{reflectBasisDamage:Infinity})]),/operand/);
 assert.throws(()=>run([card(4685)],[kill('bad',1,{rolls:{4685:1}})]),/kill/);
 assert.throws(()=>run([card(4688)],[ev('bad',1,'hit',{actorMaxHp:100,actorHpBefore:101})]),/HP/);
});

test('unresolved S8 registration cannot silently downgrade possible three-piece set to full base penalty',()=>{
 const r=run([card(4683),card(4686),card(4688,23)],[],'ordinary','local-reference');
 assert.equal(r.unresolved.length,1);assert.equal(r.setContext.costScale,null);
 assert.equal(one(r,'start',4683,'penalty').effectiveFraction,null);
});
