import {test} from 'node:test';import assert from 'node:assert/strict';
import {replayHistoricalStatus as r,STATUS_SOURCE as S} from '../src/historical-status-scheduler.ts';
const p=(at,skill,part,dps,duration)=>({kind:'poison',at,source:{skill,part},dps,duration});
const b=(at,skill,amount)=>({kind:'burn',at,skill,amount,dotDamage:0});
const l=(at,skill,rawHit,fraction=.15)=>({kind:'bleed',at,source:{skill,part:'Sangrado (talento)'},rawHit,fraction,dotDamage:0});
const f=(at,dt=.5,opts={})=>({kind:'frame',at,dt,hidden:false,petrifiedMultiplier:1,poisonVulnerability:0,burnCritMultiplier:1,hpBefore:1e6,...opts});
test('poison per source, latest expiry, death and separate logs',()=>{
assert.deepEqual(r(S,[p(0,'x','a',100,5),p(.1,'x','b',200,4),p(.2,'x','c',300,3),p(.3,'x','latest',999,1),f(.5)]).ticks.map(x=>[x.raw,x.source.part]),[[300,'latest']]);
assert.deepEqual(r(S,[p(0,'x','a',100,2),p(0,'y','b',200,2),l(0,'z',1000),b(0,'w',1000),f(.5,.5,{hpBefore:30})]).ticks.map(x=>[x.kind,x.raw,x.effective]),[['poison',50,30],['poison',100,0]]);
assert.deepEqual(r(S,[p(0,'x','a',100,1),p(0,'x','b',200,2),f(1)]).ticks.map(x=>x.raw),[100]);
assert.deepEqual(r(S,[p(0,'x','a',3,1),f(.5,.5,{poisonVulnerability:.5,petrifiedMultiplier:2})]).ticks.map(x=>x.raw),[5]);
});
test('burn replaces source, refresh, fractional remainder, max one tick/frame and explicit crit',()=>{
assert.deepEqual(r(S,[b(0,'a',1000),f(.5),b(1,'b',500),f(1.5)]).ticks.map(x=>[x.raw,x.source.skill]),[[50,'a'],[70,'b']]);
assert.deepEqual(r(S,[b(0,'a',11),f(.5),f(1),f(1.5),f(2)]).ticks.map(x=>x.raw),[1,1]);
assert.deepEqual(r(S,[b(0,'a',100),f(1.2,1.2),f(1.3,.1)]).ticks.map(x=>x.raw),[5,5]);
assert.deepEqual(r(S,[b(0,'x',10),f(.5,.5,{burnCritMultiplier:3})]).ticks.map(x=>x.raw),[1]);
assert.throws(()=>r(S,[b(0,'x',10),f(.5,.5,{burnCritMultiplier:null})]));
});
test('hidden pause, bleed individual expiry, cap and invalid source/time',()=>{
assert.deepEqual(r(S,[p(0,'a','p',100,3),l(0,'b',1000),b(0,'c',100),f(2,2,{hidden:true}),f(3.2,.5)]).ticks.map(x=>[x.kind,x.raw]),[['poison',50],['bleed',1],['burn',5]]);
assert.throws(()=>r('bad',[])); assert.throws(()=>r(S,[f(1),f(.5)]));
assert.equal(r(S,[...Array.from({length:41},(_,i)=>l(0,'x'+i,60)),f(.5)]).ticks[0].raw,60);
});
