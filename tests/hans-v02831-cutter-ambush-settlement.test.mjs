import test from 'node:test';
import assert from 'node:assert/strict';
import talents from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer} from '../src/talents.ts';
import {THIEF_AMBUSH_02831 as source} from '../src/hans-private-v02831-ambush-reference.ts';
import {calculateHistoricalCutterAmbush as calculate} from '../src/hans-v02831-cutter-ambush-settlement.ts';
const job='guillotine_cross',career=createCareer(talents,talents.jobs.find(j=>j.job===job));
career.builds.thief=Object.fromEntries(Object.entries({improve_dodge:5,stealth:5,hiding_cd:3,breath:2,hiding_dur:3,opportunist:3,caltrop_count:2,tough:3,instinct:3,ambush:1}).map(([k,v])=>['thief.2.'+k,v]));
const packedTalent=encodeCareer(talents,career);
const role={classBalance:1,advancedSkillFactor:1,damageMult:1,damageBuff:0,moraleBuff:0,blessingBuff:0,lowHp:false,lowHpDamage:0,critChance:1,critBuff:0,critMult:2,trueSight:0,
 bossUndeadMult:1,bossEliteMult:1,poisonVuln:0,petrifyVuln:0,stillTime:0,stillDmg:0,wallRage:0,lastBreath:0,areaSkillDmgExt:0,jobDmgExt:1,ambushBuff:0,
 overflow:{ordinaryCutterFlagsConfirmed:true,enabled:false,doubleChance:1,doubleWeight:1,capPercent:0}};
const target={id:'b',distanceMeters:1.5,alive:true,removed:false,hidden:false,ordinaryUnmerged:true,boss:false,elite:false,undead:false,guardFraction:null,markBonus:null,
 poisonActive:false,zenyMarkActive:false,frozenActive:false,petrified:false,damageRoll:.5,critRoll:.5,otherNonCardHooksNeutralConfirmed:true,
 otherCardDamageFactor:1,otherCardDamageFactorConfirmed:true,card4678AppliedToChild:false};
const base={version:source.version,mainSha:source.mainSha,soulSha:source.soulSha,sampleKind:'synthetic-historical-model',catalog:talents,job,packedTalent,mode:'expedition',
 parent:{id:'a-hit',targetId:'a',time:1,skillId:'rolling_cutter',handler:'damageEnemy',part:null,critical:true,resolvedDamage:1000,completeParentOperandConfirmed:true},role,target};
test('re-rolls critical and resolves exact GX coefficients, no parent skill crit bonus reapplied',()=>{
 const r=calculate(base);assert.equal(r.status,'calculated-model');assert.equal(r.rawOperand,300);assert.equal(r.modelDamage,860);assert.equal(r.childCritical,true);
 assert.equal(r.actualDamage,null);assert.equal(r.actualDps,null);assert.equal(r.countsTowardDps,false);assert.equal(r.canTriggerSameTalent,false);assert.equal(r.cardHitHookEligible,false);
 const plain=calculate({...base,role:{...role,critChance:.4},target:{...target,critRoll:.5}});assert.equal(plain.modelDamage,430);assert.equal(plain.childCritical,false);
 const raid=calculate({...base,mode:'raid'});assert.equal(raid.modelDamage,876);
});
test('boss skill coefficient differs from elite and thief area boss hook only boss',()=>{
 const boss=calculate({...base,target:{...target,boss:true}}),elite=calculate({...base,target:{...target,elite:true}});
 assert.equal(boss.trace.bossEliteSkill,3.92);assert.equal(boss.trace.hooks.thiefAreaBoss,1.4);assert.equal(elite.trace.hooks.thiefAreaBoss,1);
 assert.equal(boss.modelDamage,Math.round(300*1.34*1.07*3.92*2*1.4));assert.equal(elite.modelDamage,Math.round(300*1.34*1.07*3.92*2));
});
test('495% crit and explicitly enabled server double overflow, not inferred from modern panel',()=>{
 const r=calculate({...base,role:{...role,critChance:4.95,critMult:2.5,overflow:{...role.overflow,enabled:true,doubleChance:2,doubleWeight:1,capPercent:50}}});
 assert.equal(r.trace.critOverflow,19.75);assert.equal(r.trace.otherOverflow,2.5);assert.equal(r.trace.criticalFactor,24.75);
 assert.equal(r.modelDamage,Math.round(300*1.34*1.07*24.75));
 const disabled=calculate({...base,role:{...role,critChance:4.95,overflow:{...role.overflow,doubleChance:2}}});assert.equal(disabled.trace.otherOverflow,0);
});
test('explicit target status, current child buffs, named passives, card hook without card4678 multiplier',()=>{
 const r=calculate({...base,role:{...role,classBalance:1.2,advancedSkillFactor:1.3,damageMult:1.1,poisonVuln:.2,petrifyVuln:.15,bossUndeadMult:1.2,bossEliteMult:1.3,
  wallRage:.1,lastBreath:.2,areaSkillDmgExt:.3,jobDmgExt:1.4,ambushBuff:.5,stillDmg:.1,stillTime:1},
  target:{...target,boss:true,guardFraction:.2,markBonus:.1,poisonActive:true,zenyMarkActive:true,frozenActive:true,petrified:true,otherCardDamageFactor:1.25}});
 assert.deepEqual(r.trace.targetFactors,[.8,1.1,1.2,1.3,1.2,1.3,1,1.15,1]);assert.equal(r.trace.hooks.thiefAreaBoss,1.4);
 assert.equal(r.trace.hooks.otherCardDamage,1.25);assert.equal(r.trace.hooks.areaSkillDmg,1.3);assert.equal(r.trace.hooks.jobDmg,1.4);assert.equal(r.trace.hooks.ambushBuff,1.5);
 const f=1.34*1.2*1.1*1.07*1.3*3.92*.8*1.1*1.2*1.3*1.2*1.3*1.15*2*1.1*1.1*1.2*1.4*1.3*1.4*1.5*1.25;
 assert.equal(r.modelDamage,Math.round(300*f));
});
test('fail closed missing data, current source, duplicate talent, out-of-range / dead target, card4678 mistakenly repeated',()=>{
 for(const input of [{...base,version:'0.38.0'},{...base,mainSha:'wrong'},{...base,packedTalent:''},
  {...base,parent:{...base.parent,completeParentOperandConfirmed:false}},{...base,parent:{...base.parent,resolvedDamage:1000.1}},
  {...base,role:{...role,critChance:undefined}},{...base,target:{...target,critRoll:undefined}},{...base,target:{...target,otherNonCardHooksNeutralConfirmed:false}},
  {...base,target:{...target,otherCardDamageFactorConfirmed:false}},{...base,target:{...target,card4678AppliedToChild:true}}])assert.equal(calculate(input).status,'unknown');
 for(const input of [{...base,parent:{...base.parent,part:source.part}},{...base,parent:{...base.parent,critical:false}},{...base,target:{...target,id:'a'}},{...base,target:{...target,distanceMeters:2.01}},{...base,target:{...target,alive:false}}])assert.equal(calculate(input).status,'excluded');
});
