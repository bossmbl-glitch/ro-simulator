import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateEffectV3KillBatch,EFFECT_V3_KILL_SCHEMA,EFFECT_V3_KILL_IMPLEMENTED} from '../src/effect-v3-kill-batch.ts';
import registry from '../src/data/hans-card-abilities.json' with {type:'json'};
const card=(catalogId,level=1,slotId='s-'+catalogId)=>({catalogId,level,slotId});
const start={id:'start',kind:'start',time:0,evidence:'scenario'};
const ev=(id,time,kind,fields={})=>({id,time,kind,evidence:'scenario',...fields});
const target=(id,distance,alive=true,kind='normal')=>({id,distance,kind,alive});
const kill=(id,time,fields={})=>ev(id,time,'kill',{targetId:id,targetKind:'normal',cause:'ordinary',...fields});
const spawn=(id,time,source,parentKillId,entityId=id,observed=false)=>({...ev(id,time,'spawn',{source,parentKillId,entityId}),evidence:observed?'observed':'scenario'});
const run=(cards,events=[],mode='ordinary',pairPolicy='external')=>simulateEffectV3KillBatch({schema:EFFECT_V3_KILL_SCHEMA,mode,cards,events:[start,...events],pairPolicy});
const rows=(r,eventId,id,kind)=>r.rows.filter(x=>x.eventId===eventId&&x.canonicalId===id&&(!kind||x.detail.kind===kind));
const one=(r,eventId,id,kind)=>{const list=rows(r,eventId,id,kind);assert.equal(list.length,1,JSON.stringify(list));return list[0].detail;};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('five canonical effects use exact 22-level registry and preserve full raid identity',()=>{
 for(const id of EFFECT_V3_KILL_IMPLEMENTED)for(let level=1;level<=22;level++){
  const c=run([card(id,level)]).cards[0];
  assert.equal(c.support,'implemented');assert.deepEqual(c.params,registry[id].levels[level-1]);
  assert.equal(c.registryId,id);assert.equal(c.provenance.runtimeVerified,false);
 }
 const c=run([card(34004669,17)]).cards[0];
 assert.equal(c.catalogId,34004669);assert.equal(c.registryId,4669);assert.deepEqual(c.params,registry[4669].levels[16]);
});

test('4376 elite/boss only offering eligibility; no pickup without actual spawn, expiration and bounded stack refresh',()=>{
 const pickup=(id,t,entityId,distance=1)=>ev(id,t,'pickup',{entityId,distance});
 const r=run([card(4376)],[
  kill('normal',1),pickup('not-spawned',2,'absent'),kill('elite',3,{targetKind:'elite'}),
  spawn('s1',3,4376,'elite'),pickup('p1',4,'s1'),pickup('duplicate',4.1,'s1'),
  kill('boss',5,{targetKind:'boss'}),spawn('s2',5,4376,'boss'),pickup('p2',6,'s2'),
  kill('elite3',7,{targetKind:'elite'}),spawn('s3',7,4376,'elite3'),pickup('p3',8,'s3'),
  kill('elite4',9,{targetKind:'elite'}),spawn('s4',9,4376,'elite4'),pickup('p4',10,'s4'),
  kill('elite5',11,{targetKind:'elite'}),spawn('s5',11,4376,'elite5'),pickup('uncertain',12,'s5'),
  kill('elite6',21,{targetKind:'elite'}),spawn('s6',21,4376,'elite6'),pickup('expired',31,'s6'),
 ]);
 assert.equal(rows(r,'normal',4376)[0].status,'excluded');assert.equal(rows(r,'not-spawned',4376)[0].status,'excluded');
 assert.equal(rows(r,'elite',4376,'spawn-opportunity')[0].status,'eligible');
 assert.equal(rows(r,'elite',4376,'modifier').length,0);
 assert.equal(one(r,'s1',4376,'entity').until,13);
 near(one(r,'p1',4376,'modifier').factor,1.098);assert.equal(rows(r,'duplicate',4376)[0].status,'excluded');
 near(one(r,'p2',4376,'modifier').factor,1.196);near(one(r,'p3',4376,'modifier').factor,1.294);
 assert.equal(rows(r,'p4',4376,'eligibility')[0].status,'unknown');assert.equal(rows(r,'uncertain',4376,'modifier').length,0);
 assert.equal(rows(r,'expired',4376)[0].status,'excluded');
});

