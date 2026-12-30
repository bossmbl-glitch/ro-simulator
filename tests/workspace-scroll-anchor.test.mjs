import {test} from 'node:test';import assert from 'node:assert/strict';
import {targetWorkspaceNavTop,workspaceScrollDestination} from '../src/workspace-scroll-anchor.ts';
test('preserve visible nav placement after a header is removed and never negative',()=>{
 assert.equal(targetWorkspaceNavTop(250,800),250);
 assert.equal(workspaceScrollDestination(400,100,250),250);
 assert.equal(workspaceScrollDestination(0,100,250),0);
 assert.equal(targetWorkspaceNavTop(-60,800),16);
 assert.equal(targetWorkspaceNavTop(1300,800),700);
 assert.equal(workspaceScrollDestination(500,NaN,200),null);
});
