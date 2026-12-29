import test from 'node:test';
import assert from 'node:assert/strict';
import {dummyModelEvidence} from '../src/dummy-model-evidence.ts';

test('source notes match explicit card identities and keep game conditions unverified',()=>{
 assert.deepEqual(dummyModelEvidence([]),[]);
 assert.deepEqual(dummyModelEvidence([4147,4374,42]),[]);
 const [ambush,burn]=dummyModelEvidence([4678,4678,4430,4487,4276]);
 assert.match(ambush,/0\.28\.40.*2\.5 秒未受到傷害.*並非要求站立不動/);
 assert.match(ambush,/開場、零傷害、護盾及移動.*待核/);
 assert.match(burn,/4487.*4430|4430.*4487/);
 assert.match(burn,/未取得同版實戰證據/);
 assert.equal(dummyModelEvidence([4430,4487,4276]).length,1);
});