test('4376 pair is externally owned by default; local single exact ordinary 大吉 only; competitive base halved',()=>{
 const cards=[card(4376),card(4997)];
 const events=[kill('elite',1,{targetKind:'elite'}),spawn('s',1,4376,'elite'),ev('pick',2,'pickup',{entityId:'s'})];
 const base=run(cards,events),local=run(cards,events,'ordinary','local-reference'),competitive=run(cards,events,'pvp','local-reference');
 near(one(base,'pick',4376,'modifier').factor,1.098);
 near(one(local,'pick',4376,'modifier').factor,1.196);
 near(one(competitive,'pick',4376,'modifier').factor,1.049);
 assert.equal(rows(base,'start',4376)[0].status,'unknown');
 assert.equal(rows(local,'start',4376)[0].status,'modeled');
 assert.equal(rows(local,'pick',4376,'modifier')[0].relatedSources[0].registryId,4997);
});

test('4399 marks only explicit hits, chain generations via confirmed parent soul hits and kills; cap prevents fourth',()=>{
 const hit=(id,t,targetId,origin='ordinary',parentKillId)=>ev(id,t,'hit',{targetId,origin,parentKillId});
 const r=run([card(4399)],[
  kill('unmarked',.5),hit('mark-a',1,'a'),
  kill('kill-a',2,{targetId:'a',averageHit:100,targets:[target('b',4),target('far',4.1),target('c',1)]}),
  hit('soul-b',2.1,'b','soul4399','kill-a'),
  kill('kill-b',3,{targetId:'b',cause:'soul4399',parentKillId:'kill-a',averageHit:100,targets:[target('c',2)]}),
  hit('soul-c',3.1,'c','soul4399','kill-b'),
  kill('kill-c',4,{targetId:'c',cause:'soul4399',parentKillId:'kill-b',averageHit:100,targets:[target('d',2)]}),
  hit('soul-d',4.1,'d','soul4399','kill-c'),
  kill('kill-d',5,{targetId:'d',cause:'soul4399',parentKillId:'kill-c',averageHit:100,targets:[target('e',1)]}),
  kill('unmarked-e',6,{targetId:'e'}),
 ]);
 assert.equal(rows(r,'unmarked',4399)[0].status,'excluded');
 assert.equal(one(r,'mark-a',4399,'mark').until,4);
 assert.equal(one(r,'kill-a',4399,'generation').generation,1);
 assert.equal(one(r,'kill-a',4399,'damage').targetId,'b');assert.equal(one(r,'kill-a',4399,'damage').amount,150);
 assert.equal(one(r,'kill-b',4399,'generation').generation,2);
 assert.equal(one(r,'kill-c',4399,'generation').generation,3);
 assert.equal(rows(r,'kill-d',4399)[0].status,'excluded');assert.equal(rows(r,'kill-d',4399,'damage').length,0);
 assert.equal(rows(r,'unmarked-e',4399)[0].status,'excluded');
});

test('4399 missing parent, unknown cause, exact expiration boundary and external servant pair do not invent chain',()=>{
 const h=(id,t,targetId,origin='ordinary',parentKillId)=>ev(id,t,'hit',{targetId,origin,parentKillId});
 const events=[
  h('wrong-parent',1,'a','soul4399','absent'),kill('kill-a',2,{targetId:'a',cause:'soul4399'}),
  h('ordinary',3,'b'),kill('kill-b',4,{targetId:'b',cause:'unknown'}),
  h('expire-mark',5,'c'),kill('expire',8,{targetId:'c'}),
  h('servant',9,'d','servant4488'),kill('servant-kill',10,{targetId:'d',cause:'servant4488',averageHit:100,targets:[target('e',2)]}),
 ];
 const base=run([card(4399),card(4488)],events),local=run([card(4399),card(4488)],events,'ordinary','local-reference');
 assert.equal(rows(base,'wrong-parent',4399)[0].status,'unknown');assert.equal(rows(base,'kill-a',4399)[0].status,'excluded');
 assert.equal(rows(base,'kill-b',4399)[0].status,'unknown');assert.equal(rows(base,'expire',4399)[0].status,'unknown');
 assert.equal(rows(base,'servant',4399)[0].status,'unknown');assert.equal(rows(base,'servant-kill',4399)[0].status,'excluded');
 assert.equal(one(local,'servant',4399,'mark').origin,'servant4488');
 assert.equal(one(local,'servant-kill',4399,'spawn-opportunity').cap,5);
 assert.equal(one(local,'servant-kill',4399,'generation').generation,1);
 assert.equal(one(local,'servant-kill',4399,'damage').amount,150);
});

