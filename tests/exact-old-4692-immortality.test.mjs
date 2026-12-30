import {test} from 'node:test';import assert from 'node:assert/strict';
import {OLD_4692_SOURCE as s,replayExactOld4692 as replay} from '../src/exact-old-4692-immortality.ts';
const base={version:s.version,mainSha:s.mainSha,actual4692Index:0,completeStream:true};
const hurt=(t,id,hp=20,formActive=false)=>({kind:'hurt',id,time:t,hpBefore:hp,incoming:100,formActive});
test('lethal guard, no reentry, main-hit lifesteal and explicit threshold',()=>{
 const x=replay({...base,events:[hurt(0,'a'),hurt(1,'b',1),{kind:'main-hit',id:'h',time:2,damage:100},{kind:'tick',id:'t',time:5,hp:19,maxHp:100},{kind:'tick',id:'t2',time:5.1,hp:20,maxHp:100}]});
 assert.equal(x.rows[0].triggered,true);assert.equal(x.rows[0].protectedIncoming,19);assert.equal(x.rows[0].cooldownUntil,120);
 assert.equal(x.rows[1].triggered,false);assert.equal(x.rows[1].protectedIncoming,0);assert.equal(x.rows[2].nominalHeal,5);
 assert.equal(x.rows[3].doomRequested,20);assert.equal(x.rows[3].doomResult,null);assert.equal(x.rows[4].pendingUntil,0);assert.equal(x.actualGameHp,null);
});
test('S6 form fallback allows lethal guard without cooldown, no inferred death',()=>{
 const x=replay({...base,actual4692Index:null,events:[hurt(0,'a',20,true),{kind:'tick',id:'t',time:5,hp:50,maxHp:100},hurt(6,'b',20,true)]});
 assert.equal(x.rows[0].triggered,true);assert.equal(x.rows[0].cooldownUntil,0);assert.equal(x.rows[2].triggered,true);
 assert.equal(replay({...base,actual4692Index:null,events:[hurt(0,'a',1,true)]}).rows[0].triggered,false);
 assert.equal(replay({...base,events:[hurt(0,'a'),hurt(1,'a')]}),null);
});
