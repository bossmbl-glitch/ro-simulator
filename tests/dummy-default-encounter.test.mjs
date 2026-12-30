import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultDummyEncounter} from '../src/dummy-default-encounter.ts';
test('baseline is declared full-health, no incoming events, no manual signature multiplier',()=>{
 assert.deepEqual(defaultDummyEncounter(7000,0),{playerHp:'100',primaryHp:'100',playerMaxHp:'7000',rawGearCardFlee:'0',hurtGap:'0',incomingDamage:'0',jerrySignature:'1'});
});
test('missing exact raw flee or hp does not silently become zero',()=>{
 assert.equal(defaultDummyEncounter(0,undefined).playerMaxHp,'');
 assert.equal(defaultDummyEncounter(0,undefined).rawGearCardFlee,'');
 assert.equal(defaultDummyEncounter(NaN,Infinity).rawGearCardFlee,'');
 assert.equal(defaultDummyEncounter(10,-5).rawGearCardFlee,'-5');
});
