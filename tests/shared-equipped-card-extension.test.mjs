import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryCatalogBundle,frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {createLatestRoleCardOptions} from '../src/latest-role-card-options.ts';
import {bindFrozenRoleCardSources,sharedEquippedCardDTO} from '../src/shared-current-card-source-binding.ts';
import {sharedEquippedCardLedger,sharedEquippedCardLedgerFromBound} from '../src/shared-equipped-card-extension.ts';
const snapshot=frozenJerryReference(index),job='guillotine_cross';
const read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),snapshot.packs[k].sha256);return JSON.parse(raw)};
const bundle=frozenJerryCatalogBundle(snapshot,read('catalog'),read('mechanics')),table=createLatestRoleCardOptions(snapshot,bundle,job);
const slotTypes=['headgear','weapon','shield','armor','garment','shoes','accessory'];
function equipped(ids){
 return ids.map((id,i)=>{const option=table.options.find(c=>c.card.id%1000000===id&&(id===4145?c.card.raidVariant&&!(c.card.raidDifficulty??0):!c.card.raidVariant&&c.lap===6)&&c.plus===0&&slotTypes.some(t=>table.resolveSaved(c.key,t).status==='matched'));
 assert.ok(option,'legal card '+id);return {slotId:'slot:'+i,slotType:slotTypes.find(t=>table.resolveSaved(option.key,t).status==='matched'),cardKey:option.key}});
}
const native=[{kind:'cast',id:'c1',skillId:'rolling_cutter',time:0},{kind:'contact',id:'h1',castId:'c1',skillId:'rolling_cutter',time:0,target:0,preCardDamage:100,critical:false},{kind:'cast',id:'c2',skillId:'fan_of_knives',time:2},{kind:'contact',id:'h2',castId:'c2',skillId:'fan_of_knives',time:2,target:0,preCardDamage:100,critical:false}];
const scene=(cards,source=bundle)=>{const b=bindFrozenRoleCardSources(snapshot,source,job,cards);return {basis:'pre-card-model',modelVersion:'RC41-V2',duration:8,targetCount:2,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:100,catalogIds:b.catalogIds,abilities:b.abilities,events:native}};
const targets=[{id:'target:1',distance:1,kind:'normal',alive:true}];
const receipt=(id,time,parent,kind='elite',extra={})=>({confirmedEvent:true,confirmedOperands:true,reference:'synthetic independently supplied event basis',parentNativeId:parent,event:{id,time,kind:'kill',targetId:'target:0',targetKind:kind,cause:'ordinary',averageHit:100,targets,evidence:'scenario',...extra}});
test('shared kill opportunity only executes equipped exact firecracker; native parent and formula preserved; no fake complete DPS',()=>{
 const cards=equipped([4994,4407]);const r=sharedEquippedCardLedger(snapshot,bundle,job,cards,scene(cards),[],[
 {...receipt('k1',0,'h1'),judgmentKillCountBefore:24},
 {...receipt('k2',2,'h2','normal',{roll:.9}),judgmentKillCountBefore:0}
 ]);
 const fire=r.ledger.events.filter(e=>e.effectId==='card:4994'),judgment=r.ledger.events.filter(e=>e.effectId==='card:4407');
 assert.equal(fire.length,1);assert.equal(fire[0].amount,692);assert.equal(fire[0].skillId,'rolling_cutter');assert.equal(fire[0].parentId,'v2:0');assert.equal(fire[0].formula.trace.inputs.rank,6);
 assert.equal(judgment.length,1);assert.equal(judgment[0].amount,750);assert.equal(r.main.knownDamage,200);assert.equal(r.all.knownDamage,1642);assert.equal(r.all.dps,null);
 assert.ok(r.extension.traces.some(t=>t.canonicalId===4994&&t.detail.kind==='modifier'));
});
test('no receipt is not zero; only equipped cards and no partner/set duplicate',()=>{
 const cards=equipped([4994,4995]);
 const r=sharedEquippedCardLedger(snapshot,bundle,job,cards,scene(cards),[],[receipt('k1',0,'h1')]);
 assert.equal(r.extension.accepted.length,0);assert.equal(r.extension.blocked.length,2);assert.equal(r.ledger.events.length,2);assert.equal(r.all.dps,null);
 const none=sharedEquippedCardLedger(snapshot,bundle,job,[],scene([]),[],[receipt('k1',0,'h1')]);assert.equal(none.extension.traces.length,0);
});
test('revive once across shared timeline, actor event never credited to unrelated skill',()=>{
 const cards=equipped([4144]),r=sharedEquippedCardLedger(snapshot,bundle,job,cards,scene(cards),[],[1,3].map(time=>({confirmedEvent:true,confirmedOperands:true,reference:'explicit revive scenario',event:{id:'rev'+time,kind:'revive',time,evidence:'scenario',averageHit:100,targets}})));
 const leaves=r.ledger.events.filter(e=>e.effectId==='card:4144');assert.equal(leaves.length,1);assert.equal(leaves[0].amount,800);assert.equal(leaves[0].skillId,'actor:revive');assert.equal(leaves[0].parentId,undefined);
});
test('reject duplicate native opportunity / wrong native parent and out-of-scene target, changed frozen params do not fall back',()=>{
 const cards=equipped([4994]);const run=(receipts,src=bundle)=>sharedEquippedCardLedger(snapshot,src,job,cards,scene(cards,src),[],receipts);
 assert.throws(()=>run([receipt('a',0,'h1'),receipt('b',0,'h1')]),/Duplicate native/);
 assert.throws(()=>run([receipt('a',0,'h2')]),/exact native/);
 assert.throws(()=>run([receipt('a',0,'h1','elite',{targets:[{...targets[0],id:'target:2'}]})]),/outside shared/);
 const changed=structuredClone(bundle);changed['src/data/hans-card-abilities.json'][4994].levels[5].big+=1;
 const r=run([receipt('a',0,'h1')],changed);assert.equal(r.ledger.events.length,2);assert.ok(r.extension.blocked[0][1].includes('differ'));
});
test('timer-ready next cast is consumed by actual earliest native cast even with no explicit cast receipt',()=>{
 const cards=equipped([4145]),input=scene(cards),every=bindFrozenRoleCardSources(snapshot,bundle,job,cards).rows[0].params.every;input.duration=30;input.events=[
 {kind:'cast',id:'first',skillId:'rolling_cutter',time:0},
 {kind:'cast',id:'earlier',skillId:'rolling_cutter',time:every+1},
 {kind:'cast',id:'later',skillId:'fan_of_knives',time:every+3}
 ];
 const r=sharedEquippedCardLedger(snapshot,bundle,job,cards,input,[],[
 {confirmedEvent:true,confirmedOperands:true,reference:'explicit timer opportunity',event:{kind:'interval',id:'ready',time:every,canonicalId:4145,evidence:'scenario'}},
 {confirmedEvent:true,confirmedOperands:true,reference:'explicit cast remaining basis',parentNativeId:'later',event:{kind:'cast',id:'castreceipt',skillId:'fan_of_knives',time:every+3,cooldownBeforeEffect:4,evidence:'scenario'}}
 ]);
 const cd=r.extension.traces.filter(t=>t.canonicalId===4145&&t.detail.kind==='cooldown');assert.equal(cd.length,1);assert.equal(cd[0].detail.skillId,'rolling_cutter');assert.equal(cd[0].detail.appliedSeconds,null);
 assert.equal(r.all.dps,null);
});
test('0.38 changed raid 4145 rank uses exact current cooldown fraction, not legacy fallback or fake extra casts',()=>{
 const option=table.options.find(c=>c.card.id%1000000===4145&&c.card.raidVariant&&c.card.raidDifficulty===5&&c.plus===0&&slotTypes.some(t=>table.resolveSaved(c.key,t).status==='matched'));assert.ok(option);
 const cards=[{slotId:'hell',slotType:slotTypes.find(t=>table.resolveSaved(option.key,t).status==='matched'),cardKey:option.key}];
 const input=scene(cards),source=bindFrozenRoleCardSources(snapshot,bundle,job,cards).rows[0];assert.equal(source.rank,17);assert.equal(source.params.cut,.5838);
 input.duration=20;input.events=[{kind:'cast',id:'first',skillId:'rolling_cutter',time:0},{kind:'cast',id:'next',skillId:'fan_of_knives',time:9}];
 const r=sharedEquippedCardLedger(snapshot,bundle,job,cards,input,[],[
 {confirmedEvent:true,confirmedOperands:true,reference:'explicit timer opportunity',event:{kind:'interval',id:'ready',time:8,canonicalId:4145,evidence:'scenario'}},
 {confirmedEvent:true,confirmedOperands:true,reference:'explicit cooldown basis',parentNativeId:'next',event:{kind:'cast',id:'nextcd',skillId:'fan_of_knives',time:9,cooldownBeforeEffect:10,evidence:'scenario'}}
 ]);
 assert.equal(r.extension.latestCooldownTraces.length,1);const trace=r.extension.latestCooldownTraces[0];assert.equal(trace.skillId,'fan_of_knives');assert.equal(trace.cooldownAfter,4.162);assert.equal(trace.rank,17);assert.equal(r.ledger.events.length,0);assert.equal(r.all.dps,null);
});

