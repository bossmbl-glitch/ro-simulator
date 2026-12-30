import {test} from 'node:test';import assert from 'node:assert/strict';
import {TALENT_EVENT_SOURCE as source} from '../src/historical-talent-event-reference.ts';
import {rollingBleedPreview,rollingNativeDirectParents,projectRollingBleedFromNativeDirect} from '../src/rolling-bleed-preview.ts';
const selection={source,nodeId:'guillotine_cross.0.s1a3',rank:3,selectedConfirmed:true};
const parent=(time,rawHit,id='a',basis='legacy-model-native-direct')=>({kind:'parent',id,targetId:'t',time,rawHit,basis});
const tick=(time)=>({kind:'tick',targetId:'t',time,tickConfirmed:true,targetAlive:true,petrifiedMultiplier:1});
const args={selection,basis:'legacy-model-native-direct',dotBonusPercent:20,otherBleedsConfirmedAbsent:true,completeObservedTicks:false};
test('rolling talent bleed isolates overlapping modeled parent inputs',()=>{
 const r=rollingBleedPreview({...args,events:[parent(1,1000),tick(1.5),parent(2,2000,'b'),tick(2.5),tick(4)]});
 assert.deepEqual(r.rows.map(e=>e.predictedRaw),[90,270,180]);assert.equal(r.estimateSubtotal,540);assert.equal(r.actualDps,null);assert.equal(r.includedInNativeReport,false);
 assert.equal(rollingBleedPreview({...args,events:[parent(1,1000),tick(1.5),tick(1.5)]}).status,'unknown');
});
test('explicit raw ledger only; no duplicate card rows or live totals',()=>{
 const versionId='v2:model:jerry',direct={id:'a',versionId,role:'damage',effectId:null,skillId:'rolling_cutter',targetId:'t',time:0,amount:1000,formula:{status:'known',value:1000,formulaKey:'dummy-v2:direct-measured-input'}};
 const ledger={versionId,duration:4,events:[direct,{...direct,id:'b',effectId:'ambush',amount:300}]};
 assert.equal(rollingNativeDirectParents(ledger).length,1);
 const r=projectRollingBleedFromNativeDirect(ledger,3,20);assert.equal(r.estimateSubtotal,5*90);assert.equal(r.actualTotal,null);
 assert.equal(rollingNativeDirectParents({...ledger,versionId:'v2:model:reference'}),null);
});
