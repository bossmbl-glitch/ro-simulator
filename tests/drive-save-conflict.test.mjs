import assert from 'node:assert/strict';
import {test} from 'node:test';
import {driveSaveDecision} from '../src/drive-save-conflict.ts';
test('before append recheck remote head and exact local snapshot; stale consent cannot upload',()=>{
 assert.equal(driveSaveDecision(null,null,'a','a'),'ready');
 assert.equal(driveSaveDecision('1','2','a','a'),'remote-changed');
 assert.equal(driveSaveDecision('1','2','a','b'),'local-changed');
 assert.equal(driveSaveDecision('1','2','a','a',{head:'2',snapshot:'a'}),'ready');
 assert.equal(driveSaveDecision('1','3','a','a',{head:'2',snapshot:'a'}),'remote-changed');
 assert.equal(driveSaveDecision('1','2','b','b',{head:'2',snapshot:'a'}),'local-changed');
 assert.equal(driveSaveDecision(null,'1','a','a'),'remote-changed');
 assert.equal(driveSaveDecision('1',null,'a','a'),'remote-changed');
});
