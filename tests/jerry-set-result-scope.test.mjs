import test from 'node:test';
import assert from 'node:assert/strict';
import {groupSetResultScope,setResultScopeText} from '../src/jerry-set-result-scope.ts';
import source from '../src/data/hans-card-sets.json' with {type:'json'};
test('all 17 documented group sets have a classified effect purpose; pairs not inferred',()=>{
 const groups={ 'event-damage':['S1','S3','S5','S6','S7','S11'],modifier:['S2','S4','S8','S10','S15'],survival:['S9','S12','S13','S14','S17'],utility:['S16']};
 assert.equal(source.sets.length,17);
 for(const set of source.sets){
  const expected=Object.entries(groups).find(([,ids])=>ids.includes(set.id))?.[0];
  assert.ok(expected,set.id);
  assert.equal(groupSetResultScope(set.id,set.tiers),expected,set.id);
 }
 assert.equal(groupSetResultScope('K4242',[2]),'unknown');
});
test('S6 and S7 low tiers do not falsely show outgoing attack events',()=>{
 assert.equal(groupSetResultScope('S6',[2]),'modifier');
 assert.equal(groupSetResultScope('S7',[3]),'survival');
 assert.equal(groupSetResultScope('S7',[3,4]),'event-damage');
});
test('no fake zero or attributed extra damage in scope descriptions',()=>{
 assert.match(setResultScopeText['event-damage'].detail,/尚未計入本場/);
 assert.match(setResultScopeText.modifier.detail,/不另外加一筆傷害/);
 assert.match(setResultScopeText.survival.detail,/不是額外攻擊/);
 assert.match(setResultScopeText.utility.detail,/不獨立計為傷害/);
});
