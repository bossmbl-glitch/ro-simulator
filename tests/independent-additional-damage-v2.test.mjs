import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {INDEPENDENT_ADDITIONS_SCHEMA,INDEPENDENT_ADDITIONS_IDS,INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA,INDEPENDENT_ADDITIONS_EXTENDED_IDS,
 independentAdditionConfigurationKey,independentAdditionalDamage,extendedIndependentAdditionConfigurationKey,extendedIndependentAdditionalDamage} from '../src/independent-additional-damage.ts';
const opts=cardOptions(catalog.cards,catalog.lapRules,'guillotine_cross');
const card=(catalogId,slotId='slot-'+catalogId)=>{const option=opts.find(c=>c.card.id===catalogId&&c.key===catalogId+':0:1');assert.ok(option);return {slotId,catalogId,key:option.key,lap:option.lap,plus:option.plus};};
const root={captureId:'v2-capture',roleId:'role-a',schemeId:'scheme-2',actorId:'player-a',mode:'ordinary'};
const target=(id='live-a',distance=1,alive=true)=>({id,kind:'normal',distance,alive});
const common=(id,time,originId,targets=[target()])=>({id,time,evidence:'scenario',confirmed:true,originId,basisId:'avg-v2',targetListConfirmed:true,targets});
const kill=(id,time,frozenAtDeath,roll,targets=[target()])=>({...common(id,time,'dead-'+id,targets),kind:'kill',targetId:'dead-'+id,targetKind:'normal',cause:'ordinary',checks:{'4318':{frozenAtDeath},'4994':{roll}}});
const revive=(time=3,targets=[target()])=>({...common('revive',time,root.actorId,targets),kind:'revive',checks:{'4144':{firstRevivalConfirmed:true}}});
const check=(id,time,ctx={},targets=[target()])=>({...common(id,time,root.actorId,targets),kind:'health-check',checks:{'4372':{confirmedCheck:true,hpAtCheck:490,maxHp:1000,readyBefore:true,independentBurstRuleConfirmed:true,protectionResolved:true,...ctx}}});
const identity=(ids=INDEPENDENT_ADDITIONS_EXTENDED_IDS)=>({...root,cards:ids.map(id=>card(id))});
const manifest=(id=identity(),events=[kill('freeze',1,true,.9),kill('fire',2,false,0),revive(),check('shield',7)],duration=40)=>({...id,schema:INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA,duration,evidence:'scenario',completeSpecialRosterConfirmed:true,explicitRelevantEventStreamConfirmed:true,noFeedbackConfirmed:true,basis:{id:'avg-v2',configurationKey:extendedIndependentAdditionConfigurationKey(id),amount:100,kind:'average-hit',unit:'damage',confirmedPreEffects:true},events});
const denied=(x,match)=>{const r=extendedIndependentAdditionalDamage(x);assert.equal(r.status,'rejected',r.reason);assert.match(r.reason,match);assert.equal(r.subtotal,null);assert.equal(r.manifestEvidence,null);assert.equal(r.v2Dps,null);assert.equal(r.fullDamage,null);assert.deepEqual(r.rows,[]);assert.deepEqual(r.notCounted,[]);};
test('extended four-card single manifest includes 4372 only as explicitly ready shield burst: 300+213+800+200',()=>{
 const input=manifest(),before=structuredClone(input),r=extendedIndependentAdditionalDamage(input);
 assert.equal(r.status,'subtotal',r.reason);assert.equal(r.subtotal,1513);assert.deepEqual(r.rows.map(x=>[x.eventId,x.card.catalogId,x.amount]),[['freeze',4318,300],['fire',4994,213],['revive',4144,800],['shield',4372,200]]);
 const shield=r.rows.at(-1);
 assert.equal(shield.sourceSchema,'jerry-effect-events-survival-batch-v3.1');assert.equal(shield.originId,root.actorId);
 assert.equal(shield.basisId,'avg-v2');assert.equal(shield.base,100);assert.equal(shield.multiplier,2);assert.equal(shield.provenance.runtimeVerified,false);
 assert.ok(r.notCounted.some(x=>x.cardId===4372&&x.kind==='shield'&&/absorption not computed/.test(x.reason)));
 assert.ok(r.notCounted.some(x=>x.cardId===4144&&x.kind==='survival'));
 assert.deepEqual(r.manifestEvidence,before);assert.ok(Object.isFrozen(r.manifestEvidence.events[3].checks['4372']));
 assert.equal(r.v2Dps,null);assert.equal(r.fullDamage,null);assert.deepEqual(input,before);
});
test('v1 exact allowlist/result shape and 1313 are unchanged; v2 requires its own scope key',()=>{
 assert.deepEqual(INDEPENDENT_ADDITIONS_IDS,[4144,4318,4994]);assert.deepEqual(INDEPENDENT_ADDITIONS_EXTENDED_IDS,[4144,4318,4994,4372]);
 const legacy=identity(INDEPENDENT_ADDITIONS_IDS),events=[kill('freeze',1,true,.9),kill('fire',2,false,0),revive()];
 const m=manifest(legacy,events),v1={...m,schema:INDEPENDENT_ADDITIONS_SCHEMA,basis:{...m.basis,configurationKey:independentAdditionConfigurationKey(legacy)}};
 const r=independentAdditionalDamage(v1);assert.equal(r.subtotal,1313);assert.ok(!Object.hasOwn(r,'manifestEvidence'));
 assert.notEqual(v1.basis.configurationKey,m.basis.configurationKey);
 denied({...m,basis:v1.basis},/basis/);
 const still=extendedIndependentAdditionalDamage(m);assert.equal(still.subtotal,1313);
 assert.equal(independentAdditionalDamage(manifest()).status,'rejected');
 assert.throws(()=>independentAdditionConfigurationKey(identity()),/roster|Unregistered/);
});
test('living HP strictly below threshold, explicit ready/no-ready and documented cooldown; reject contradictory readiness',()=>{
 const only=identity([4372]);
 for(const ctx of [{hpAtCheck:500},{hpAtCheck:0},{readyBefore:false}]){
  const r=extendedIndependentAdditionalDamage(manifest(only,[check('excluded',1,ctx)]));assert.equal(r.status,'no-positive',r.reason);assert.equal(r.subtotal,null);
 }
 const low=extendedIndependentAdditionalDamage(manifest(only,[check('burst',1),check('not-ready',2,{readyBefore:false})]));
 assert.equal(low.subtotal,200,low.reason);assert.ok(low.notCounted.some(x=>x.eventId==='not-ready'&&x.status==='excluded'));
 denied(manifest(only,[check('burst',1),check('too-early',2)]),/Required effect operation unresolved.*cooldown/);
 const at=extendedIndependentAdditionalDamage(manifest(only,[check('burst',1),check('boundary',26)]));assert.equal(at.subtotal,400,at.reason);
});
test('missing HP/readiness/check/origin/protection, invalid geometry or unsupported hurt event cannot yield partial subtotal',()=>{
 const m=manifest(),earlier=m.events.slice(0,3);
 for(const ctx of [{hpAtCheck:undefined},{maxHp:0},{hpAtCheck:1001},{readyBefore:undefined},{confirmedCheck:false},{independentBurstRuleConfirmed:false},{protectionResolved:false}]){
  denied({...m,events:[...earlier,check('invalid',7,ctx)]},/Explicit HP check/);
 }
 denied({...m,events:[...earlier,{...check('wrong-origin',7),originId:'other'}]},/player origin/);
 denied({...m,events:[...earlier,{...check('missing-target',7),targetListConfirmed:false}]},/Invalid.*event/);
 denied({...m,events:[...earlier,check('duplicate-target',7,{},[target(),target()])]},/duplicate or inconsistent target/);
 denied({...m,events:[...earlier,{...check('hurt',7),kind:'hurt'}]},/Invalid.*event/);
 denied({...m,events:[...earlier,{...check('wrong-basis',7),basisId:'other-basis'}]},/out-of-window event/);
});
test('reject both protection overlap directions and same-time health/revive even different targets; allow exact expiry boundaries',()=>{
 const two=identity([4144,4372]);
 denied(manifest(two,[revive(1,[target('revive-target')]),check('health',2,{},[target('shield-target')])]),/Overlapping revival immunity/);
 denied(manifest(two,[check('shield',1,{},[]),revive(2,[target('revive-target')])]),/Overlapping revival immunity/);
 denied(manifest(two,[revive(1,[target('revive-target')]),check('same',1,{hpAtCheck:700},[target('shield-target')])]),/Overlapping revival immunity/);
 const atImmunityEnd=extendedIndependentAdditionalDamage(manifest(two,[revive(1),check('at-end',4)]));assert.equal(atImmunityEnd.subtotal,1000,atImmunityEnd.reason);
 const atShieldEnd=extendedIndependentAdditionalDamage(manifest(two,[check('shield',1),revive(7)]));assert.equal(atShieldEnd.subtotal,1000,atShieldEnd.reason);
});
test('same target same time cross-card positive overlap refuses; other basis card/duplicate/alias/undeclared checks rejected',()=>{
 const m=manifest();
 denied({...m,events:[kill('freeze',1,true,.9),check('same-target',1)]},/Overlapping positive/);
 denied({...m,cards:[card(4318),card(4305)]},/Unregistered/); // triggering hit not a shared average-hit basis
 denied({...m,cards:[card(4372),card(4372,'duplicate')]},/duplicate/);
 denied({...m,cards:[card(4372),{slotId:'alias',catalogId:34004372,key:'34004372:0',lap:null,plus:0}]},/alias/);
 const old=identity(INDEPENDENT_ADDITIONS_IDS);
 denied(manifest(old,[check('not-equipped',3)]),/undeclared \/ unequipped/);
 const only=identity([4372]);
 denied(manifest(only,[{...check('extra',1),checks:{...check('extra',1).checks,'4318':{frozenAtDeath:true}}}]),/undeclared/);
});
