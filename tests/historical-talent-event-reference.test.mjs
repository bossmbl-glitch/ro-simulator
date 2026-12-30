import {test} from 'node:test';import assert from 'node:assert/strict';
import {TALENT_EVENT_SOURCE,resolveTalentBounce,resolveTalentField,emptyBleed,addTalentBleed,settleTalentBleedTick,summarizeTalentLedger} from '../src/historical-talent-event-reference.ts';
const selection=(nodeId,rank=1)=>({source:TALENT_EVENT_SOURCE,nodeId,rank,selectedConfirmed:true});
const parent={id:'a',src:'cross_ripper_slasher',part:null,target:{id:'p',x:0,y:0},time:2,loggedRawDamage:1000};
const target=(id,x,hiddenUntil=0)=>({id,x,y:0,radius:10,dead:false,hiddenUntil});
const query=(at,orderedTargets)=>({at,orderedTargets,completeAndOrdered:true});
test('bounce ordered geometry, delayed actual settlement, no recursion',()=>{
 const s=selection('guillotine_cross.0.s2af'),q=query(2,[target('p',0),target('hidden',20,3),target('outer',226.1),target('first',220),target('near',3)]);
 const r=resolveTalentBounce(s,parent,{query:q});assert.equal(r.events[0].targetId,'first');assert.equal(r.events[0].rawInput,1000);assert.equal(r.events[0].finalRaw,null);assert.equal(r.events[0].scheduledAt,2.12);
 const actual=resolveTalentBounce(s,parent,{query:q,targetAliveAtExecution:true,settlement:{targetId:'first',eventTime:2.13,loggedRawDamage:1234,hpBefore:100}});assert.equal(actual.events[0].finalRaw,1234);assert.equal(actual.events[0].effectiveDamage,100);assert.equal(actual.events[0].time,2.13);
 assert.deepEqual(resolveTalentBounce(s,{...parent,part:'Rebote'},{query:q}).events,[]);
 assert.deepEqual(resolveTalentBounce(s,parent,{query:q,targetAliveAtExecution:false}).events,[]);
 assert.equal(resolveTalentBounce(s,parent,{query:q,settlement:{targetId:'near',eventTime:2.13,loggedRawDamage:1},targetAliveAtExecution:true}).status,'unknown');
});
test('field cooldown, finite scheduled ticks and unknown remainder',()=>{
 const s=selection('ranger.1.s1af'),h={...parent,src:'cluster_bomb'};
 const tick={tick:1,query:query(3,[target('p',0),target('far',90)]),settlements:[{targetId:'p',eventTime:3,loggedRawDamage:190}]};
 const r=resolveTalentField(s,h,{previousFieldAt:null,areaMultiplier:1,ticks:[tick]});assert.equal(r.events.length,1);assert.equal(r.events[0].rawInput,200);assert.equal(r.events[0].finalRaw,190);assert.deepEqual(r.pendingTicks,[2,3,4]);assert.deepEqual(resolveTalentField(s,h,{previousFieldAt:1.5,areaMultiplier:1,ticks:[]}).events,[]);
});
test('bleed overlaps by last source and expiry',()=>{
 const h={...parent,src:'rolling_cutter',time:1},i={dotBonusPercent:20,otherBleedConfirmedAbsent:true,observedSourcePart:'Sangrado'};
 const a=addTalentBleed(selection('guillotine_cross.0.s1a3',3),h,emptyBleed('p'),i);assert.equal(a.added.dps,180);
 const b=addTalentBleed(selection('hunter.0.steel_crow'),{...h,id:'b',src:'blitz_beat',time:2},a.state,i);assert.equal(b.added.dps,60);
 const tick=time=>settleTalentBleedTick(b.state,{time,tickConfirmed:true,targetAlive:true,petrifiedMultiplier:1});
 assert.equal(tick(2.5).events[0].rawInput,120);assert.equal(tick(2.5).events[0].src,'blitz_beat');assert.equal(tick(4).events[0].rawInput,30);assert.equal(tick(5).status,'unknown');
});
test('raw report vs effective, source start distinct from event start',()=>{
 const direct={id:'a',src:'cross_ripper_slasher',part:'Golpe',time:2,finalRaw:1000,effectiveDamage:900},bounce={id:'b',src:direct.src,part:'Rebote',time:2.13,finalRaw:1234,effectiveDamage:100};
 const r=summarizeTalentLedger([direct,bounce],10,true);assert.equal(r.total,2234);assert.equal(r.rows[1].srcSince,2);assert.equal(r.rows[1].firstEventTime,2.13);assert.equal(r.rows[1].dps,154.25);assert.equal(r.rows[1].maxHit,1234);assert.equal(r.rows[1].effectiveDamage,100);
 const pending=summarizeTalentLedger([direct,{...bounce,finalRaw:null,effectiveDamage:null}],10,true);assert.equal(pending.total,null);assert.equal(pending.rows[1].sharePercent,null);
});
