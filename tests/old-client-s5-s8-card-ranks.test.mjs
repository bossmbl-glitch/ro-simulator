import {test} from 'node:test';import assert from 'node:assert/strict';
import {OLD_CARD_RANK_SOURCE as s,oldS5S8CardRank as rank,oldS7ParentAmount as parent} from '../src/old-client-s5-s8-card-ranks.ts';
const get=(id,i)=>rank(id,i,s.version,s.sourceSHA)?.values;
test('16 exact 22-entry tables keep original rank discontinuities and scope',()=>{
 for(const id of [4692,4683,4684,4685,4686,4687,4688,4689,4990,4991,4352,4679,4242,4462,4996,4146]) for(let n=0;n<22;n++)assert.ok(get(id,n),id+':'+n);
 assert.equal(get(4990,6).mult,4);assert.equal(get(4990,12).mult,6);assert.equal(get(4685,12).chance,.18);
 assert.equal(get(4692,0).ls,.05);assert.equal(get(4692,21).ls,.1);
 assert.equal(get(4146,21).chance,1);assert.equal(rank(4990,0,'0.38.0',s.sourceSHA),null);assert.equal(get(4990,22),undefined);
});
test('S8 seven costs stable in exact historical table',()=>{
 for(const [id,k,v] of [[4683,'cHurt',.06],[4684,'cSpd',.25],[4684,'cDmg',.2],[4684,'cAfter',3],[4685,'cSelf',.02],[4686,'cCd',.08],[4687,'cStill',.15],[4688,'cRegen',.5],[4689,'cHp',.06]])for(let n=0;n<22;n++)assert.equal(get(id,n)[k],v);
});
test('nominal S7 call inputs preserve parent PVP factor and exact aK boundary',()=>{
 const b={version:s.version,sourceSHA:s.sourceSHA,cardId:4352,rankIndex:0,avg:100,maxHpPct:2,armor:100,mode:'pvp-like',aK:1.2,rank4996:null};
 assert.equal(parent(b).parentAmount,324);assert.equal(parent({...b,cardId:4242}).parentAmount,900);
 const x=parent({...b,cardId:4462,rank4996:0});assert.equal(x.radius,4.5);assert.ok(Math.abs(x.parentAmount-430)<1);assert.equal(parent({...b,cardId:4462,rank4996:22}),null);
});
