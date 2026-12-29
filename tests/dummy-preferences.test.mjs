import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultDummyPreferences,isDummyPreferences} from '../src/dummy-preferences.ts';
test('legacy absence is separate from explicit validated scene preferences; observations/results cannot enter preferences',()=>{
 assert.equal(isDummyPreferences(defaultDummyPreferences),true);
 assert.equal(isDummyPreferences({...defaultDummyPreferences,targetCount:'6',targetsHit:'2',duration:'15',gap:'0.25',ranking:'primary'}),true);
 for(const patch of [{targetCount:'0'},{targetsHit:'5'},{duration:'NaN'},{duration:'0'},{gap:'Infinity'},{level:'31'},{ranking:'other'},{boss:'yes'},
  {measured:'100'},{observedDps:{all:10}},{trialId:'123'},{result:0},{schema:2},{duration:10}]){
  assert.equal(isDummyPreferences({...defaultDummyPreferences,...patch}),false,JSON.stringify(patch));
 }
 assert.equal(isDummyPreferences(undefined),false);assert.equal(isDummyPreferences(null),false);
});
