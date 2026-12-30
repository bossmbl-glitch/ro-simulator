import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimateJerryCurrentHit} from '../src/jerry-current-hit.ts';
const row={kind:'ranged',base:75,sourceVersion:'0.28.31',notes:'archived base'};
const panel={meleeAtk:0,rangedAtk:100,matk:0,damageBonus:20,critMult:2};
test('Jerry estimate uses project archived formula and explicit missing factors, not public preview',()=>{
 const result=estimateJerryCurrentHit(row,'hunter','beast_strafing',2,panel,10);
 assert.ok(result.normal>0);assert.equal(result.jobFactor,1.15);assert.equal(result.evidence.jobLayer,'0.18.0');
 assert.equal(result.theoreticalCritical,result.normal*2);assert.equal(result.dps,null);
 assert.ok(Math.abs(result.normal-row.base*result.power*1.2*1.15*(result.skillFactor??1)*1.1)<1e-8);
 assert.equal(estimateJerryCurrentHit({...row,sourceVersion:'V0.37.0'},'hunter','beast_strafing',2,panel),null);
 assert.equal(estimateJerryCurrentHit({...row,base:0},'hunter','beast_strafing',2,panel),null);
 assert.equal(estimateJerryCurrentHit(row,'guillotine_cross','rolling_cutter',3,panel),null);
});
