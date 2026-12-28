import {formatTimelineDamage} from '../src/dummy-v2-labels.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {damageTimeline} from '../src/dummy-v2-timeline.ts';

const event=(time,damage,target=0,source='direct')=>({time,damage,target,source});
const run={events:[event(10,4),event(5,2,1,'ifrit'),event(0,1),event(4.999,3)],
 all:{hits:4,damage:10,incomplete:true},main:{hits:3,damage:8,incomplete:true}};
test('unsorted events, exact boundaries, shared time, main target and partial models',()=>{
 const before=structuredClone(run);
 const all=damageTimeline(run,'all',10);
 assert.deepEqual(all.bins,[{start:0,end:5,damage:4,hits:2},{start:5,end:10,damage:6,hits:2}]);
 assert.equal(all.incomplete,true);
 const main=damageTimeline(run,'main',10.25);
 assert.deepEqual(main.bins.map(b=>b.damage),[4,0,4]);
 assert.equal(main.bins[2].end,10.25);
 assert.equal(main.bins.reduce((sum,b)=>sum+b.hits,0),3);
 assert.equal(main.bins.reduce((sum,b)=>sum+b.damage,0),8);
 assert.deepEqual(run,before);
});
test('no positive events is distinct from missing, invalid or truncated data',()=>{
 const empty={events:[],all:{hits:0,damage:0,incomplete:false}};
 assert.equal(damageTimeline(empty,'all',1).hits,0);
 for(const duration of [0,121,Infinity,NaN])assert.equal(damageTimeline(run,'all',duration),null);
 for(const events of [[],[event(11,10)],[event(-1,10)],[event(0,NaN)],[event(0,0)],[event(0,10,0,'unknown')]]){
  assert.equal(damageTimeline({...run,events},'all',10),null);
 }
 const full=n=>({events:Array(n).fill(event(0,1)),all:{hits:n,damage:n,incomplete:false}});
 assert.equal(damageTimeline(full(20000),'all',120).bins.length,24);
 assert.equal(damageTimeline(full(20001),'all',120),null);
});

test('timeline display rounds only for presentation and preserves tiny positives',()=>{
 assert.equal(formatTimelineDamage(1248.8292226038086),'1,248.83');
 assert.equal(formatTimelineDamage(1000000),'1,000,000');
 assert.equal(formatTimelineDamage(.005),'0.01');
 assert.equal(formatTimelineDamage(.00499),'4.99e-3');
 assert.equal(formatTimelineDamage(Number.MIN_VALUE),'4.94e-324');
 assert.equal(formatTimelineDamage(0),'0');
});