test('already-bound DTO survives JSON worker roundtrip and produces identical ledger without entire role table/bundle',()=>{
 const cards=equipped([4994,4407]),binding=bindFrozenRoleCardSources(snapshot,bundle,job,cards),input=scene(cards);
 const dto=JSON.parse(JSON.stringify(sharedEquippedCardDTO(binding)));
 assert.deepEqual(Object.keys(dto).sort(),['abilities','catalogIds','completeConfiguration','current4134','current4145','current4490','current4985','rows','sourceVersion']);
 assert.ok(!JSON.stringify(dto).includes('public/data/catalog.json'));assert.ok(JSON.stringify(dto).length<10_000);
 const receipts=[{...receipt('k1',0,'h1'),judgmentKillCountBefore:24}];
 const legacy=sharedEquippedCardLedger(snapshot,bundle,job,cards,input,[],receipts),worker=sharedEquippedCardLedgerFromBound(dto,input,[],receipts);
 assert.deepEqual(worker.ledger,legacy.ledger);assert.deepEqual(worker.extension,legacy.extension);
 const without=sharedEquippedCardLedgerFromBound(dto,input,[]);
 assert.equal(without.ledger.events.filter(e=>e.effectId==='card:4994').length,0);assert.equal(without.all.dps,null);
 const wrongSource=structuredClone(dto);wrongSource.rows[0].source.mechanicsSha='wrong';
 assert.throws(()=>sharedEquippedCardLedgerFromBound(wrongSource,input,[]),/non-frozen/);
 const wrongSlot=structuredClone(dto);wrongSlot.rows[1].slotId=wrongSlot.rows[0].slotId;
 assert.throws(()=>sharedEquippedCardLedgerFromBound(wrongSlot,input,[]),/non-frozen/);
 assert.throws(()=>sharedEquippedCardLedgerFromBound(dto,{...input,catalogIds:[]},[]),/differ/);
});
test('current 4145 staged rank operands require same frozen card row after worker serialization; no whole bundle or fake readiness',()=>{
 const option=table.options.find(c=>c.card.id%1000000===4145&&c.card.raidVariant&&c.card.raidDifficulty===5&&c.plus===0&&slotTypes.some(t=>table.resolveSaved(c.key,t).status==='matched'));
 const cards=[{slotId:'hell',slotType:slotTypes.find(t=>table.resolveSaved(option.key,t).status==='matched'),cardKey:option.key}];
 const input=scene(cards),binding=bindFrozenRoleCardSources(snapshot,bundle,job,cards);
 input.duration=20;input.events=[{kind:'cast',id:'first',skillId:'rolling_cutter',time:0},{kind:'cast',id:'next',skillId:'fan_of_knives',time:9}];
 const dto=JSON.parse(JSON.stringify(sharedEquippedCardDTO(binding)));assert.equal(dto.current4145.length,1);
 assert.deepEqual(dto.current4145[0].params,{cut:.5838,every:8});
 const rs=[{confirmedEvent:true,confirmedOperands:true,reference:'explicit timer opportunity',event:{kind:'interval',id:'ready',time:8,canonicalId:4145,evidence:'scenario'}},
 {confirmedEvent:true,confirmedOperands:true,reference:'explicit cooldown basis',parentNativeId:'next',event:{kind:'cast',id:'nextcd',skillId:'fan_of_knives',time:9,cooldownBeforeEffect:10,evidence:'scenario'}}];
 const out=sharedEquippedCardLedgerFromBound(dto,input,[],rs);assert.equal(out.extension.latestCooldownTraces[0].cooldownAfter,4.162);
 assert.equal(sharedEquippedCardLedgerFromBound(dto,input,[]).extension.latestCooldownTraces.length,0);
 const altered=structuredClone(dto);altered.current4145[0].params.cut=.75;
 const blocked=sharedEquippedCardLedgerFromBound(altered,input,[],rs);assert.equal(blocked.extension.latestCooldownTraces.length,0);assert.ok(blocked.extension.blocked.some(([id])=>id===4145));
});
function changed4985Card(slotId='changed'){
 const option=table.options.find(c=>c.card.id%1000000===4985&&c.card.raidVariant&&c.card.raidDifficulty===5&&c.plus===0&&slotTypes.some(t=>table.resolveSaved(c.key,t).status==='matched'));
 assert.ok(option);return {slotId,slotType:slotTypes.find(t=>table.resolveSaved(option.key,t).status==='matched'),cardKey:option.key};
}
function hpReceipt(id,time,parent,targetKind,hp,maximum=100){
 return {confirmedEvent:true,confirmedOperands:true,reference:'explicit native target HP check scenario',parentNativeId:parent,current4985TargetState:{confirmedAt4985Check:true,hpAtCheck:hp,maxTargetHp:maximum},event:{id,time,kind:'hit',targetId:'target:0',targetKind,evidence:'scenario'}};
}
test('changed current 4985 uses exact rank at confirmed native HP check, updates shared downstream timer average; equality/no receipt not triggered',()=>{
 const cards=[changed4985Card(),...equipped([4236])],binding=bindFrozenRoleCardSources(snapshot,bundle,job,cards);
 const dto=JSON.parse(JSON.stringify(sharedEquippedCardDTO(binding)));
 assert.deepEqual(dto.current4985[0].params,{boss:2.6,hp:.15,mult:6.3333});assert.equal(dto.current4985[0].rank,17);
 const input=scene(cards);input.duration=30;input.primaryHp=0;
 const result=sharedEquippedCardLedgerFromBound(dto,input,[],[hpReceipt('low',0,'h1','normal',14),hpReceipt('edge',2,'h2','normal',15)]);
 const out=result.ledger.events.filter(e=>e.effectId==='card:4985');assert.equal(out.length,1);
 const leaf=out[0];assert.equal(leaf.amount,100*(6.3333-1));assert.equal(leaf.skillId,'rolling_cutter');assert.equal(leaf.parentId,'v2:0');assert.equal(leaf.formula.trace.inputs.threshold,.15);assert.equal(leaf.formula.trace.inputs.rank,17);assert.equal(leaf.formula.trace.inputs.hpRatio,.14);
 const sun=result.ledger.events.filter(e=>e.effectId==='card:4236');assert.ok(sun.length>0);
 const expected=(100+leaf.amount)*.97+100*.03;
 assert.equal(sun[0].formula.trace.inputs.averageHit,expected);
 const missing=sharedEquippedCardLedgerFromBound(dto,input,[]);
 assert.equal(missing.ledger.events.filter(e=>e.effectId==='card:4985').length,0);assert.ok(missing.extension.blocked.some(([id])=>id===4985));assert.equal(result.all.dps,null);
 assert.ok(result.ledger.effects.some(e=>e.effectId==='card-feedback:4985'&&e.status==='unknown'));
});
test('current 4985 boss coefficient distinct; unresolved native hook and mixed copies do not create duplicate damage',()=>{
 const cards=[changed4985Card()],dto=sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,cards)),input=scene(cards);
 input.primaryBoss=true;
 const r=sharedEquippedCardLedgerFromBound(dto,input,[],[hpReceipt('boss',0,'h1','boss',5)]);
 assert.equal(r.ledger.events.find(e=>e.effectId==='card:4985').amount,100*(2.6-1));
 assert.throws(()=>sharedEquippedCardLedgerFromBound(dto,input,[],[hpReceipt('contradiction',0,'h1','normal',5)]),/Invalid explicit current/);
 const unknown={...input,events:input.events.map(n=>n.id==='h1'?{...n,cardHitHookEligibility:'unknown'}:n)};
 assert.equal(sharedEquippedCardLedgerFromBound(dto,unknown,[],[hpReceipt('unresolved',0,'h1','boss',5)]).ledger.events.filter(e=>e.effectId==='card:4985').length,0);
 const mixed=[...cards,changed4985Card('duplicate')],mixedInput=scene(mixed);
 assert.equal(sharedEquippedCardLedgerFromBound(sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,mixed)),mixedInput,[],[hpReceipt('dup',0,'h1','normal',5)]).ledger.events.filter(e=>e.effectId==='card:4985').length,0);
});
test('exact current 4134 bat bounce uses its own confirmed basic-hit/RNG/ready/target/basis receipt and no fabricated feedback',()=>{
 const cards=equipped([4134]),binding=bindFrozenRoleCardSources(snapshot,bundle,job,cards),dto=JSON.parse(JSON.stringify(sharedEquippedCardDTO(binding))),input=scene(cards);
 assert.equal(dto.current4134.length,1);const p=dto.current4134[0].params;assert.equal(dto.current4134[0].rank,6);assert.equal(p.pct,.9);assert.equal(p.chance,.08);
 input.events=[{kind:'cast',id:'c1',skillId:'basic_attack',time:0},{kind:'contact',id:'h1',castId:'c1',skillId:'basic_attack',time:0,target:0,preCardDamage:100,critical:false},
 {kind:'cast',id:'c2',skillId:'basic_attack',time:.1},{kind:'contact',id:'h2',castId:'c2',skillId:'basic_attack',time:.1,target:0,preCardDamage:100,critical:false},
 {kind:'cast',id:'c3',skillId:'basic_attack',time:2},{kind:'contact',id:'h3',castId:'c3',skillId:'basic_attack',time:2,target:0,preCardDamage:100,critical:false}];
 const bats=(id,time,parent,roll,targetIds=['target:0','target:1'])=>({confirmedEvent:true,confirmedOperands:true,reference:'explicit current bat opportunity and basis',parentNativeId:parent,event:{id,time,kind:'basic-hit',evidence:'scenario'},current4134:{cooldownEligibleConfirmed:true,targetsConfirmed:true,basisConfirmed:true,roll,maxHp:100,basis:100,targetIds}});
 const receipts=[bats('one',0,'h1',0),bats('tooSoon',.1,'h2',0),bats('miss',2,'h3',.9)];
 const result=sharedEquippedCardLedgerFromBound(dto,input,[],receipts),leaves=result.ledger.events.filter(e=>e.effectId==='card:4134');
 assert.equal(leaves.length,2);assert.ok(leaves.every(e=>e.amount===90&&e.skillId==='basic_attack'&&e.parentId==='v2:0'&&e.formula.trace.inputs.rank===6));
 assert.equal(result.activationByDamageEvent[leaves[0].id],result.activationByDamageEvent[leaves[1].id]);
 assert.equal(result.extension.latest4134Traces[1].status,'unknown');assert.equal(result.extension.latest4134Traces[2].status,'excluded');assert.equal(result.all.dps,null);
 assert.equal(sharedEquippedCardLedgerFromBound(dto,input,[]).ledger.events.filter(e=>e.effectId==='card:4134').length,0);
 assert.throws(()=>sharedEquippedCardLedgerFromBound(dto,input,[],[bats('bad',0,'h1',0,['target:9'])]),/4134/);
 const duplicates=[...cards,{...cards[0],slotId:'second'}],other=scene(duplicates);other.events=input.events;
 const blocked=sharedEquippedCardLedgerFromBound(sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,duplicates)),other,[],receipts);
 assert.equal(blocked.ledger.events.filter(e=>e.effectId==='card:4134').length,0);assert.ok(blocked.extension.blocked.some(([id])=>id===4134));
});
test('exact current 4490 foxfire consumes actual shared hit ordinals across native skills, blocks repeated ordinal and set partner',()=>{
 const cards=equipped([4490]),dto=sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,cards)),input=scene(cards),c=dto.current4490[0];
 assert.equal(c.rank,6);assert.equal(c.params.pct,.75);assert.equal(c.params.shots,3);
 input.events=[{kind:'cast',id:'c1',skillId:'rolling_cutter',time:1},{kind:'contact',id:'h1',castId:'c1',skillId:'rolling_cutter',time:1,target:0,preCardDamage:100,critical:false},
 {kind:'cast',id:'c2',skillId:'fan_of_knives',time:2},{kind:'contact',id:'h2',castId:'c2',skillId:'fan_of_knives',time:2,target:0,preCardDamage:100,critical:false},
 {kind:'cast',id:'c3',skillId:'rolling_cutter',time:3},{kind:'contact',id:'h3',castId:'c3',skillId:'rolling_cutter',time:3,target:0,preCardDamage:100,critical:false},
 {kind:'cast',id:'c4',skillId:'rolling_cutter',time:4},{kind:'contact',id:'h4',castId:'c4',skillId:'rolling_cutter',time:4,target:0,preCardDamage:100,critical:false}];
 const fire=(id,time,parent,hitOrdinal)=>({confirmedEvent:true,confirmedOperands:true,reference:'explicit dodge activation, hit ordinal, actual foxfire bounces',parentNativeId:parent,event:{id,time,kind:'hit',targetId:'target:0',targetKind:'normal',evidence:'scenario'},current4490:{dodgeWindowConfirmed:true,setInactiveConfirmed:true,basisConfirmed:true,targetsConfirmed:true,dodgeActivationId:'dodge1',dodgeTime:0,hitOrdinal,basis:100,targetIds:['target:1']}});
 const rs=[fire('one',1,'h1',1),fire('two',2,'h2',2),fire('repeat',3,'h3',2),fire('expired',4,'h4',3)];
 const r=sharedEquippedCardLedgerFromBound(JSON.parse(JSON.stringify(dto)),input,[],rs),leaves=r.ledger.events.filter(e=>e.effectId==='card:4490');
 assert.equal(leaves.length,2);assert.deepEqual(leaves.map(e=>e.skillId),['rolling_cutter','fan_of_knives']);assert.ok(leaves.every(e=>e.amount===75));assert.deepEqual(leaves.map(e=>e.formula.trace.inputs.hitOrdinal),[1,2]);
 assert.deepEqual(r.extension.latest4490Traces.map(t=>t.status),['reference','reference','unknown','unknown']);assert.equal(r.all.dps,null);
 const setCards=equipped([4490,4263]),setScene=scene(setCards);setScene.events=input.events;
 const set=sharedEquippedCardLedgerFromBound(sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,setCards)),setScene,[],rs);
 assert.equal(set.ledger.events.filter(e=>e.effectId==='card:4490').length,0);assert.ok(set.extension.blocked.some(([id])=>id===4490));
});
test('one V3 hit-extra batch reuses exact frozen 4526/4529/4582 damage, explicit counters/readiness and shared causal parent',()=>{
 const cards=equipped([4526,4529,4582]),dto=JSON.parse(JSON.stringify(sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,cards)))),input=scene(cards);
 const area={centerId:'target:0',targets:[{id:'target:1',kind:'normal',alive:true,distance:1}],basis:{amount:100,kind:'triggering-hit'}};
 const hit=(id,time,parent,hitExtra)=>({confirmedEvent:true,confirmedOperands:true,reference:'explicit shared V3 hit-extra opportunity',parentNativeId:parent,event:{id,time,kind:'hit',targetId:'target:0',targetKind:'normal',evidence:'scenario'},hitExtra});
 const rs=[hit('extra1',0,'h1',{eligible:true,countsBefore:{4526:9,4582:7},readyBefore:{4529:true},rolls:{4529:0},areas:{4526:area,4529:area,4582:area}}),
 hit('extra2',2,'h2',{eligible:true,countsBefore:{4526:0,4582:0},rolls:{4529:0},areas:{4529:area}})];
 const r=sharedEquippedCardLedgerFromBound(dto,input,[],rs),rows=r.ledger.events.filter(e=>['card:4526','card:4529','card:4582'].includes(e.effectId));
 assert.equal(rows.length,3);
 for(const [id,mult] of [[4526,7.245],[4529,4.386],[4582,4.7748]]){
  const row=rows.find(e=>e.effectId==='card:'+id);assert.equal(row.amount,100*mult);assert.equal(row.skillId,'rolling_cutter');assert.equal(row.parentId,'v2:0');assert.equal(row.formula.trace.inputs.cardRank,6);
 }
 assert.ok(r.extension.batchTraces.hitExtra.some(t=>t.canonicalId===4582&&t.detail.kind==='modifier'));assert.equal(r.all.dps,null);
 const noReceipt=sharedEquippedCardLedgerFromBound(dto,input,[]);assert.equal(noReceipt.ledger.events.length,2);
 const invalid=structuredClone(dto);invalid.rows.find(row=>row.catalogId===4526).params.mult+=1;
 assert.ok(sharedEquippedCardLedgerFromBound(invalid,input,[],rs).extension.blocked.some(([id])=>id===4526));
});
test('4592 explicit four ordered bites retain trigger and native parent; no generated or repeated damage, set partner refused',()=>{
 const cards=equipped([4592]),dto=sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,cards)),input=scene(cards);
 const hit={confirmedEvent:true,confirmedOperands:true,reference:'explicit death-roll trigger',parentNativeId:'h1',event:{id:'roll',time:0,kind:'hit',targetId:'target:0',targetKind:'normal',evidence:'scenario'},hitExtra:{eligible:true,countsBefore:{4592:5},readyBefore:{4592:true}}};
 const bite=(ordinal,time,id='bite'+ordinal)=>({confirmedEvent:true,confirmedOperands:true,reference:'explicit individual live-target death-roll bite',event:{id,time,kind:'v3-batch',batch:'hit-extra',evidence:'scenario',payload:{kind:'bite',triggerEventId:'roll',ordinal,targetId:'target:0',targetAlive:true,basis:{amount:100,kind:'independent-observed-base'}}}});
 const rs=[hit,bite(1,.1),bite(2,.3),bite(3,.5),bite(4,.7),bite(4,.9,'duplicate')];
 const r=sharedEquippedCardLedgerFromBound(dto,input,[],rs),rows=r.ledger.events.filter(e=>e.effectId==='card:4592');
 assert.equal(rows.length,4);assert.ok(rows.every(e=>e.amount===100*2.1487&&e.parentId==='v2:0'&&e.skillId==='rolling_cutter'));
 assert.deepEqual(rows.map(e=>e.formula.trace.inputs.detail.biteOrdinal),[1,2,3,4]);assert.equal(new Set(rows.map(e=>r.activationByDamageEvent[e.id])).size,1);
 assert.equal(sharedEquippedCardLedgerFromBound(dto,input,[],[hit]).ledger.events.filter(e=>e.effectId==='card:4592').length,0);
 assert.equal(sharedEquippedCardLedgerFromBound(dto,input,[],[bite(1,.1)]).ledger.events.filter(e=>e.effectId==='card:4592').length,0);
 const withSet=equipped([4592,4591]),setScene=scene(withSet);
 const blocked=sharedEquippedCardLedgerFromBound(sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,withSet)),setScene,[],rs);
 assert.equal(blocked.ledger.events.filter(e=>e.effectId==='card:4592').length,0);assert.ok(blocked.extension.blocked.some(([id])=>id===4592));
});
const actorBatch=(id,time,batch,payload)=>({confirmedEvent:true,confirmedOperands:true,reference:'explicit timed actor opportunity, damage basis and target geometry',event:{id,time,kind:'v3-batch',batch,payload,evidence:'scenario'}});
test('timed V3 4392 duplicate same-rank turret copies, 4419 shield break, 4508 bee sting and 4591 cone share actor ledger without invented shots',()=>{
 const cards=equipped([4392,4392,4419,4508,4591]),dto=sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,cards)),input=scene(cards);input.duration=18;
 const t0={id:'target:0',kind:'normal',alive:true,distance:0},t1={id:'target:1',kind:'normal',alive:true,distance:1};
 const rs=[actorBatch('turret',1,'timed',{kind:'turret-shot',turretIndex:5,basicHit:100,haste:0,primaryTargetId:'target:0',playerTargets:[t0,t1],blastTargets:[t0,t1]}),
 actorBatch('bee',8,'timed',{kind:'bee-spawn'}),actorBatch('sting',9,'timed',{kind:'bee-sting',spawnEventId:'bee',damageBase:100,target:t1}),
 actorBatch('cone',10,'timed',{kind:'cone-cast',canonicalId:4591,damageBase:100,targets:[{...t1,angleFromFacing:0}]}),
 actorBatch('shield',12,'timed',{kind:'shield-grant',maxHp:100}),actorBatch('break',13,'timed',{kind:'shield-break',grantEventId:'shield',averageHit:100,targets:[t1]})];
 const r=sharedEquippedCardLedgerFromBound(JSON.parse(JSON.stringify(dto)),input,[],rs),rows=r.ledger.events.filter(e=>e.effectId);
 assert.equal(rows.length,5);assert.ok(rows.every(e=>e.skillId==='role:timed-card'&&e.parentId===undefined));
 const turret=rows.filter(e=>e.effectId==='card:4392');assert.equal(turret.length,2);assert.ok(turret.every(e=>e.amount===100*(.4873*1.5)&&e.formula.trace.inputs.equippedCopies.length===2));assert.equal(new Set(turret.map(e=>r.activationByDamageEvent[e.id])).size,1);
 for(const [id,mult] of [[4419,3],[4508,.731],[4591,11.937]])assert.equal(rows.find(e=>e.effectId==='card:'+id).amount,100*mult);
 assert.equal(r.all.dps,null);assert.equal(sharedEquippedCardLedgerFromBound(dto,input,[]).ledger.events.filter(e=>e.effectId).length,0);
 assert.throws(()=>sharedEquippedCardLedgerFromBound(dto,input,[],[rs[0],actorBatch('turret-repeat',1,'timed',rs[0].event.payload)]),/Duplicate turret/);
 const invalid=structuredClone(rs[0]);invalid.event.payload.blastTargets[0].id='target:9';assert.throws(()=>sharedEquippedCardLedgerFromBound(dto,input,[],[invalid]),/outside shared scene/);
});
test('timed-extra 27225 cone, 27306 holy ray and 300145 explicitly paid hex budget do not count predicted damage or fabricate ticks',()=>{
 const cards=equipped([27225,27306,300145]),dto=sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,cards)),input=scene(cards);input.duration=18;
 const target={id:'target:1',kind:'normal',alive:true,distance:1};
 const rs=[actorBatch('apply',6,'timed-extra',{kind:'hex-apply',recent3SecDamage:1000,target}),
 actorBatch('payment1',7,'timed-extra',{kind:'hex-payment',applicationEventId:'apply',target,explicitDamage:200}),
 actorBatch('rift',8,'timed-extra',{kind:'time-rift-cast',damageBase:100,targets:[{...target,angleFromFacing:0}]}),
 actorBatch('payment2',9,'timed-extra',{kind:'hex-payment',applicationEventId:'apply',target,explicitDamage:200}),
 actorBatch('ray',10,'timed-extra',{kind:'holy-ray',recent3SecDamage:1000,target,strongestConfirmed:true}),
 actorBatch('late',11,'timed-extra',{kind:'hex-payment',applicationEventId:'apply',target,explicitDamage:100})];
 const r=sharedEquippedCardLedgerFromBound(dto,input,[],rs),rows=r.ledger.events.filter(e=>e.effectId);
 const hex=rows.filter(e=>e.effectId==='card:300145');assert.equal(hex.length,2);assert.equal(hex.reduce((n,e)=>n+e.amount,0),400);assert.equal(new Set(hex.map(e=>r.activationByDamageEvent[e.id])).size,1);
 assert.equal(rows.find(e=>e.effectId==='card:27225').amount,100*7.1622);
 assert.equal(rows.find(e=>e.effectId==='card:27306').amount,1000*.5848);
 assert.ok(r.extension.batchTraces.timedExtra.some(t=>t.detail.kind==='periodic-budget'&&t.detail.amount===731));
 assert.equal(sharedEquippedCardLedgerFromBound(dto,input,[],[rs[0]]).ledger.events.filter(e=>e.effectId==='card:300145').length,0);
 assert.equal(r.all.dps,null);
});
test('strict native hit batch 4305/4318/4367/4458/4472 sums only actual confirmed additive leaves across skills, not modifiers',()=>{
 const cards=equipped([4305,4318,4367,4458,4472]),dto=sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,cards)),input=scene(cards);
 const target={id:'target:1',kind:'normal',alive:true,distance:1,hp:90};
 const hit={confirmedEvent:true,confirmedOperands:true,reference:'explicit native hit, separate counts and target state',parentNativeId:'h1',event:{id:'hitbatch',time:0,kind:'hit',targetId:'target:0',targetKind:'normal',evidence:'scenario'},
 hitBatch:{kind:'hit',eligible:true,readyBefore:{4305:true,4367:true},rolls:{4305:0,4318:0},damageBeforeEffect:100,averageHit:100,distance:2,frozenBefore:true,armor:0,
 explosionTargets:[target],falconTargets:[target],shockTargets:[target],shockBase:{amount:100,basis:'triggering-hit'},countersBefore:{4367:{count:7},4458:{count:10,armed:true},4472:{count:9}}}};
 const kill={confirmedEvent:true,confirmedOperands:true,reference:'explicit frozen enemy defeated by latest native contact',parentNativeId:'h2',event:{id:'shatter',time:2,kind:'kill',targetId:'target:0',targetKind:'normal',cause:'ordinary',evidence:'scenario'},hitBatch:{kind:'kill',frozenAtDeath:true,averageHit:100,shatterTargets:[target]}};
 const r=sharedEquippedCardLedgerFromBound(JSON.parse(JSON.stringify(dto)),input,[],[hit,kill]),rows=r.ledger.events.filter(e=>e.effectId);
 assert.equal(rows.length,4);
 for(const [id,mult] of [[4305,4.7748],[4367,5.25],[4472,7.1622],[4318,4.5]])assert.equal(rows.find(e=>e.effectId==='card:'+id).amount,100*mult);
 assert.equal(rows.find(e=>e.effectId==='card:4318').skillId,'fan_of_knives');assert.equal(rows.find(e=>e.effectId==='card:4305').parentId,'v2:0');
 assert.ok(r.extension.batchTraces.hit.some(t=>t.canonicalId===4458&&t.detail.kind==='modifier'));assert.equal(rows.filter(e=>e.effectId==='card:4458').length,0);
 assert.equal(r.all.dps,null);
 const missing=structuredClone(hit);delete missing.hitBatch.readyBefore;delete missing.hitBatch.countersBefore;
 const incomplete=sharedEquippedCardLedgerFromBound(dto,input,[],[missing]);assert.equal(incomplete.ledger.events.filter(e=>e.effectId).length,0);
 assert.ok(incomplete.extension.batchTraces.hit.some(t=>t.canonicalId===4472&&t.status==='unknown'));
 const setCards=equipped([4367,4365]),withSet=sharedEquippedCardLedgerFromBound(sharedEquippedCardDTO(bindFrozenRoleCardSources(snapshot,bundle,job,setCards)),scene(setCards),[],[hit]);
 assert.equal(withSet.ledger.events.filter(e=>e.effectId==='card:4367').length,0);assert.ok(withSet.extension.blocked.some(([id])=>id===4367));
});
