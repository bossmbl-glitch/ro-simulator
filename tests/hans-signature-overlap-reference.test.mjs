import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hansSignatureOverlapReference as ref} from '../src/hans-signature-overlap-reference.ts';
const get=(job,skill,mode,selected)=>ref({job,skill,mode,selected,target:mode==='raid'?'boss':'normal'});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('Ranger aimed bolt expedition chooses max of public enhancement and explicit signature, never their product',()=>{
 const off=get('ranger','aimed_bolt','expedition',false),on=get('ranger','aimed_bolt','expedition',true);
 near(off.factor,1.525);
 near(on.factor,1.83);
 near(on.effectiveEnhancement,1.5);
 near(on.estimatedNormalHitAt100Power,336.72);
 near(on.incrementalFactor,1.2);
 assert.notEqual(on.factor,1.22*1.25*1.5);
 const raid=get('ranger','aimed_bolt','raid',true);
 near(raid.factor,1.9734);
 near(raid.incrementalFactor,1);
 assert.equal(raid.signatureAvailable,1.3);
 near(raid.publicEnhancement,1.43);
});
test('GX rolling cutter public expedition and raid keep observed independent boss and skill factors',()=>{
 const expOff=get('guillotine_cross','rolling_cutter','expedition',false),expOn=get('guillotine_cross','rolling_cutter','expedition',true);
 near(expOff.factor,1.07);near(expOn.factor,1.2305);
 near(expOn.estimatedNormalHitAt100Power,38.1455);
 const raidOff=get('guillotine_cross','rolling_cutter','raid',false),raidOn=get('guillotine_cross','rolling_cutter','raid',true);
 near(raidOff.factor,4.2728);near(raidOn.factor,4.70008);
 near(raidOn.incrementalFactor,1.1);
 assert.equal(raidOn.bossFactor,3.92);
 assert.equal(raidOn.source.version,'V0.37.0');
});
test('unknown cases or incompatible targets and selection state return null',()=>{
 assert.equal(get('hunter','aimed_bolt','expedition',true),null);
 assert.equal(get('ranger','arrow_storm','expedition',true),null);
 assert.equal(get('ranger','aimed_bolt','world-boss',true),null);
 assert.equal(get('ranger','aimed_bolt','expedition',undefined),null);
 assert.equal(ref({job:'ranger',skill:'aimed_bolt',mode:'raid',target:'normal',selected:true}),null);
});
