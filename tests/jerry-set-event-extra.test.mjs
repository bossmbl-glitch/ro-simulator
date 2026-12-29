import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterSets} from '../src/card-abilities.ts';
import {resolveJerrySets} from '../src/jerry-set-model.ts';
import {evaluateJerrySetExtra,JERRY_SET_EXTRA_REFERENCE} from '../src/jerry-set-event-extra.ts';
const c=id=>({key:id+':0:6',card:{id},lap:6,plus:0});
const group=id=>chapterSets.find(s=>s.id===id);
const cards=id=>group(id).members.map(c);
const run=(setId,input,mode='expedition',equip=cards(setId))=>evaluateJerrySetExtra(resolveJerrySets(equip,1000000),mode,{setId,...input});
const op=(rs,kind)=>rs.find(r=>r.status==='active'&&r.operation?.kind===kind)?.operation;
const status=rs=>rs[0].status;
const base={amount:100,targetIds:['synthetic-target']};

test('S1 eligibility only, exact alias and 20s opportunity, six skills observed finish buff',()=>{
 const opportunity={kind:'experiment-opportunity',time:20,lastOpportunityAt:0,observedOpportunity:true,selectedSkill:'劍士斬擊波'};
 const members=[c(4352),c(4347),c(4348)];
 assert.equal(op(run('S1',opportunity,'raid',members),'experiment-eligibility').selection,'one');
 assert.equal(op(run('S1',opportunity),'experiment-eligibility').selection,'sequence');
 assert.equal(status(run('S1',{...opportunity,time:19.9})),'inactive');
 assert.equal(status(run('S1',{...opportunity,lastOpportunityAt:undefined})),'unknown');
 const buff={kind:'experiment-buff',time:29.9,completedAt:20,allSixConfirmed:true};
 assert.equal(op(run('S1',buff),'damage-modifier').fraction,.2);
 assert.equal(op(run('S1',buff),'incoming-reduction').fraction,.15);
 assert.equal(op(run('S1',buff,'world-boss'),'damage-modifier').fraction,.1);
 assert.equal(status(run('S1',{...buff,time:30})),'inactive');
 assert.equal(status(run('S1',{...buff,allSixConfirmed:false})),'unknown');
 assert.equal(status(run('S1',buff,'raid',members)),'inactive');
});

test('S2 explicit eligible construct cap, overclock window/cooldown/count with min two and unknown rounding',()=>{
 const cap={kind:'construct-cap',time:0,category:'turret',baseCap:3,eligibleCardMechanism:true};
 assert.equal(op(run('S2',cap),'construct-cap').value,4);
 assert.equal(status(run('S2',{...cap,eligibleCardMechanism:false})),'inactive');
 assert.equal(status(run('S2',{...cap,category:undefined})),'unknown');
 const start={kind:'overclock-opportunity',time:60,lastOpportunityAt:0,observedOpportunity:true};
 assert.equal(op(run('S2',start),'overclock-window').endsAt,70);
 assert.equal(status(run('S2',start,'pvp')),'inactive');
 assert.equal(status(run('S2',{...start,time:59.9})),'inactive');
 const state={kind:'overclock-mechanism',time:65,startedAt:60,eligibleMiniBoss:true,parameter:'cooldown',baseValue:8,activeCooldown:false};
 assert.equal(op(run('S2',state),'mechanism-parameter').value,4);
 assert.equal(status(run('S2',{...state,activeCooldown:true})),'unknown');
 assert.equal(status(run('S2',{...state,time:70})),'inactive');
 assert.equal(op(run('S2',{...state,parameter:'count',baseValue:2}),'mechanism-parameter').value,2);
 assert.equal(op(run('S2',{...state,parameter:'count',baseValue:8}),'mechanism-parameter').value,4);
 assert.equal(status(run('S2',{...state,parameter:'count',baseValue:5})),'unknown');
});

test('S3 only elite/boss kill and observed storm opportunity; explicit zone tick basis and no boundary guessing',()=>{
 const q={kind:'quicksand-create',time:0,killId:'kill-a',confirmedKill:true,enemyKind:'elite'};
 assert.deepEqual(op(run('S3',q),'zone-create'),{kind:'zone-create',zone:'quicksand',id:'kill-a',startedAt:0,endsAt:4,radius:2,intervalSeconds:.5,center:'killed-enemy'});
 assert.equal(status(run('S3',{...q,enemyKind:'normal'})),'inactive');
 assert.equal(status(run('S3',{...q,confirmedKill:undefined})),'unknown');
 const storm={kind:'storm-opportunity',time:45,lastOpportunityAt:0,observedOpportunity:true,zoneId:'storm-a'};
 assert.equal(op(run('S3',storm),'zone-create').endsAt,53);
 assert.equal(status(run('S3',{...storm,time:44.9})),'inactive');
 const tick={kind:'zone-tick',time:1,tickId:'tick-1',zone:{id:'kill-a',kind:'quicksand',startedAt:0},lastTickAt:.5,basis:base};
 assert.equal(op(run('S3',tick),'damage-event').damagePerTarget,50);
 assert.equal(op(run('S3',tick,'pvp'),'damage-event').damagePerTarget,25);
 assert.equal(op(run('S3',tick,'pvp'),'slow-eligibility').enabled,false);
 assert.equal(status(run('S3',{...tick,lastTickAt:undefined})),'unknown');
 assert.equal(status(run('S3',{...tick,time:4})),'unknown');
 assert.equal(status(run('S3',{...tick,time:4.1})),'inactive');
 assert.equal(status(run('S3',{...tick,tickId:undefined})),'unknown');
 assert.equal(op(run('S3',{...tick,zone:{...tick.zone,kind:'storm'}}),'damage-event').damagePerTarget,100);
 const buff={kind:'storm-buff',time:52.9,startedAt:45};
 assert.equal(op(run('S3',buff),'damage-modifier').fraction,.15);
 assert.equal(status(run('S3',{...buff,time:53})),'inactive');
});

