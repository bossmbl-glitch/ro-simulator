import assert from 'node:assert/strict';
import {test} from 'node:test';
import {jobBalanceRows,soloTableChanges,HANS_JOB_REFERENCE,jobBalanceVersions} from '../src/job-balance-version.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
import {resolveRule} from '../src/version-core.ts';
test('HANS source-only job balance comparison distinguishes changed and missing old ES values',()=>{
 const changes=soloTableChanges();
 assert.equal(changes.length,25);
 assert.equal(changes.filter(r=>r.left===null).length,24);
 const merchant=changes.find(r=>r.id==='merchant');assert.equal(merchant.left,1.74);assert.equal(merchant.right,2.15);assert.equal(merchant.delta,2.15-1.74);
 assert.equal(changes.find(r=>r.id==='swordsman').delta,null);
 assert.equal(resolveRule(jobBalanceVersions,CURRENT_MODEL,'job:swordsman:ES').status,'missing');
 assert.equal(resolveRule(jobBalanceVersions,HANS_JOB_REFERENCE,'job:swordsman:ES').value,1.64);
});
test('existing rolling cutter and boss coefficients stay equal and retired aliases use exact mapping',()=>{
 const rows=jobBalanceRows('guillotine_cross');
 assert.equal(rows.find(r=>r.label==='M').left,1.34);
 for(const [key,value] of [['K:rolling_cutter:0',1.09],['K:rolling_cutter:1',1.07],['S:rolling_cutter',3.92]]){
  const row=rows.find(r=>r.label===key);assert.equal(row.left,value);assert.equal(row.right,value);assert.equal(row.delta,0);
 }
 assert.deepEqual(jobBalanceRows('kagerou'),jobBalanceRows('kagerou_rank3'));
 assert.ok(jobBalanceRows('unknown-job').every(r=>r.left===null&&r.right===null&&r.delta===null));
});
test('non-ES overlapping declared values are equal; every new or changed key is ES',()=>{
 const left=jobBalanceVersions.snapshots[CURRENT_MODEL].entries,right=jobBalanceVersions.snapshots[HANS_JOB_REFERENCE].entries;
 const keys=new Set([...Object.keys(left),...Object.keys(right)]);
 const changes=[...keys].filter(key=>left[key]?.value!==right[key]?.value);
 assert.equal(changes.length,25);
 assert.ok(changes.every(key=>key.endsWith(':ES')));
});
