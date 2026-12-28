import test from 'node:test';
import assert from 'node:assert/strict';
import {preserveBeforeReplace} from '../src/local-recovery.ts';
test('every replacement preserves its own exact original; quota failure prevents replacement',()=>{
 const data=new Map(),storage={setItem:(k,v)=>data.set(k,v)};
 preserveBeforeReplace(storage,'save','{"A":1}','first');preserveBeforeReplace(storage,'save','invalid JSON','second');
 assert.equal(data.get('save:recovery:first'),'{"A":1}');assert.equal(data.get('save:recovery:second'),'invalid JSON');
 assert.throws(()=>preserveBeforeReplace({setItem:()=>{throw Error('QuotaExceededError');}},'save','raw','third'),/Quota/);
});
