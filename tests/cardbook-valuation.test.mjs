import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cardbookValuation} from '../src/cardbook-valuation.ts';
test('exact version manual price including zero, average and reported quotes are separated from missing prices and finite listings',()=>{
 const bag=Object.freeze({manual:2,free:1,average:3,listed:5,reported:1,unknown:7,'obsolete':2,'empty':0});
 const manual=Object.freeze({manual:12.1,free:0,obsolete:1000});
 const quotes={manual:{kind:'listing',quantity:1,value:100,date:'2026-12-08'},average:{kind:'average',value:3.1,date:'2026-12-08'},listed:{kind:'listing',quantity:2,value:4.2,date:'2026-12-08'},reported:{kind:'reported',value:1,date:'2026-12-08'},obsolete:{kind:'average',value:1,date:'2026-12-08'}};
 const out=cardbookValuation(bag,new Set(['manual','free','average','listed','reported','unknown','empty']),manual,k=>quotes[k]);
 assert.equal(out.totalCards,21);assert.equal(out.coveredCards,9);assert.equal(out.unknownCards,12);
 assert.equal(out.knownAmount,42.9);
 const row=k=>out.rows.find(r=>r.key===k);
 assert.equal(row('manual').source,'manual');assert.equal(row('free').amount,0);
 assert.deepEqual([row('listed').covered,row('listed').unknown,row('listed').reason],[2,3,'listing-limit']);
 assert.equal(row('obsolete').source,'unknown');assert.equal(row('obsolete').reason,'version');
 assert.equal(row('unknown').amount,null);assert.equal(row('empty'),undefined);assert.equal(bag.listed,5);
});
test('missing quotes are never valued at zero or another tier and explicit zero remains known',()=>{
 const out=cardbookValuation({'a:0:6':3},new Set(['a:0:6','a:0:5']),{'a:0:5':2},()=>undefined);
 assert.equal(out.knownAmount,null);assert.equal(out.unknownCards,3);
 assert.equal(cardbookValuation({x:1},new Set(['x']),{x:0},()=>undefined).knownAmount,0);
 assert.equal(cardbookValuation({},new Set(),{},()=>undefined).knownAmount,null);
});
test('invalid quantities, fractional precision and arithmetic overflow fail closed',()=>{
 for(const [bag,prices] of [[{a:-1},{a:3}],[{a:1.2},{a:3}],[{a:1},{a:NaN}],[{a:1},{a:0.01}],[{a:Number.MAX_SAFE_INTEGER},{a:1}]]){
  assert.throws(()=>cardbookValuation(bag,new Set(['a']),prices,()=>undefined));
 }
 assert.throws(()=>cardbookValuation({a:1},new Set(['a']),{},()=>({kind:'listing',value:1,quantity:-1,date:'2026-12-09'})));
});
