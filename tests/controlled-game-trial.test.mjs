import test from 'node:test';
import assert from 'node:assert/strict';
import {compareControlledGameTrials as compare} from '../src/controlled-game-trial.ts';
const context={gameVersion:'measured sample',role:'test role',target:'Baphomet',variable:'Ambush',duration:10,targetCount:3,conditionsMatched:true};
const side=(all,primary=null,hits=null)=>({all,primary,hits});
const pair=(a,b)=>({baseline:a,candidate:b});
test('pairwise observed ratios and repeat count, never a game mechanism proof',()=>{
 const r=compare(context,[pair(side(100,60,10),side(200,90,15)),pair(side(50,30,8),side(150,30,9)),pair(side(1000,500),side(4000,1000))]);
 assert.equal(r.status,'repeated-observation');assert.equal(r.ratio.median,3);assert.equal(r.ratio.min,2);assert.equal(r.ratio.max,4);assert.equal(r.primaryRatio.median,1.5);assert.equal(r.deltaDps.median,10);assert.equal(r.hitDelta.median,3);assert.equal(r.mechanismVerified,false);
});
test('zero baseline and missing primary stay unknown; no fake multiplier',()=>{
 const r=compare(context,[pair(side(0),side(200))]);assert.equal(r.status,'limited-observation');assert.equal(r.ratio,null);assert.equal(r.primaryRatio,null);assert.equal(r.zeroBaselineCount,1);assert.equal(r.rows[0].deltaDps,20);
});
test('strict matched conditions and valid measured values',()=>{
 const p=[pair(side(100),side(200))];for(const patch of [{conditionsMatched:false},{gameVersion:''},{duration:0},{targetCount:1.5},{variable:''}])assert.equal(compare({...context,...patch},p),null);
 for(const invalid of [side(100,200),side(-1),side(1,null,1.5),side(NaN),side(100,undefined)]){if(invalid.primary===null&&invalid.all===100&&invalid.hits===null)continue;assert.equal(compare(context,[pair(invalid,side(200))]),null);}
 assert.equal(compare(context,[]),null);assert.equal(compare(context,Array.from({length:31},()=>p[0])),null);
});
