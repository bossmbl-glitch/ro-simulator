import test from 'node:test';
import assert from 'node:assert/strict';
import {formatCompactNumber as f,fullNumber} from '../src/compact-number.ts';
test('traditional Chinese units and no unnecessary zeroes',()=>{
 for(const [input,expected] of [[0,'0'],[9999,'9,999'],[10000,'1 萬'],[100000,'10 萬'],[1500000,'150 萬'],[235000000,'2.35 億'],[1306304659.75,'13.06 億'],[85481948514672.64,'85.48 兆'],[1375638692629265,'1,375.64 兆'],[1e16,'1 京']])assert.equal(f(input),expected);
});
test('positive and negative, unit rollover, tiny numbers and invalid data',()=>{
 assert.equal(f(-100000,{sign:true}),'-10 萬');assert.equal(f(100000,{sign:true}),'+10 萬');assert.equal(f(-0,{sign:true}),'0');assert.equal(f(99999999),'1 億');assert.equal(f(9999.999),'1 萬');assert.equal(f(.000001,{smallScientific:.005}),'1.000e-6');assert.equal(f(Infinity),'—');assert.equal(f(NaN),'—');assert.equal(fullNumber(1306304659.75),'1306304659.75');
});