test('S4 exact enhanced source, one/three pair distinction, ambiguous overlap, and five pair recorded repeat',()=>{
 const p=group('S4').pairs;
 const one=p[0].map(c),three=p.slice(0,3).flatMap(pair=>pair.map(c)),five=p.slice(0,5).flatMap(pair=>pair.map(c));
 const source={eventId:'original-event',cardKey:one[1].key,originalMechanism:true,damage:base};
 const e={kind:'enhanced-damage',time:1,source};
 assert.equal(op(run('S4',e,'raid',one),'damage-event').multiplier,1.2);
 assert.equal(op(run('S4',e,'pvp',one),'damage-event').multiplier,1.1);
 assert.equal(status(run('S4',e,'raid',three)),'unknown');
 const unpaired=c(p[3][1]);
 assert.equal(op(run('S4',{...e,source:{...source,cardKey:unpaired.key}},'raid',[...three,unpaired]),'damage-event').multiplier,1.3);
 assert.equal(status(run('S4',{...e,source:{...source,cardKey:one[0].key}},'raid',one)),'inactive');
 const repeat={kind:'enhanced-repeat',time:1,source,roll:.19};
 assert.equal(op(run('S4',repeat,'raid',five),'damage-event').repeat,true);
 assert.equal(op(run('S4',repeat,'raid',five),'damage-event').damagePerTarget,100);
 assert.equal(status(run('S4',{...repeat,roll:.2},'raid',five)),'inactive');
 assert.equal(status(run('S4',{...repeat,source:{...source,originalMechanism:false}},'raid',five)),'inactive');
 assert.equal(status(run('S4',repeat,'pvp',five)),'unknown');
});

test('S10 exact kill, confirmed target distances and mark state, sixth mark vulnerability, nightmare override unknown',()=>{
 const event={kind:'nightmare-kill',time:10,killId:'kill-1',confirmedKill:true,markStateConfirmed:true,nightmareCardEquipped:false,nearby:[{id:'a',distance:3,activeMarks:5},{id:'b',distance:2,activeMarks:2},{id:'c',distance:3.01,activeMarks:5}]};
 const result=run('S10',event);
 assert.deepEqual(result.filter(r=>r.operation?.kind==='nightmare-mark').map(r=>r.operation.targetId),['a','b']);
 assert.deepEqual(op(result,'target-vulnerability'),{kind:'target-vulnerability',targetId:'a',fraction:.1,activeUntil:15});
 const override=run('S10',{...event,nightmareCardEquipped:true});
 assert.equal(op(override,'target-vulnerability'),undefined);
 assert.ok(override.some(r=>r.status==='unknown'));
 assert.equal(status(run('S10',{...event,nearby:[{id:'a',distance:1,activeMarks:6}]})),'unknown');
 assert.equal(status(run('S10',{...event,markStateConfirmed:false})),'unknown');
});

test('S11 exact equipped card and original event; 25/50% recorded roll, 60% damage; no recursion',()=>{
 const equip=cards('S11'),source={eventId:'king-1',cardKey:equip[0].key,originalMechanism:true,damage:base};
 const event={kind:'king-repeat',time:1,source,roll:.24};
 assert.equal(op(run('S11',event,'raid',equip.slice(0,2)),'damage-event').damagePerTarget,60);
 assert.equal(status(run('S11',{...event,roll:.25},'raid',equip.slice(0,2))),'inactive');
 assert.equal(op(run('S11',{...event,roll:.49}),'damage-event').damagePerTarget,60);
 assert.equal(status(run('S11',{...event,roll:.5})),'inactive');
 assert.equal(status(run('S11',{...event,source:{...source,originalMechanism:false}})),'inactive');
 assert.equal(status(run('S11',{...event,source:{...source,cardKey:'unknown'}})),'inactive');
 assert.equal(status(run('S11',{...event,roll:undefined})),'unknown');
 assert.equal(op(run('S11',event,'pvp',equip.slice(0,2)),'damage-event').damagePerTarget,30);
 assert.equal(status(run('S11',event,'pvp')),'unknown');
 assert.equal(status(run('S11',event,'guild-war')),'unknown');
 assert.equal(JERRY_SET_EXTRA_REFERENCE.confidence,'estimated');
});
