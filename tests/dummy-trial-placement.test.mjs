import test from 'node:test';
import assert from 'node:assert/strict';
import {legalTrialSlots,trialPlacement,trialPartName,trialSocketLabel} from '../src/dummy-trial-placement.ts';

const card={key:'4238:0:6',name:'測試卡 改⁵',card:{equipSlot:'weapon'}};
const previous={key:'4430:0:6',name:'原卡',card:{equipSlot:'weapon'}};
const slots=[
 {id:'main:0',type:'weapon',current:previous,locked:true,partKey:'main',socketIndex:0},
 {id:'main:1',type:'weapon',current:null,locked:false,partKey:'main',socketIndex:1},
 {id:'off:shield:0',type:'shield',current:null,locked:false,partKey:'off:shield',socketIndex:0},
 {id:'main:5',type:'weapon',current:null,locked:false,partKey:'main',socketIndex:5,unopened:true},
];

test('trial includes only matching existing slots, both occupied and empty, independent of solver lock',()=>{
 assert.deepEqual(legalTrialSlots(slots,card).map(s=>s.id),['main:0','main:1']);
 assert.deepEqual(legalTrialSlots(slots,undefined),[]);
 assert.equal(trialPlacement(slots,card,''),null);
 assert.equal(trialPlacement(slots,card,'off:shield:0'),null);
 assert.equal(trialPlacement(slots,card,'main:5'),null);
 assert.equal(trialPlacement([...slots,slots[1]],card,'main:1'),null);
});
test('explicit replacement or empty socket insertion preserves current configuration and every other slot',()=>{
 const input=JSON.stringify(slots);
 const replaced=trialPlacement(slots,card,'main:0');
 assert.equal(replaced.slot,slots[0]);
 assert.deepEqual(replaced.cards,[card,null,null,null]);
 assert.deepEqual(trialPlacement(slots,card,'main:1').cards,[previous,card,null,null]);
 assert.equal(JSON.stringify(slots),input);
});
test('player-facing placement labels use localized equipment names and 1-based hole numbers',()=>{
 assert.equal(trialPartName(slots[0]),'主手武器');
 assert.equal(trialPartName(slots[2]),'副手盾牌');
 assert.equal(trialSocketLabel(slots[0]),'第 1 孔（原卡）');
 assert.equal(trialSocketLabel(slots[1]),'第 2 孔（空孔位）');
});
