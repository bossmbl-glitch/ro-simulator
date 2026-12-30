import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveJerrySets} from '../src/jerry-set-model.ts';
import {jerryStompSetReference} from '../src/jerry-stomp-set-reference.ts';
const c=(id,lap=6)=>({key:id+':0:'+lap,card:{id},lap,plus:0});
const m=(cards)=>resolveJerrySets(cards,1e6).find(x=>x.setId==='K4996');
const reference=(cards,distances,mode='expedition')=>jerryStompSetReference(m(cards),mode,100,0,distances);
test('one exact stomp event has inclusive 4.5 boundary, no additional activation',()=>{
 const r=reference([c(4996),c(4462)],[4.5,4.5]);
 assert.equal(r.referenceOnly,true);assert.deepEqual(r.sourceKeys,['4996:0:6','4462:0:6']);
 assert.deepEqual([r.baseRadius,r.setRadius,r.baselineHits,r.setHits],[3,4.5,1,3]);
 assert.ok(Math.abs(r.delta-r.perTargetDamage*2)<1e-9);
 assert.deepEqual([reference([c(4996),c(4462)],[4.51,4.51]).setHits,reference([c(4996),c(4462)],[3,3]).baselineHits],[1,3]);
 const first=reference([c(4996,1),c(4462,1)],[4.5,4.5]);assert.deepEqual([first.baseRadius,first.setRadius,first.setHits],[3,4.5,3]);assert.notEqual(first.perTargetDamage,r.perTargetDamage);
});
test('missing, duplicate, different rank and unknown mode do not invent overrides',()=>{
 for(const cards of [[c(4462)],[c(4996),c(4462),c(4462)],[c(4996),c(4462),c(4462,1)],[c(4996),c(4996,1),c(4462)]])assert.equal(reference(cards,[4]).status,'unknown');
 assert.equal(reference([c(4996),c(4462)],[4],'world-boss').status,'unknown');
 assert.equal(reference([c(4996),c(4462)],[NaN]).status,'unknown');
});
