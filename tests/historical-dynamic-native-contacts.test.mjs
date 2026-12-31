import test from 'node:test';import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {buildHistoricalDynamicNativeContacts as build} from '../src/historical-dynamic-native-contacts.ts';
import {HISTORICAL_NATIVE_ROLE_SOURCE as source} from '../src/historical-native-source.ts';
const common={catalog,talentCatalog:null,packedTalent:'',gearSkillDamage:[],duration:1,mode:'expedition',advanced:false,panel:{meleeAtk:100,rangedAtk:100,matk:100,damageBonus:0,bossUndead:0,bossElite:0,areaSkillDmgPct:0,hybridDmgPct:0},timing:{hastePct:0,dex:150,castHasteRatio:0,projectileSpeedMultiplier:1},targets:[{id:'t',kind:'boss',undead:false}]};
const timing=(job,skillId)=>({job,skillId,version:source.version,sourceSha:source.mainSha,basis:'resolved-historical-static-timing',evidenceReference:'synthetic same-source scheduler fixture',skillCooldownHastePct:0,buffHastePct:0,skillCastHasteRatio:0,buffCastHasteRatio:0,skillProjectileSpeedRatio:0,endlessMultiplier:1});
const run=(job,skillId,contacts,patch={})=>build({...common,job,observedLearnedSkillIds:[skillId],skills:[{skillId,evidenceReference:'synthetic fixture',timing:timing(job,skillId),casts:[{id:'cast',cast:1,time:.4,contactsComplete:true}],contacts,...patch}]});
const contact=(time,patch={})=>({cast:1,slot:1,target:0,time,outcome:'hit',conditionMultiplier:1,...patch});
test('hunter dynamic hit is explicit, same-source and not a card proc',()=>{
 const r=run('hunter','beast_strafing',[contact(.6),contact(.7,{slot:2})]);assert.ok(r);assert.equal(r.events.length,3);assert.equal(r.completeConfiguration,false);assert.equal(r.events[1].operand.factors.skillCondition,1.5);assert.equal(r.events[1].cardHitHookEligibility,'unknown');
 assert.equal(run('ranger','aimed_bolt',[contact(.6)]),null);
 const a=run('ranger','aimed_bolt',[contact(.6,{stunned:true})]);assert.equal(a.events[1].operand.factors.skillCondition,2);
});
test('mage wall repeats only explicitly supplied valid contacts, missing receipt remains unknown',()=>{
 const r=run('wizard','fire_wall',[contact(.4),contact(.75)]);assert.ok(r);assert.equal(r.events.length,3);
 assert.equal(run('wizard','fire_wall',[contact(.4),contact(.6)]),null);
 const absent=run('warlock','sight',[],{casts:[]});assert.ok(absent.issues.length);assert.equal(absent.events.length,0);
});
test('refuse wrong source, cast time, invalid trap arm time or unlearned skill',()=>{
 assert.equal(run('hunter','claymore_trap',[contact(.61)]),null);
 assert.equal(run('hunter','beast_strafing',[contact(.6)],{casts:[{id:'c',cast:1,time:.45,contactsComplete:true}]}),null);
 assert.equal(run('mage','fire_wall',[contact(.4)],{timing:{...timing('mage','fire_wall'),sourceSha:'wrong'}}),null);
 assert.equal(run('knight','beast_strafing',[contact(.6)]),null);
});
test('all eight existing same-source dynamic scheduler routes retain explicit native formulas',()=>{
 const cases=[['hunter','arrow_repel',contact(.5)],['hunter','retreat',contact(.6)],['hunter','claymore_trap',contact(.6)],['hunter','beast_strafing',contact(.5)],['ranger','phantasmic_arrow',contact(.5)],['ranger','aimed_bolt',contact(.5,{stunned:false})],['wizard','fire_wall',contact(.5)],['warlock','sight',contact(.5)]];
 for(const [job,skill,r] of cases){const result=run(job,skill,[r]);assert.ok(result,skill);assert.equal(result.events.filter(e=>e.kind==='contact').length,1,skill);assert.ok(result.events[1].operand,skill);assert.equal(result.events[1].cardHitHookEligibility,'unknown');}
});
