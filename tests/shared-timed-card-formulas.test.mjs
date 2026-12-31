import test from 'node:test';
import assert from 'node:assert/strict';
import {cardAbilities} from '../src/card-combat-score.ts';
import {dummyCardIds,simulateTrainingDummy,simulateSharedV2NativeTimeline} from '../src/dummy-v2-engine.ts';
import {sharedRoleEventLedger} from '../src/shared-role-event-ledger.ts';
import {hitMultiplierFormula} from '../src/dummy-v2-event-formula.ts';
const ability=effect=>({effect,level:1,hero:false,params:cardAbilities[dummyCardIds[effect]].levels[0]});
const shared=(effects,events,extra={})=>({basis:'pre-card-model',modelVersion:'RC41-V2',duration:15,targetCount:3,radius:1,hurtGap:0,crit:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:100,catalogIds:effects.map(e=>dummyCardIds[e]),abilities:effects.map(ability),events,...extra});
const contact=(id,skillId,time,preCardDamage)=>[{id:'cast:'+id,kind:'cast',skillId,time},{id,kind:'contact',castId:'cast:'+id,skillId,time,target:0,preCardDamage,critical:false,cardHitHookEligibility:'native-contact'}];
test('sun and sand wolves capture exact running average at timed activation across different role skill contacts',()=>{
 const input=shared(['sun','sandWolves'],[...contact('h1','holy_cross',0,100),...contact('h2','grand_cross',2,200),...contact('future','grand_cross',12,500)]);
 const runtime=simulateSharedV2NativeTimeline(input),report=sharedRoleEventLedger(input,[]);
 const sun=report.ledger.events.filter(e=>e.effectId==='card:4236'),wolves=report.ledger.events.filter(e=>e.effectId==='card:4677');
 assert.equal(sun.length,3);assert.ok(wolves.length>0);
 const expected=100*.97+200*.03;
 for(const row of [...sun,...wolves.filter(e=>e.time<12)]){
  assert.equal(row.skillId,'role:timed-card');assert.equal(row.formula.trace.inputs.averageHit,expected);
  assert.equal(row.amount,row.formula.trace.inputs.averageHit*row.formula.trace.inputs.multiplier);
  assert.equal(row.formula.value,row.amount);assert.equal(row.formula.confidence,'estimated');
 }
 // At t=12 the native event is later than timers at the same time.
 assert.ok(sun.every(e=>e.time===12));
 assert.equal(sun.reduce((sum,e)=>sum+e.amount,0),runtime.report.sun.damage);
 assert.equal(wolves.reduce((sum,e)=>sum+e.amount,0),runtime.report.sandWolves.damage);
 assert.equal(report.all.dps,null);assert.equal(report.all.status,'unknown');
 assert.equal(hitMultiplierFormula('v','sun',999,{kind:'timed-average-multiplier',averageHit:100,multiplier:2}),null);
 assert.equal(hitMultiplierFormula('v','ifrit',200,{kind:'timed-average-multiplier',averageHit:100,multiplier:2}),null);
});
test('newer V2 sand wolves rolling-window branch keeps separate exact captured operands',()=>{
 const base=shared(['sandWolves'],[],{duration:15});
 const scenario={...base,newer:true,gap:1,targetsHit:1,crit:125,direct:()=>100};
 const captured=[];
 const totals=simulateTrainingDummy(scenario,(source,target,amount,time,obs)=>{if(source==='sandWolves')captured.push({amount,obs})});
 assert.ok(captured.length);assert.equal(captured.reduce((n,x)=>n+x.amount,0),totals.sandWolves.damage);
 for(const {amount,obs} of captured){
  const c=obs.calculation;assert.equal(c.kind,'sand-wolves-recent-dps');assert.equal(amount,c.recentDps*c.bite*c.dK*(1+c.rawCrit*c.xK));
  const formula=hitMultiplierFormula('v','sandWolves',amount,c);assert.equal(formula.value,amount);assert.equal(formula.trace.inputs.recentDps,c.recentDps);
 }
});