test('4607 unknown damage basis stays unknown while heal is separate, cooldown, radius, recursion',()=>{
 const r=run([card(4607)],[
  kill('no-basis',1,{averageHit:100,maxHp:1000,hpBefore:995,targets:[target('a',1)]}),
  kill('cooldown',1.5,{corpseDamageBasis:100}),
  kill('burst',2,{corpseDamageBasis:100,maxHp:1000,hpBefore:500,targets:[target('burst',0),target('a',2),target('far',2.01),target('dead',1,false)]}),
  kill('recursive',3,{cause:'corpse4607',corpseDamageBasis:100,targets:[target('b',1)]}),
  kill('uncertain',3.5,{corpseDamageBasis:100,targets:[target('b',1)]}),
  kill('ready',4.5,{corpseDamageBasis:100,targets:[target('c',1)]}),
 ]);
 assert.ok(rows(r,'no-basis',4607,'eligibility').some(x=>x.status==='unknown'));
 assert.equal(one(r,'no-basis',4607,'survival').requestedHp,12);assert.equal(one(r,'no-basis',4607,'survival').appliedHp,5);
 assert.equal(rows(r,'cooldown',4607)[0].status,'excluded');
 assert.equal(one(r,'burst',4607,'damage').targetId,'a');assert.equal(one(r,'burst',4607,'damage').amount,180);
 assert.equal(rows(r,'recursive',4607)[0].status,'unknown');assert.equal(rows(r,'uncertain',4607)[0].status,'unknown');
 assert.equal(one(r,'ready',4607,'damage').amount,180);
});

test('4669 explicit proc, spawn, lava targets/interval/lifetime, no automatic tick or recursive spawn',()=>{
 const tick=(id,t,entityId,targets)=>ev(id,t,'tick',{source:4669,entityId,averageHit:100,targets});
 const targets=[target('a',1.5),target('b',1.51),target('dead',1,false)];
 const r=run([card(4669)],[
  kill('unknown',1),spawn('unknown-spawn',1,4669,'unknown'),kill('fail',2,{rolls:{4669:.5}}),
  spawn('failed-spawn',2,4669,'fail'),
  kill('proc',3,{rolls:{4669:.1}}),tick('before',3.1,'zone',targets),spawn('zone-spawn',3.2,4669,'proc','zone'),
  tick('early',3.3,'zone',targets),tick('tick1',3.8,'zone',targets),tick('too-soon',4,'zone',targets),
  kill('recursive',4.5,{cause:'lava4669',rolls:{4669:0}}),
  tick('last-boundary',7.2,'zone',targets),tick('expired',7.3,'zone',targets),
 ]);
 assert.equal(rows(r,'unknown',4669,'spawn-opportunity')[0].status,'unknown');
 assert.equal(rows(r,'unknown-spawn',4669)[0].status,'unknown');
 assert.equal(rows(r,'fail',4669)[0].status,'excluded');assert.equal(rows(r,'failed-spawn',4669)[0].status,'unknown');
 assert.equal(rows(r,'proc',4669,'spawn-opportunity')[0].status,'eligible');
 assert.equal(rows(r,'proc',4669,'damage').length,0);assert.equal(rows(r,'before',4669)[0].status,'excluded');
 near(one(r,'zone-spawn',4669,'entity').until,7.2);
 assert.equal(rows(r,'early',4669)[0].status,'unknown');
 assert.equal(one(r,'tick1',4669,'damage').amount,40);assert.equal(rows(r,'too-soon',4669)[0].status,'excluded');
 assert.equal(rows(r,'recursive',4669)[0].status,'unknown');assert.equal(rows(r,'last-boundary',4669)[0].status,'unknown');
 assert.equal(rows(r,'expired',4669)[0].status,'excluded');
});

