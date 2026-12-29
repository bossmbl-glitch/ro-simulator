import test from 'node:test';
import assert from 'node:assert/strict';
import {dummyV2Engine,dummyV2Sources,isDummyV2ReportSummary as valid} from '../src/dummy-v2-report.ts';
import {isHistoricalDps} from '../src/historical-dps.ts';

function fixture(){
 const report=Object.fromEntries([...dummyV2Sources].reverse().map(key=>[key,{damage:0,primary:0,activations:0,hits:0}]));
 report.direct={damage:100,primary:50,activations:1,hits:2};
 report.pillar={damage:20,primary:10,activations:1,hits:2};
 report.pillarBurn={damage:5,primary:5,activations:1,hits:1};
 return {engine:dummyV2Engine,duration:10,report,allDps:12.5,primaryDps:6.5};
}
test('v2 report includes pillar and its burn separately and cannot stand in for history',()=>{
 assert.equal(new Set(dummyV2Sources).size,41);
 const v=fixture();
 assert.ok(valid(JSON.parse(JSON.stringify(v))));
 assert.equal(valid({...v,engine:'rolling-cutter-dummy-v1'}),false);
 assert.equal(isHistoricalDps({...v,status:'recorded-model'}),false);
 for(const change of [{duration:0},{primaryDps:6},{allDps:12}])assert.equal(valid({...v,...change}),false);
 for(const key of dummyV2Sources){
  const x=fixture();
  delete x.report[key];
  assert.equal(valid(x),false,key);
  x.report.unknown=v.report[key];
  assert.equal(valid(x),false,key);
 }
});
test('v2 totals use frozen order even when JSON keys are reversed',()=>{
 const v=fixture();
 v.report.direct.damage=2**54;
 v.report.pillar.damage=v.report.pillarBurn.damage=2;
 v.report.pillar.primary=v.report.pillarBurn.primary=0;
 v.primaryDps=5;
 v.allDps=2**54/10;
 assert.ok(valid(v));
 v.allDps=(2**54+4)/10;
 assert.equal(valid(v),false);
});
test('v2 rejects invalid counters, damage and overflow',()=>{
 for(const patch of [{damage:NaN},{damage:-1},{primary:101},{hits:1.1},{activations:-1}]){
  const v=fixture();
  Object.assign(v.report.direct,patch);
  assert.equal(valid(v),false);
 }
 const v=fixture();
 v.report.direct.damage=v.report.pillar.damage=Number.MAX_VALUE;
 v.allDps=Infinity;
 assert.equal(valid(v),false);
});
