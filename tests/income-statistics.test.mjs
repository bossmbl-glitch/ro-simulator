import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createManualInventory,previewManualInventory,commitManualInventory} from '../src/manual-inventory.ts';
import {summarizeIncome} from '../src/income-statistics.ts';
const put=(journal,request)=>commitManualInventory(journal,previewManualInventory(journal,request));
const income=(id,at,counts)=>({id,at,operations:[{kind:'income',counts}]});
const stats=(j,p)=>summarizeIncome(j.state.history,p);

test('income periods use Taiwan midnight and Monday boundaries; quantities aggregate by exact version',()=>{
 let j=createManualInventory({a:100});
 j=put(j,income('sun','2026-12-27T15:59:59Z',{'a:1':3}));
 j=put(j,income('mon','2026-12-27T16:00:00Z',{'a:1':2,'a:2':4}));
 j=put(j,income('year','2026-12-31T16:00:00Z',{'a:2':1}));
 const before=JSON.stringify(j);
 const day=stats(j,'day');
 assert.deepEqual(day.rows.map(r=>[r.key,r.cards,r.batches]),[['2027-01-01',1,1],['2026-12-28',6,1],['2026-12-27',3,1]]);
 assert.deepEqual(stats(j,'week').rows.map(r=>[r.key,r.cards]),[['2026-12-28',7],['2026-12-21',3]]);
 const month=stats(j,'month');
 assert.deepEqual(month.rows.map(r=>[r.key,r.cards]),[['2027-01',1],['2026-12',9]]);
 assert.equal(month.rows[1].versions['a:1'],5);assert.equal(month.rows[1].versions['a:2'],4);
 assert.equal(month.totalBatches,3);assert.equal(month.totalCards,10);assert.equal(JSON.stringify(j),before);
});
test('undo excludes original batch in its original period, not negative income on undo date; corrections are excluded',()=>{
 let j=createManualInventory({a:10});
 j=put(j,income('one','2026-12-01T03:00:00Z',{a:5}));
 j=put(j,income('two','2026-12-02T03:00:00Z',{b:3}));
 j=put(j,{id:'fixed',at:'2026-12-03T03:00:00Z',operations:[{kind:'set-bag',counts:{c:20}}]});
 j=put(j,{id:'undo-one',at:'2026-12-29T03:00:00Z',undo:'one'});
 const out=stats(j,'day');
 assert.deepEqual(out.rows.map(r=>[r.key,r.cards]),[['2026-12-02',3]]);
 assert.equal(out.totalBatches,1);assert.equal(out.reversedBatches,1);assert.equal(out.excludedBatches,1);
 assert.equal(stats(createManualInventory({a:900}),'day').totalCards,0);
});
test('legacy undo-of-undo restores the original period once, not the reversal date; malformed chains fail closed',()=>{
 let j=createManualInventory({});
 j=put(j,income('one','2026-12-01T02:00:00Z',{a:4}));
 j=put(j,{id:'undo-one',at:'2026-12-02T02:00:00Z',undo:'one'});
 const old=structuredClone(j.state.history);
 // Archived v1 replay historically allowed reversing an undo; new transactions do not.
 old[1].reversedBy='undo-of-undo';
 const at='2026-12-03T02:00:00Z',versionId=old[1].versionId;
 old.push({id:'undo-of-undo',at,versionId,signature:JSON.stringify({versionId,request:{id:'undo-of-undo',at,undo:'undo-one'}}),resources:['bag:a'],changes:[{resource:'bag',key:'a',before:0,after:4}]});
 const out=summarizeIncome(old,'day');
 assert.deepEqual(out.rows.map(r=>[r.key,r.cards]),[['2026-12-01',4]]);
 assert.throws(()=>summarizeIncome([...old,old[0]],'day'));
 assert.throws(()=>summarizeIncome([{...old[0],reversedBy:'missing'}],'month'));
});
test('mixed corrections and zero-change legacy data are excluded; malformed amount mismatches are rejected',()=>{
 let j=createManualInventory({});
 j=put(j,{id:'mixed',at:'2026-12-01T03:00:00Z',operations:[{kind:'income',counts:{a:10}},{kind:'set-bag',counts:{a:4}}]});
 assert.equal(stats(j,'day').excludedBatches,1);
 j=put(j,income('good','2026-12-02T00:00:00Z',{b:3}));
 const bad=structuredClone(j.state.history);bad[1].changes[0].after=2;
 assert.throws(()=>summarizeIncome(bad,'day'));
});

test('ambiguous legacy local timestamp cannot be assigned a false Taiwan period',()=>{
 const journal=put(createManualInventory({}),income('ambiguous','2026-12-28T00:00:00',{a:1}));
 assert.throws(()=>stats(journal,'day'),/explicit timezone/);
});
