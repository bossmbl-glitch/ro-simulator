import assert from 'node:assert/strict';
import test from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {runObservedSkill,observedSkillOptions} from '../src/observed-skill-dummy.ts';
import {aggregateDamage} from '../src/damage-event-ledger.ts';
const s={duration:2,gap:1,targetCount:2,targetsHit:2,radius:1,hurtGap:0,incomingDamage:0,playerHp:100,primaryHp:100,
 primaryBoss:false,playerMaxHp:500,rawGearCardFlee:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnCrit:false,
 primaryNormal:40,primaryCritical:100,otherNormal:20,otherCritical:60};
test('non-cutter recorded direct hits use exact skill, separate target values and deterministic cadence without inferred multiplier',()=>{
 const a=runObservedSkill(catalog,'mage','firebolt',s,[],100000,true);
 assert.equal(a.skillId,'firebolt');
 assert.equal(a.old.allDps,160);assert.equal(a.old.primaryDps,100);
 assert.equal(a.reference.allDps,160);assert.equal(a.reference.primaryDps,100);
 assert.ok(a.reference.ledger.events.every(x=>x.skillId==='firebolt'));
 assert.equal(aggregateDamage(a.reference.ledger,'skill-effect','all').knownDamage,320);
 const normal=runObservedSkill(catalog,'mage','firebolt',{...s,crit:0},[],100000,true);
 assert.equal(normal.old.allDps,60);assert.equal(normal.old.primaryDps,40);
 for(const [run,critical] of [[a,true],[normal,false]]){
  for(const side of ['old','reference']){
   const ledger=run[side].ledger;
   assert.deepEqual(ledger.events.map(e=>[e.time,e.amount]),critical?[[0,100],[0,60],[1,100],[1,60]]:[[0,40],[0,20],[1,40],[1,20]]);

   for(const event of ledger.events){
    const target=event.targetId==='target:0'?0:1;
    const selectedInput=target===0?(critical?'primaryCritical':'primaryNormal'):(critical?'otherCritical':'otherNormal');
    assert.deepEqual(event.formula.trace.inputs,{selectedInput,selectedValue:s[selectedInput],critical,target});
    assert.equal(event.formula.value,event.amount);assert.equal(event.formula.versionId,ledger.versionId);
    assert.equal(event.formula.unit,'damage');assert.equal(event.formula.confidence,'estimated');
    assert.equal(event.parentId,undefined);
   }
  }
 }
});
test('actual slot card effects use same v2 source ledger and do not relabel observed skill as rolling cutter',()=>{
 const cards=[{key:'4430',card:{id:4430},name:'伊芙莉特',special:['燃燒'],lap:6,plus:0}];
 const a=runObservedSkill(catalog,'mage','firebolt',s,cards,100000,true);
 assert.ok(a.reference.report.ifrit.damage>0);
 assert.ok(a.reference.ledger.events.some(x=>x.effectId==='ifrit'&&x.skillId==='firebolt'));
 assert.ok(a.reference.ledger.events.filter(x=>x.effectId==='ifrit').every(x=>x.parentId===undefined&&x.formula===null));
 assert.equal(aggregateDamage(a.reference.ledger,'effect','all').knownDamage/2,a.reference.allDps);
 assert.equal(a.reference.allDps>=a.reference.primaryDps,true);
});
test('unregistered, wrong-job, unconfirmed, contradictory or missing inputs reject instead of guessing',()=>{
 assert.ok(observedSkillOptions(catalog,'mage').some(x=>x.id==='firebolt'));
 assert.throws(()=>runObservedSkill(catalog,'mage','rolling_cutter',s,[],100000,true));
 assert.throws(()=>runObservedSkill(catalog,'mage','firebolt',s,[],100000,false));
 assert.throws(()=>runObservedSkill(catalog,'mage','firebolt',{...s,crit:50,primaryNormal:0},[],100000,true));
 assert.throws(()=>runObservedSkill(catalog,'mage','firebolt',{...s,otherCritical:0},[],100000,true));
 assert.throws(()=>runObservedSkill(catalog,'mage','firebolt',{...s,hurtGap:0,incomingDamage:10},[],100000,true));
 assert.throws(()=>runObservedSkill(catalog,'mage','firebolt',{...s,hurtGap:1e-8,incomingDamage:10},[],100000,true));
});
test('all 40 catalog jobs can select an explicit non-passive registered skill without inventing damage',()=>{
 assert.equal(catalog.jobs.length,40);
 for(const job of catalog.jobs){
  const options=observedSkillOptions(catalog,job.id);
  assert.ok(options.length,job.id);
  const r=runObservedSkill(catalog,job.id,options[0].id,s,[],100000,true);
  assert.equal(r.reference.allDps,160,job.id);
  assert.ok(r.reference.ledger.events.every(x=>x.skillId===options[0].id));
 }
});
test('pure card parameter A/B keeps v2 behavior and explicit hits fixed; uses only audited level changes',()=>{
 // Raid level 17: the same registered 4985 boss parameter is 2 -> 2.6.
 const card={key:'4985:0:5',card:{id:4985,raidVariant:true,raidDifficulty:5},name:'測試卡',special:['低血增傷'],lap:6,plus:0};
 const a=runObservedSkill(catalog,'mage','firebolt',{...s,primaryBoss:true,primaryHp:1},[card],100000,true,'card-parameters');
 assert.equal(a.comparison,'card-parameters');
 assert.equal(a.old.report.direct.damage,a.reference.report.direct.damage);
 assert.equal(a.old.report.execute.primary,200);
 assert.ok(Math.abs(a.reference.report.execute.primary-320)<1e-9);
 assert.notEqual(a.old.ledger.versionId,a.reference.ledger.versionId);
 const ifrit={key:'4430',card:{id:4430},name:'伊芙莉特',special:['燃燒'],lap:6,plus:0};
 const b=runObservedSkill(catalog,'mage','firebolt',s,[ifrit],100000,true,'card-parameters');
 assert.deepEqual(b.old.report,b.reference.report);
 assert.throws(()=>runObservedSkill(catalog,'mage','firebolt',s,[],100000,true,'unknown'));
});
