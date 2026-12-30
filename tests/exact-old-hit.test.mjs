import {test} from 'node:test';import assert from 'node:assert/strict';
import {exactOldMagicDescriptor as descriptor,estimateExactOldClientHit as estimate} from '../src/exact-old-hit.ts';
import layers from '../src/old-client-job-factors.json' with {type:'json'};
const panel={matk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,bossElite:30,areaSkillDmgPct:0};
const ctx={version:'0.28.31',mainSha:layers.sourceSHA,job:'warlock',rank:3,mode:'raid',target:'boss',undead:false,scenario:'unmodified-direct-midpoint',cb:1,advanced:false,skillConditionMultiplier:1};
test('lightning source wrapper once, raid global and boss factors both used, no DPS',()=>{
 const desc=descriptor('lightning');assert.ok(Math.abs(desc.prePowerComponent-62.073)<1e-9);
 const r=estimate(desc,panel,ctx,true);assert.equal(r.factors.jobGlobal,1.33);assert.equal(r.factors.jobSkill,1);assert.equal(r.factors.bossUndead,1.2);assert.equal(r.factors.bossElite,1.3);assert.equal(r.factors.power,1.5);assert.equal(r.normal,Math.round(62.073*1.5*1.33*1.2*1.3));assert.equal(r.fullDps,null);
 const solo=estimate(desc,panel,{...ctx,mode:'expedition',target:'normal'},true);assert.equal(solo.factors.jobGlobal,1.26);assert.equal(solo.factors.jobSkill,1.49);
});
test('warlock area boss S separate, missing applicable area/target factor rejected',()=>{
 const desc=descriptor('comet');const r=estimate(desc,{...panel,areaSkillDmgPct:10},ctx,true);assert.equal(r.factors.jobBoss,6.15);assert.ok(Math.abs(r.factors.power-1.65)<1e-9);
 assert.equal(estimate(desc,{...panel,areaSkillDmgPct:undefined},ctx,true),null);
 assert.equal(estimate(desc,{...panel,bossElite:undefined},ctx,true),null);
 assert.equal(estimate(desc,panel,{...ctx,version:'0.28.42'},true),null);assert.equal(estimate(desc,panel,ctx,false),null);
});
test('explicit known hybrid/max selector, support/unknown no descriptor, advanced source not hidden',()=>{
 assert.equal(descriptor('soul_explosion'),null);assert.equal(descriptor('blessing'),null);
 const r=estimate(descriptor('ruwach'),{...panel,meleeAtk:10,matk:0},ctx,true);assert.ok(r.factors.power>1.5);
 const a=estimate(descriptor('storm_gust'),panel,{...ctx,advanced:true},true);assert.equal(a.factors.jobAdvanced,1.4);
});