test('4681 explicit ant spawn and selected target, registered interval/lifetime with unknown range',()=>{
 const tick=(id,t,entityId,selectedTarget)=>ev(id,t,'tick',{source:4681,entityId,averageHit:100,selectedTarget});
 const r=run([card(4681)],[
  kill('proc',1,{rolls:{4681:.1}}),spawn('ant',1,4681,'proc'),
  tick('early',2,'ant',target('a',1)),tick('bite',3.5,'ant',target('far',100)),
  tick('fast',4,'ant',target('far',100)),tick('no-target',5,'ant'),
  ev('remove',6,'despawn',{source:4681,entityId:'ant'}),tick('after-remove',6.5,'ant',target('a',1)),
  kill('fail',7,{rolls:{4681:.5}}),kill('self',8,{cause:'ant4681',rolls:{4681:0}}),
 ]);
 assert.equal(rows(r,'proc',4681,'spawn-opportunity')[0].status,'eligible');
 assert.equal(rows(r,'early',4681)[0].status,'unknown');
 assert.deepEqual(one(r,'bite',4681,'target-damage'),{kind:'target-damage',targetId:'far',base:100,multiplier:.5,amount:50,range:null,mechanic:'ant bite (caller-selected target)'});
 assert.equal(rows(r,'fast',4681)[0].status,'excluded');assert.equal(rows(r,'no-target',4681)[0].status,'unknown');
 assert.equal(one(r,'remove',4681,'entity').state,'removed');assert.equal(rows(r,'after-remove',4681)[0].status,'excluded');
 assert.equal(rows(r,'fail',4681)[0].status,'excluded');assert.equal(rows(r,'self',4681)[0].status,'unknown');
});

test('capacity and explicit observation may resolve missing RNG without inventing another entity; duplicate kills blocked',()=>{
 const events=[];
 for(let i=1;i<=3;i++){events.push(kill('k'+i,i*.1,{rolls:{4669:0}}));events.push(spawn('z'+i,i*.1,4669,'k'+i));}
 events.push(kill('k4',.4,{rolls:{4669:0}}),spawn('z4',.4,4669,'k4','z4',true));
 events.push(ev('remove',.5,'despawn',{source:4669,entityId:'z1'}),spawn('z4b',.5,4669,'k4','z4',true));
 events.push(kill('dup',.6,{targetId:'k4',rolls:{4669:0}}));
 const r=run([card(4669)],events);
 assert.equal(rows(r,'k4',4669)[0].status,'unknown');assert.equal(rows(r,'z4',4669)[0].status,'unknown');
 assert.equal(one(r,'z4b',4669,'entity').state,'spawned');assert.equal(rows(r,'dup',4669)[0].status,'excluded');
 const observed=run([card(4681)],[kill('unknown',1),spawn('ant',1,4681,'unknown','ant',true),ev('bite',2.5,'tick',{source:4681,entityId:'ant',selectedTarget:target('a',1),averageHit:100})]);
 assert.equal(one(observed,'bite',4681,'target-damage').amount,50);
});

test('unknown duplicate, invalid events and no input mutation',()=>{
 const s={schema:EFFECT_V3_KILL_SCHEMA,mode:'ordinary',cards:[card(4376),card(4376,2,'dup'),card(999999)],events:[start,kill('k',1,{targetKind:'elite'})]};
 const before=structuredClone(s),r=simulateEffectV3KillBatch(s);
 assert.deepEqual(s,before);assert.equal(r.unresolved.length,1);assert.equal(r.rows.length,2);assert.ok(r.rows.every(x=>x.status==='unknown'));
 assert.throws(()=>run([card(4607)],[kill('bad',1,{corpseDamageBasis:Infinity})]),/operand/);
 assert.throws(()=>run([card(4669)],[kill('bad',1,{rolls:{4669:1}})]),/kill/);
 assert.throws(()=>run([card(4607)],[kill('bad',1,{maxHp:10,hpBefore:20})]),/HP/);
});
