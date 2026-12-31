import test from 'node:test';
import assert from 'node:assert/strict';
import {createDamageLedger} from '../src/damage-event-ledger.ts';
import {fullRoleBattleReport} from '../src/full-role-battle-report.ts';
const evidence={reference:'test fixture',sourceVersion:'fixture',confidence:'estimated',scope:'synthetic only'};
const fixture=()=>{
 const events=[],sources=[],required=[];
 for(let a=0;a<8;a++)for(let b=0;b<15;b++){
  const skillId='skill:'+a,effectId=b===0?null:'card:'+b,id='e:'+a+':'+b,key={skillId,effectId},amount=100+a+b;
  const formula={versionId:'model',status:'known',unit:'damage',value:amount,trace:{expression:'{selectedValue}',inputs:{selectedValue:amount},inputUnits:{selectedValue:'damage'}}};
  events.push({id,versionId:'model',time:1,targetId:b%2?'main':'other',...key,role:'damage',amount,formula,evidence,reason:'synthetic contribution'});
  sources.push({...key,label:'source '+a+' '+b,triggerCondition:'synthetic trigger',status:'triggered',activationByDamageEvent:{[id]:'activation:'+id},reason:'synthetic'});
  required.push(key);
 }
 return {ledger:createDamageLedger('model',30,'main',events),coverage:{required,sources,completeConfiguration:true}};
};
test('120 distinct source pairs all retained, full DPS and percentages reconcile; fixture not a game prediction',()=>{
 const {ledger,coverage}=fixture(),view=fullRoleBattleReport(ledger,coverage);
 assert.equal(view.complete,true);assert.equal(view.positiveSources,120);assert.equal(view.damage,ledger.events.reduce((s,e)=>s+e.amount,0));assert.equal(view.dps,view.damage/30);
 assert.ok(Math.abs(view.rows.reduce((s,r)=>s+r.percentage,0)-100)<1e-8);assert.equal(view.rows[0].detail.activationCount,1);
 const main=fullRoleBattleReport(ledger,coverage,'main');assert.ok(main.complete&&main.damage<view.damage);assert.equal(main.positiveSources,56);
});
test('missing source, missing activation, incomplete formula or configuration blocks whole role totals',()=>{
 const {ledger,coverage}=fixture();
 for(const edit of [{...coverage,completeConfiguration:false},{...coverage,sources:coverage.sources.slice(1)}, {...coverage,sources:coverage.sources.map((x,i)=>i?x:{...x,activationByDamageEvent:{}})}]){
  const view=fullRoleBattleReport(ledger,edit);assert.equal(view.complete,false);assert.equal(view.damage,null);assert.equal(view.dps,null);
 }
 const one=ledger.events[0],modified=createDamageLedger('model',30,'main',[{...one,formula:null},...ledger.events.slice(1)]);
 assert.equal(fullRoleBattleReport(modified,coverage).complete,false);
});
