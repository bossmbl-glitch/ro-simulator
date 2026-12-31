import test from 'node:test';
import assert from 'node:assert/strict';
import {roleTalentSetBattleCoverage} from '../src/role-talent-set-battle-coverage.ts';
const role={
 talentEffects:{totals:new Map([['damageMult%',30]]),error:null,applied:[{id:'fixed',name:'固定傷害',key:'damageMult%',value:30},{id:'guillotine_cross.0.s2af',name:'混合',key:'skillDamage:cross_ripper_slasher',value:30}],conditional:[{id:'thief.2.ambush',name:'伏擊',summary:'暴擊命中附近其他敵人'},{id:'guillotine_cross.0.s2af',name:'彈跳',summary:'彈跳額外傷害'}]},
 skills:{problem:null,rows:[{id:'rolling_cutter',paths:[{nodeId:'guillotine_cross.0.s1a3',label:'出血',summary:'出血',rank:3}]},{id:'cross_ripper_slasher',paths:[{nodeId:'guillotine_cross.0.s2af',label:'彈跳',summary:'彈跳',rank:1}]}]},
 cardSets:{status:'known'},activeSetGroups:[{id:'S5',name:'蟻群',activeTiers:[4,7],text:'已啟用套裝'}],version:{catalog:'0.38.0',skill:'0.28.31'}
};
test('resolved role only, fixed bonuses are not counted again, mixed node still has independent event source',()=>{
 const r=roleTalentSetBattleCoverage(role,['rolling_cutter','cross_ripper_slasher']);
 assert.equal(r.effects.find(e=>e.effectId==='talent:fixed').status,'support-only');
 assert.equal(r.effects.find(e=>e.effectId==='talent:guillotine_cross.0.s2af').status,'unknown');
 assert.equal(r.coverage.sources.filter(s=>s.effectId==='talent:guillotine_cross.0.s2af').length,1);
 assert.equal(r.coverage.sources.filter(s=>s.effectId==='talent:thief.2.ambush').length,2);
 assert.equal(r.coverage.sources.filter(s=>s.effectId.startsWith('set:S5')).length,2);
 assert.deepEqual(r.externalTalentLeaves,[]);assert.equal(r.coverage.completeConfiguration,false);
 assert.equal(role.talentEffects.totals.get('damageMult%'),30);
 assert.equal(r.staticContributions.find(s=>s.effectId==='talent:fixed').alreadyIncluded,true);
 assert.ok(!r.coverage.sources.some(s=>s.effectId==='talent:fixed'));
});
test('no skill-specific effect if corresponding skill not in scene, unresolved selection/set gate',()=>{
 const r=roleTalentSetBattleCoverage({...role,cardSets:{status:'partial'},talentEffects:{...role.talentEffects,error:'invalid'}},['rolling_cutter']);
 assert.equal(r.effects.find(e=>e.effectId==='talent:guillotine_cross.0.s2af').status,'not-triggered');
 assert.equal(r.effects.find(e=>e.effectId==='role:set-membership-unresolved').status,'unknown');
 assert.equal(r.effects.find(e=>e.effectId==='role:talent-selection-unresolved').status,'unknown');
 assert.ok(!r.coverage.sources.some(s=>s.skillId==='cross_ripper_slasher'));
});
