import assert from 'node:assert/strict';
import {test} from 'node:test';
import {withoutOneSocket,singleCardDpsDelta} from '../src/dummy-single-card.ts';
test('removing one exact socket keeps every identical card copy and does not write the input',()=>{
 const card=Object.freeze({key:'4678:0:6'}),other=Object.freeze({key:'4430:0:6'});
 const slots=Object.freeze([{id:'garment:0',current:card},{id:'garment:1',current:card},{id:'other:0',current:other},{id:'empty',current:null}].map(Object.freeze));
 assert.deepEqual(withoutOneSocket(slots,'garment:0'),[card,other]);assert.equal(slots[0].current,card);
 assert.equal(withoutOneSocket(slots,'empty'),null);assert.equal(withoutOneSocket(slots,'garment'),null);
 assert.equal(withoutOneSocket([...slots,{id:'garment:0',current:other}],'garment:0'),null);
 assert.equal(withoutOneSocket([{id:'x',current:card,unopened:true}],'x'),null);
});
test('single-card effect is a signed rerun difference on the same duration, not additive source damage',()=>{
 assert.deepEqual(singleCardDpsDelta({all:500,primary:200},{all:550,primary:100},10),{all:{withCard:50,withoutCard:55,delta:-5},primary:{withCard:20,withoutCard:10,delta:10}});
 assert.deepEqual(singleCardDpsDelta({all:0,primary:0},{all:0,primary:0},1).all,{withCard:0,withoutCard:0,delta:0});
 for(const value of [NaN,0,-1,Infinity])assert.throws(()=>singleCardDpsDelta({all:2,primary:1},{all:2,primary:1},value));
 assert.throws(()=>singleCardDpsDelta({all:1,primary:2},{all:2,primary:1},1));
});
