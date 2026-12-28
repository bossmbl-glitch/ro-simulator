import test from 'node:test';
import assert from 'node:assert/strict';
import {preserveBeforeReplace,writeLoadoutSnapshot} from '../src/local-recovery.ts';
test('every replacement preserves its own exact original; quota failure prevents replacement',()=>{
 const data=new Map(),storage={setItem:(k,v)=>data.set(k,v)};
 preserveBeforeReplace(storage,'save','{"A":1}','first');preserveBeforeReplace(storage,'save','invalid JSON','second');
 assert.equal(data.get('save:recovery:first'),'{"A":1}');assert.equal(data.get('save:recovery:second'),'invalid JSON');
 assert.throws(()=>preserveBeforeReplace({setItem:()=>{throw Error('QuotaExceededError');}},'save','raw','third'),/Quota/);
});

test('manual inventory persistence failure keeps prior counts and history together; retry safely replaces one snapshot',()=>{
 const key='save',prior={owned:{A:23},inventoryJournal:{state:{history:[]}},saves:['other profile']};
 const candidate={owned:{A:42},inventoryJournal:{state:{history:[{id:'batch-A'}]}},saves:prior.saves};
 const data=new Map([[key,JSON.stringify(prior)]]);let fail=true;
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(k===key&&fail)throw Error('QuotaExceededError');data.set(k,v);}};
 assert.throws(()=>writeLoadoutSnapshot(storage,key,candidate),/Quota/);
 assert.deepEqual(JSON.parse(data.get(key)),prior);assert.equal(data.get(key+':before-v1-core'),JSON.stringify(prior));
 fail=false;writeLoadoutSnapshot(storage,key,candidate);assert.deepEqual(JSON.parse(data.get(key)),candidate);
 assert.equal(data.get(key+':before-v1-core'),JSON.stringify(prior),'retain the original migration backup');
});
