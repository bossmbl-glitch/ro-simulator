import test from 'node:test';
import assert from 'node:assert/strict';
import {computeOverflowDamage,OVERFLOW_RULES} from '../src/overflow-damage.ts';

test('overflow damage metadata matches 2026-12-10 client RO_SCAP ovRuntime',()=>{
 assert.equal(OVERFLOW_RULES.critX,5);
 assert.equal(OVERFLOW_RULES.pvpFactor,0.5);
 assert.equal(OVERFLOW_RULES.pierceCap,0.75);
 assert.equal(OVERFLOW_RULES.archerBowBonus,0.2);
 assert.deepEqual(OVERFLOW_RULES.dexThreshold,{single:100,area:150});
 assert.deepEqual(OVERFLOW_RULES.defaults,{doubleK:1,pierceK:1,castHasteK:0.4,capPct:0});
});

test('double cast, pierce (with archer bow bonus), and cast haste DEX gates compute exact hit multipliers',()=>{
 // Double 120% -> +20% overflow -> +1.00 mult
 // Pierce 65% + bow 20% = 85% -> +10% overflow over 75% -> +0.50 mult
 // Cast haste 50 pts with DEX 150 area -> 50 * 0.4 = 20% eff -> +1.00 mult
 const pve=computeOverflowDamage({
  doubleChancePct:120,canDouble:true,
  pierceChancePct:65,archerBow:true,canPierce:true,
  castHastePts:50,dex:150,castKind:'area',pvp:false,
 });
 assert.equal(pve.doubleOverflowPct,20);
 assert.equal(pve.doubleMult,1);
 assert.equal(pve.pierceOverflowPct,10);
 assert.equal(pve.pierceMult,0.5);
 assert.equal(pve.castActive,true);
 assert.equal(pve.castEffectivePct,20);
 assert.equal(pve.castMult,1);
 assert.equal(pve.totalMult,2.5);
 assert.equal(pve.nonCritFactor,3.5);

 // PVP halves total multiplier
 const pvp=computeOverflowDamage({
  doubleChancePct:120,canDouble:true,
  pierceChancePct:65,archerBow:true,canPierce:true,
  castHastePts:50,dex:150,castKind:'area',pvp:true,
 });
 assert.equal(pvp.totalMult,1.25);
 assert.equal(pvp.nonCritFactor,2.25);
});

test('DEX below threshold disables cast haste overflow and optional cap clamps total multiplier',()=>{
 const singleOk=computeOverflowDamage({
  doubleChancePct:100,canDouble:true,pierceChancePct:75,canPierce:true,
  castHastePts:50,dex:100,castKind:'single',pvp:false,
 });
 assert.equal(singleOk.castActive,true);
 assert.equal(singleOk.totalMult,1);

 const areaLowDex=computeOverflowDamage({
  doubleChancePct:100,canDouble:true,pierceChancePct:75,canPierce:true,
  castHastePts:50,dex:149,castKind:'area',pvp:false,
 });
 assert.equal(areaLowDex.castActive,false);
 assert.equal(areaLowDex.totalMult,0);

 // Optional capPct=30 caps total multiplier at 5 * 0.30 = 1.50
 const capped=computeOverflowDamage({
  doubleChancePct:150,canDouble:true,pierceChancePct:100,canPierce:true,
  castHastePts:0,dex:0,castKind:'none',pvp:false,capPct:30,
 });
 assert.equal(capped.capped,true);
 assert.equal(capped.uncappedTotalMult,3.75);
 assert.equal(capped.totalMult,1.5);
});

test('overflow calculator sanitizes NaN/negative inputs and respects skill flags and DEX 99 boundary',()=>{
 const bad=computeOverflowDamage({
  doubleChancePct:Number.NaN,canDouble:true,
  pierceChancePct:-30,pierceBuffPct:-10,canPierce:true,
  castHastePts:-20,dex:Number.NaN,castKind:'single',pvp:false,
 });
 assert.equal(bad.totalMult,0);
 assert.equal(bad.nonCritFactor,1);

 const gatedOff=computeOverflowDamage({
  doubleChancePct:160,canDouble:false,
  pierceChancePct:100,archerBow:true,canPierce:false,
  castHastePts:80,dex:99,castKind:'single',pvp:false,
 });
 assert.equal(gatedOff.doubleMult,0);
 assert.equal(gatedOff.pierceMult,0);
 assert.equal(gatedOff.castActive,false);
 assert.equal(gatedOff.totalMult,0);
});
