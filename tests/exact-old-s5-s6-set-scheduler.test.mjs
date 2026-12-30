import assert from 'node:assert/strict';import {test} from 'node:test';
import {OLD_S56_SOURCE,replayExactOldS5S6 as replay,exactOldS56Factors as factors,exactOldS56Membership as membership,replayExactOldAvatarStack as avatar} from '../src/exact-old-s5-s6-set-scheduler.ts';
const absent={confirmed:true,kind:'absent'},native=index=>({confirmed:true,kind:'native',index});
const m={confirmed:true,rawCmCsIds:[4680,4013,4087,4681],effective4990:absent};
const m7={...m,rawCmCsIds:[4680,4013,4087,4681,4682,4043,4146]};
const s6={...m,rawCmCsIds:[4990,4690,4691,4692],effective4990:absent};
const base={version:'0.28.31',mainSha:OLD_S56_SOURCE.mainSha,mode:'ordinary',basicAttack:'atk',duration:200,membership:m,completeStream:true,events:[],receipts:[]};
const t=(id,time)=>({kind:'tick',id,time}),h=(id,time,damage,part)=>({kind:'hit',id,time,damage,src:'skill',part}),r=(eventId,targetId='x',hpBefore)=>({eventId,contacts:[{targetId,alive:true,hpBefore}]});
test('S5 first after15 seconds, bite after another second, separate raw/effective',()=>{
 const x=replay({...base,events:[t('a',0),h('h1',1,100),h('h2',2,200),h('p',3,999,'old-proc'),t('b',15),t('c',16),t('d',19)],receipts:[r('bite:ant:b:c','x',6),r('bite:ant:b:d')]});
 assert.equal(x.average,103);assert.deepEqual(x.ledger.map(e=>e.time),[16,19]);assert.equal(x.aggregate.allRaw,104);assert.equal(x.aggregate.knownEffective,6);assert.equal(x.aggregate.allEffective,null);assert.equal(x.aggregate.actualGameDps,null);assert.equal(x.lifecycle[0].expires,75);
});
test('S5 cap check before expiry removal, no catchup',()=>{
 const x=replay({...base,events:[t('a',0),t('b',15),t('c',30),t('d',45),t('e',60),t('f',75),t('g',90)]});assert.deepEqual(x.lifecycle.filter(x=>x.kind==='spawn').map(p=>p.time),[15,30,45,60,90]);assert.equal(x.lifecycle.find(p=>p.kind==='expiry').time,75);
});
test('S5 7set requires4146, exact PVP expiry, no final bite',()=>{
 assert.equal(membership({...m7,rawCmCsIds:[...m7.rawCmCsIds.slice(0,-1),4198]}).S5,4);
 const scene={...base,membership:m7,events:[t('a',0),h('h',1,100),t('b',15),t('c',135)],receipts:[r('expire:ant:b:c','a',30)]};
 const x=replay(scene);assert.ok(x.ledger.some(e=>e.kind==='ant-expiry'&&e.raw===150&&e.effective===30));assert.equal(x.ledger.find(e=>e.eventId==='bite:ant:b:c'),undefined);assert.equal(x.lifecycle[0].expires,135);
 const p=replay({...scene,mode:'pvp-like'});assert.equal(p.ledger.find(e=>e.kind==='ant-expiry').raw,75);assert.equal(factors(p,16).queenChanceReference,null);
});
test('S6 immediate bolt, strict end, no catch-up; P4990 fallback exact',()=>{
 const x=replay({...base,membership:s6,events:[t('a',0),h('h',1,50),t('b',90),t('c',93),t('d',100),t('e',180)],receipts:[{eventId:'bolt:b',contacts:[{targetId:'a',alive:true,hpBefore:999},{targetId:'b',alive:true,hpBefore:3}]},r('bolt:c'),{eventId:'bolt:e',contacts:[]}]});
 assert.deepEqual(x.ledger.map(e=>e.time),[90,90,93,180]);assert.equal(x.aggregate.allRaw,612);assert.equal(x.aggregate.knownEffective,207);assert.equal(x.aggregate.allEffective,null);assert.equal(factors(x,90).normalPipelineMultiplier,1.25);assert.equal(factors(x,100).normalPipelineMultiplier,1);assert.equal(factors(x,90).independentDemonDescentDamage,null);
});
test('native Q4990 rank22 (31.84/7), DD requires separate actual4991',()=>{
 const mm={...s6,rawCmCsIds:[...s6.rawCmCsIds,4991],effective4990:native(22)};
 const x=replay({...base,membership:mm,events:[t('a',0),h('h',1,100),t('b',90)],receipts:[r('bolt:b','x',500)]});assert.equal(x.ledger[0].raw,3184);assert.equal(x.membership.rank4990.bounce,7);assert.equal(x.ledger[0].effective,500);assert.deepEqual(factors(x,90).demonDescentChanceMultiplier,{coefficient:2,requiresActiveCardId:4991});
});
test('duplicate events, orphan receipt, invalid rank, hero, incomplete stream fail closed',()=>{
 assert.equal(replay({...base,events:[t('a',0),t('a',1)]}),null);
 assert.equal(replay({...base,events:[t('a',0),t('b',15),t('c',16)],receipts:[{eventId:'bite:ant:b:c',contacts:[{targetId:'a',alive:true},{targetId:'b',alive:true}]}]}),null);
 assert.equal(replay({...base,receipts:[r('not-known')]}),null);
 assert.equal(membership({...m,effective4990:native(1)}),null);assert.equal(membership({...s6,rawCmCsIds:[...s6.rawCmCsIds,4971]}),null);assert.equal(membership({...s6,effective4990:native(23)}),null);
 assert.equal(replay({...base,completeStream:false}).aggregate.allRaw,null);const x=replay({...base,membership:s6,events:[t('a',0),h('h',1,100),t('b',90)]});assert.equal(x.aggregate.allRaw,null);assert.equal(x.ledger[0].status,'contact-unconfirmed');
});
test('Avatar shared gate .3s, +1.5, cap6, explicit target before reset',()=>{
 const mm={...s6,effective4990:native(1)};
 const x=avatar(mm,[{id:'h1',kind:'hurt',time:0},{id:'d1',kind:'dodge',time:.1},{id:'d2',kind:'dodge',time:.3},{id:'h2',kind:'hurt',time:.6},{id:'d3',kind:'dodge',time:.91},{id:'t1',kind:'tick',time:1,targetPresent:false},{id:'t2',kind:'tick',time:1.01,targetPresent:true}]);
 assert.deepEqual(x.rows.map(r=>r.stacks),[1.5,1.5,3,4.5,6,6,0]);assert.equal(x.rows.at(-1).release,true);
 const y=avatar(mm,[{id:'h1',kind:'hurt',time:0},{id:'d2',kind:'dodge',time:.3},{id:'h2',kind:'hurt',time:.6},{id:'d3',kind:'dodge',time:.91},{id:'t1',kind:'tick',time:1}]);assert.equal(y.stacks,null);assert.equal(y.unresolvedEvent,'t1');assert.equal(avatar(s6,[]),null);
});
