import test from 'node:test';
import assert from 'node:assert/strict';
import {createVersionRegistry,resolveRule,compareVersionRule,changedRuleKeys,listKnownRules,canonicalJson} from '../src/version-core.ts';
const evidence={reference:'synthetic-fixture',sourceVersion:'fixture-1',confidence:'verified',scope:'test-only; not game values'};
const known=value=>({status:'known',value,evidence});
function fixture(){return createVersionRegistry([
 {id:'history',channel:'history',evidence,entries:{'gear:1':known({multiplier:2,affixMultiplier:3}),'tier:1':known(1)}},
 {id:'A',channel:'jerry-current',baseVersionId:'history',evidence,entries:{'difficulty:V':{status:'not-existent',reason:'Not in A',evidence}}},
 {id:'B',channel:'hans-preview',baseVersionId:'history',evidence,entries:{'gear:1':known({multiplier:4,affixMultiplier:5}),'difficulty:V':known(5),'tier:9':known(9),'coefficient':{status:'unknown',reason:'No same-version evidence',evidence}}},
 ],'A');}
test('same stable ID resolves independently; defaults and historical snapshots are explicit',()=>{
 const db=fixture(),comparison=compareVersionRule(db,'A','B','gear:1');
 assert.equal(db.currentJerryVersionId,'A');
 assert.deepEqual(comparison.left.value,{multiplier:2,affixMultiplier:3});
 assert.deepEqual(comparison.right.value,{multiplier:4,affixMultiplier:5});
 assert.equal(comparison.left.definedIn,'history');
 assert.equal(resolveRule(db,'history','gear:1').value.multiplier,2);
 assert.throws(()=>{comparison.right.value.multiplier=99;},TypeError);
 assert.equal(resolveRule(db,'B','gear:1').value.multiplier,4);
});
test('absent, unknown and not-existent stay distinct; no fallback into another channel',()=>{
 const db=fixture();
 assert.equal(resolveRule(db,'A','difficulty:V').status,'not-existent');
 assert.equal(resolveRule(db,'A','coefficient').status,'missing');
 assert.equal(resolveRule(db,'B','coefficient').status,'unknown');
 assert.throws(()=>resolveRule(db,'unknown','gear:1'),/Unknown rules version/);
 assert.deepEqual(listKnownRules(db,'A','tier:').map(c=>c.key),['tier:1']);
 assert.deepEqual(listKnownRules(db,'B','tier:').map(c=>c.key),['tier:1','tier:9']);
 assert.deepEqual(changedRuleKeys(db,'A','B',['gear:1','tier:1','coefficient']),['gear:1','coefficient']);
});
test('caller mutation, inherited property keys, duplicate IDs, cycles and missing bases are rejected',()=>{
 const original={id:'A',channel:'jerry-current',evidence,entries:{x:known(2)}};
 const db=createVersionRegistry([original],'A');original.entries.x.value=9;
 assert.equal(resolveRule(db,'A','x').value,2);
 assert.throws(()=>createVersionRegistry([original,original],'A'),/Duplicate/);
 assert.throws(()=>createVersionRegistry([{...original,baseVersionId:'B'}],'A'),/Missing declared base/);
 assert.throws(()=>createVersionRegistry([{...original,baseVersionId:'A'}],'A'),/Cyclic/);
 assert.throws(()=>resolveRule(db,'A','__proto__'),/Invalid key/);
 assert.throws(()=>createVersionRegistry([{...original,entries:{x:known(NaN)}}],'A'),/Non-finite/);
});
test('version comparison cannot alter physical inventory, save identity or configuration',()=>{
 const config={owned:{'4678:0:6':23},saves:[null,null,null,null],weaponPlans:{active:0,stored:[null,null,null,null]}};
 const before=canonicalJson(config),db=fixture();
 compareVersionRule(db,'A','B','gear:1');
 assert.equal(canonicalJson(config),before);
 assert.equal(canonicalJson({b:2,a:1}),canonicalJson({a:1,b:2}));
});
