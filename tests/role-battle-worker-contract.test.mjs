import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoleBattleSession} from '../src/role-battle-worker-contract.ts';
import {createDamageLedger,aggregateDamage} from '../src/damage-event-ledger.ts';
const evidence={reference:'test fixture',sourceVersion:'fixture',confidence:'estimated',scope:'synthetic only'};
const skillId='skill:one',effectId=null;
function fixture(){
 const events=Array.from({length:55},(_,i)=>({id:'e:'+i,versionId:'fixture',time:i/3,targetId:i%2?'target:1':'target:0',skillId,effectId,role:'damage',amount:1,formula:{versionId:'fixture',status:'known',unit:'damage',value:1,trace:{expression:'{selectedValue}',inputs:{selectedValue:1},inputUnits:{selectedValue:'damage'}}},evidence,reason:'fixture contribution'}));
 const ledger=createDamageLedger('fixture',30,'target:0',events);
 return {events:[],ledger,report:{},activationByDamageEvent:Object.fromEntries(events.map(e=>[e.id,'activation:'+e.id])),all:aggregateDamage(ledger),main:aggregateDamage(ledger,'skill-effect','main'),missingFormulaSources:[]};
}
test('one simulation for an exact request, lazy bounded detail pages, stale results refused after configuration changes',()=>{
 let runs=0;const session=createRoleBattleSession(()=>{runs++;return fixture()});
 const input={scene:{duration:30},effects:[],externalTalentLeaves:[],coverage:{required:[{skillId,effectId}],completeConfiguration:true,sources:[{skillId,effectId,label:'示例技能',triggerCondition:'fixture',reason:'fixture',status:'triggered'}]}};
 const first=session.handle({kind:'calculate',requestId:'a',input});assert.equal(first.kind,'calculated');assert.equal(first.all.positiveSources,1);assert.equal(first.all.rows[0].detail.events,undefined);assert.equal(first.all.rows[0].detail.hitCount,55);assert.equal(first.main.rows[0].detail.hitCount,28);
 const page=session.handle({kind:'details',requestId:'page',calculationId:first.calculationId,scope:'all',sourceKey:first.all.rows[0].key,offset:0,limit:20});
 assert.equal(page.kind,'details');assert.equal(page.total,55);assert.equal(page.events.length,20);assert.equal(runs,1);
 const same=session.handle({kind:'calculate',requestId:'b',input:structuredClone(input)});assert.equal(same.calculationId,first.calculationId);assert.equal(runs,1);
 const changed=session.handle({kind:'calculate',requestId:'c',input:{...input,scene:{duration:31}}});assert.notEqual(changed.calculationId,first.calculationId);assert.equal(runs,2);
 assert.equal(session.handle({kind:'details',requestId:'old',calculationId:first.calculationId,scope:'main',sourceKey:first.all.rows[0].key,offset:0,limit:20}).kind,'error');
});
