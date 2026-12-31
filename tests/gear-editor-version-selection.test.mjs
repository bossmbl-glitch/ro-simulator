import {test} from 'node:test';import assert from 'node:assert/strict';import {editorGearTiers,editorGearVersions,editorVersionForTier,editorVersionLabel} from '../src/gear-editor-version-selection.ts';import {gearVersionKey} from '../src/equipment-difficulty.ts';
const options=[{tier:8,raid:true,difficulty:6,hell5:true},{tier:8,raid:false},{tier:8,raid:true,difficulty:4},{tier:9,raid:false},{tier:9,raid:true,difficulty:4},{tier:10,raid:true,difficulty:6,hell5:true},{tier:10,raid:false,enhanced:true,enhancedChapter:60},{tier:11,raid:false,observedT11:'obs11:11:1'}];
test('tiers and variants are separate with unmodified exact identities',()=>{assert.deepEqual(editorGearTiers(options),[8,9,10,11]);const eight=editorGearVersions(options,8);assert.deepEqual(eight.map(gearVersionKey),['raid:8:6','normal:8','raid:8:4']);assert.deepEqual(eight.map(editorVersionLabel),['地獄Ⅴ','一般','地獄Ⅲ']);assert.match(editorVersionLabel(options[6]),/無際/);assert.doesNotMatch(editorVersionLabel(options[7]),/T11/);});
test('changing tier preserves difficulty if possible; otherwise chooses only a legal variant',()=>{assert.equal(gearVersionKey(editorVersionForTier(options,'raid:8:4',9)),'raid:9:4');assert.equal(gearVersionKey(editorVersionForTier(options,'raid:8:6',9)),'normal:9');assert.equal(gearVersionKey(editorVersionForTier(options,'normal:8',11)),'obs11:11:1');assert.equal(editorVersionForTier(options,'normal:8',7),null);});
import {clearActiveScheme,switchPlan} from '../src/weapon-plans.ts';
test('explicit clear resets the active draft only and remains empty after switches',()=>{
 const a={off:'shield',extra:{},selected:{'main:0':'card-a'},locked:{},job:'mage',gearLoadout:{main:{itemId:11}},statPlan:{points:9}};
 const b={...a,selected:{'main:0':'card-b'},gearLoadout:{main:{itemId:22}}};
 const blank={off:'shield',extra:{},selected:{},locked:{},job:'swordsman',gearLoadout:{},statPlan:{points:0}};
 const plans={scope:'full-v1',active:0,stored:[null,b,null,null],names:['A','B','C','D']};
 const before=JSON.stringify({a,plans,blank});const cleared=clearActiveScheme(a,plans,blank);
 assert.deepEqual(cleared.next,blank);assert.equal(cleared.plans.active,0);assert.deepEqual(cleared.plans.stored[1],b);assert.deepEqual(cleared.plans.names,plans.names);assert.equal(JSON.stringify({a,plans,blank}),before);
 const switched=switchPlan(cleared.next,cleared.plans,1);assert.deepEqual(switched.next,b);assert.deepEqual(switchPlan(switched.next,switched.plans,0).next,blank);
});
