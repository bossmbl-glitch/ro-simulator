import assert from 'node:assert/strict';
import test from 'node:test';
import {EFFECT_V3_SCHEMA} from '../src/effect-v3-event-contract.ts';
import {simulateBoundlessSecondaryV3 as simulate,EFFECT_V3_BOUNDLESS_SECONDARY_IDS} from '../src/effect-v3-boundless-secondary.ts';
const t=(id='target',distance=1,alive=true)=>({id,distance,kind:'normal',alive});
const event=(id,time,kind,extra={})=>({id,time,kind,evidence:'scenario',...extra});
const run=(cards,events,mode='ordinary')=>simulate({schema:EFFECT_V3_SCHEMA,mode,
 cards:cards.map((c,i)=>typeof c==='number'?{slotId:'s'+i,catalogId:c,level:1}:{slotId:'s'+i,...c}),
 events:[event('start',0,'start'),...events]});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
test('guardian exact displayed rounded coefficient, prior-hit condition, no damage tick or inferred key effect',()=>{
 const valid={previousHitConfirmed:true,target:t(),dps:100,penetrationRatio:.2,keyEffectActive:false};
 const r=run([27304],[event('a',1,'guardian-key',valid),event('b',2,'guardian-key',{...valid,previousHitConfirmed:false}),
 event('c',3,'guardian-key',{...valid,keyEffectActive:undefined}),event('d',4,'guardian-key',{...valid,dps:undefined})]);
 assert.deepEqual(r.rows.map(x=>x.status),['modeled','excluded','unknown','unknown']);
 const a=r.rows[0];assert.equal(a.detail.kind,'dps-reference');near(a.detail.rate,39.4);assert.equal(a.parameterSource,'display-rounded-description');
 assert.equal(a.parameters.displayCoefficient,14.7);assert.equal(a.formula.unit,'dps-reference');assert.equal(a.provenance.runtimeVerified,false);
 const high=run([{catalogId:27304,level:22}],[event('a',1,'guardian-key',valid)]);
 assert.equal(high.rows[0].parameters.displayCoefficient,1353.5);near(high.rows[0].detail.rate,2717);
});
test('prayer uses actual HP ratio, exact interval and single live target range',()=>{
 const valid={target:t(),dps:100,hpBefore:50,maxHp:100,keyEffectActive:false};
 const r=run([27310],[event('a',10,'prayer-light',valid),event('b',19,'prayer-light',valid),event('c',20,'prayer-light',{...valid,target:t('far',13)}),
 event('d',20,'prayer-light',valid),event('e',30,'prayer-light',{...valid,hpBefore:undefined})]);
 assert.deepEqual(r.rows.map(x=>x.status),['modeled','excluded','excluded','modeled','unknown']);
 near(r.rows[0].detail.rate,354);assert.equal(r.rows[0].detail.kind,'dps-reference');assert.equal(r.rows[0].formula.inputs.ratio,.5);
 assert.throws(()=>run([27310],[event('x',1,'prayer-light',{...valid,hpBefore:101})]));
});
test('army uses verified nearest live target, specific range and explicit haste ratio, no inferred cadence',()=>{
 const valid={target:t(),nearestConfirmed:true,dps:100,hasteRatio:.5,keyEffectActive:false};
 const r=run([27329],[event('a',1,'army-dead',valid),event('b',2,'army-dead',{...valid,nearestConfirmed:false}),
 event('c',3,'army-dead',{...valid,target:t('far',9)}),event('d',4,'army-dead',{...valid,hasteRatio:undefined})]);
 assert.deepEqual(r.rows.map(x=>x.status),['modeled','excluded','excluded','unknown']);near(r.rows[0].detail.rate,17.7);
 assert.equal(r.rows[0].detail.kind,'dps-reference');
});
test('grace explicit lethal check, shared cooldown, HP retention, no invented priority or 1HP trigger',()=>{
 const valid={hpBefore:30,damageBeforeEffect:50,sharedCooldownRemaining:0,graceSelected:true};
 const r=run([27308],[event('a',1,'last-grace-hurt',valid),event('b',120,'last-grace-hurt',valid),event('c',121,'last-grace-hurt',{...valid,sharedCooldownRemaining:1}),
 event('d',122,'last-grace-hurt',{...valid,graceSelected:false}),event('e',123,'last-grace-hurt',valid),
 event('f',124,'last-grace-hurt',{...valid,hpBefore:1}),event('g',125,'last-grace-hurt',{...valid,graceSelected:undefined})]);
 assert.deepEqual(r.rows.map(x=>x.status),['modeled','excluded','excluded','excluded','modeled','unknown','unknown']);
 assert.equal(r.rows[0].detail.retainedHp,1);assert.equal(r.rows[0].detail.candidatePreventedDamage,21);
 assert.equal(r.rows[0].detail.cooldownUntil,121);assert.equal(r.rows[0].detail.sharedWith,4996);assert.equal(r.rows[0].formula.value,21);
 assert.equal(run([27308],[event('a',1,'last-grace-hurt',{...valid,damageBeforeEffect:29})]).rows[0].status,'excluded');
});
test('valkyrie actual window, damage modifier and splash targets, no endpoint or pair scope guessed',()=>{
 const hit={windowEventId:'window',target:t('p'),damageBeforeEffect:100,splashBase:100,splashTargets:[t('p',0),t('near',2),t('far',2.01),t('dead',1,false)]};
 const r=run([27328],[event('window',15,'valkyrie-window'),event('a',16,'valkyrie-hit',hit),event('b',21,'valkyrie-hit',hit),event('c',29,'valkyrie-window')]);
 assert.deepEqual(r.rows.map(x=>x.detail.kind),['reward-modifier','modifier','modifier','damage','eligibility','eligibility']);
 near(r.rows[2].detail.resultDamage,139.19);near(r.rows[3].detail.amount,58.79);assert.equal(r.rows[3].detail.targetId,'near');
 assert.deepEqual(r.rows.slice(-2).map(x=>x.status),['excluded','excluded']);
 const pair=run([27328,300272],[event('window',15,'valkyrie-window'),event('a',16,'valkyrie-hit',hit)]);
 assert.deepEqual(pair.rows.map(x=>x.status),['modeled','unknown','unknown']);assert.equal(pair.rows[1].parameters.setMult,1.3);
 const missing=run([27328],[event('window',15,'valkyrie-window'),event('a',16,'valkyrie-hit',{...hit,splashBase:undefined})]);
 assert.equal(missing.rows[3].status,'unknown');
});
test('all 22 exact registered levels resolve, unsupported rank fails closed, restricted/duplicates do not invent arithmetic',()=>{
 for(const id of EFFECT_V3_BOUNDLESS_SECONDARY_IDS)for(let level=1;level<=22;level++){
  const r=run([{catalogId:id,level}],[]);assert.equal(r.cards.length,1,id+':'+level);assert.equal(r.unresolved.length,0);
 }
 assert.equal(run([{catalogId:27304,level:23}],[]).unresolved.length,1);
 const valid={previousHitConfirmed:true,target:t(),dps:100,penetrationRatio:.2,keyEffectActive:false};
 assert.equal(run([27304],[event('a',1,'guardian-key',valid)],'pvp').rows[0].status,'unknown');
 assert.deepEqual(run([27304,27304],[event('a',1,'guardian-key',valid)]).rows.map(x=>x.status),['unknown','unknown']);
});
