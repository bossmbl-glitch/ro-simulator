import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dummyPanelFailure} from '../src/dummy-panel-recovery.ts';
test('browser module download failures require full document refresh rather than React.lazy remount',()=>{
 for(const message of ['Failed to fetch dynamically imported module: https://example.test/foo.js','Importing a module script failed.','error loading dynamically imported module','Loading chunk 225 failed','Failed to load module script'])assert.equal(dummyPanelFailure(new Error(message)),'asset');
 const error=new Error('missing asset');error.name='ChunkLoadError';assert.equal(dummyPanelFailure(error),'asset');
});
test('render diagnostics are not confused with stale assets and are safely classified',()=>{
 for(const error of [new Error('Non-finite JSON number'),new TypeError('undefined is not an object'),new Error('role X'),null,'private data'])assert.equal(dummyPanelFailure(error),'render');
});
