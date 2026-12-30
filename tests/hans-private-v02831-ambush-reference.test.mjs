import test from 'node:test';
import assert from 'node:assert/strict';
import talents from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer} from '../src/talents.ts';
import {THIEF_AMBUSH_02831 as ref,readThiefAmbushSelection,resolveThiefAmbush02831 as resolve,summarizeThiefAmbush02831 as summarize} from '../src/hans-private-v02831-ambush-reference.ts';
const job='guillotine_cross',career=createCareer(talents,talents.jobs.find(j=>j.job===job));
career.builds.thief=Object.fromEntries(Object.entries({improve_dodge:5,stealth:5,hiding_cd:3,breath:2,hiding_dur:3,opportunist:3,caltrop_count:2,tough:3,instinct:3,ambush:1}).map(([k,v])=>['thief.2.'+k,v]));
const packedTalent=encodeCareer(talents,career);
const base={channel:ref.channel,sourceVersion:ref.version,sourceSha:ref.mainSha,catalog:talents,job,packedTalent,confirmedOrdinaryUnmergedTargetGeometry:true};
const parent={eventId:'p1',skillId:'rolling_cutter',targetId:'main',time:2,handler:'damageEnemy',part:null,critical:true,criticalConfirmed:true,
 resolvedDamage:1000,damageConfirmed:true,historicalVersion:ref.version,sourceSha:ref.mainSha};
const target=(id,dist=1)=>({targetId:id,distanceMeters:dist,alive:true,eligible:true});
const factors=(targetId,parentEventId='p1',crit=false)=>({parentEventId,targetId,sourceSha:ref.mainSha,complete:true,childCritical:crit,
 baseDamageMultiplier:2,jobSkillMultiplier:1.5,randomFactor:1,targetFactors:[.5,1,1,1,1,1,1,1,1],criticalOrNoncriticalFactor:crit?2:1,stillFactor:1,orderedDamageHooks:[1.1]});
const fixture=(targets=[target('main',0),target('a'),target('b',2),target('c',1.5),target('outside',2.01)])=>({...base,parent,targets});
test('exact packed learned node selected, no card and ordinary multiple targets, raw only',()=>{
 assert.equal(readThiefAmbushSelection(talents,job,packedTalent),'selected');
 const r=resolve(fixture());assert.equal(r.status,'reference');assert.equal(r.events.length,3);assert.equal(r.complete,false);
 for(const e of r.events){assert.equal(e.effectId,'talent:thief.2.ambush');assert.equal(e.skillId,'rolling_cutter');assert.equal(e.part,'Emboscada');assert.equal(e.rawOperand,300);assert.equal(e.finalDamage,null);assert.equal(e.time,2);assert.equal(e.canTriggerSameTalent,false);assert.equal(e.cardHitHookEligible,false);}
 assert.deepEqual(r.events.map(e=>e.targetId),['a','b','c']);
 const missing=resolve({...fixture(),packedTalent:''});assert.equal(missing.status,'unknown');
 const unselected=structuredClone(career);delete unselected.builds.thief['thief.2.ambush'];
 assert.equal(resolve({...fixture(),packedTalent:encodeCareer(talents,unselected)}).status,'excluded');
});
test('actual final child uses old re-resolution factors, not 30% final, unknown when missing',()=>{
 const r=resolve(fixture([{...target('a'),settlement:factors('a')},{...target('b'),settlement:factors('b','p1',true)},target('c')]));
 assert.deepEqual(r.events.map(e=>e.rawOperand),[300,300,300]);
 assert.deepEqual(r.events.map(e=>e.finalDamage),[495,990,null]);
 const wrong=resolve(fixture([{...target('a'),settlement:{...factors('a'),parentEventId:'other'}}]));
 assert.equal(wrong.events[0].finalDamage,null);
});
test('exclude only relevant handler or same talent, actual other-part damageEnemy crit independent',()=>{
 for(const override of [{critical:false},{resolvedDamage:0},{handler:'procDamage',part:'Pharaoh'},{handler:'dotTick',part:'Quemadura (talento)'},{part:'Emboscada'}]){
  const r=resolve({...fixture(),parent:{...parent,...override}});assert.equal(r.status,'excluded');assert.equal(r.events.length,0);
 }
 const independent=resolve({...fixture(),parent:{...parent,part:'other part',eventId:'p2'}});
 assert.equal(independent.status,'reference');assert.equal(independent.events.length,3);
 assert.equal(resolve({...fixture(),confirmedOrdinaryUnmergedTargetGeometry:false}).status,'unknown');
 assert.equal(resolve({...fixture(),parent:{...parent,criticalConfirmed:false}}).status,'unknown');
});
test('separate talent report keeps unknown totals null, explicit benchmark share and duplicate parent guard',()=>{
 const incomplete=summarize([fixture()],10);assert.equal(incomplete.rawTotal,900);assert.equal(incomplete.finalTotal,null);assert.equal(incomplete.finalDps,null);assert.equal(incomplete.highestFinalHit,null);assert.equal(incomplete.firstTime,2);
 const a=fixture([{...target('a'),settlement:factors('a')}]),b={...fixture([{...target('b'),settlement:factors('b','p2',true)}]),parent:{...parent,eventId:'p2',time:4}};
 const complete=summarize([a,b],10,2000);assert.equal(complete.rawTotal,600);assert.equal(complete.finalTotal,1485);assert.equal(complete.finalDps,148.5);assert.equal(complete.highestFinalHit,990);assert.equal(complete.percentOfExplicitTotal,74.25);assert.equal(complete.firstTime,2);
 assert.equal(complete.actualDamage,null);assert.equal(complete.dps,null);assert.equal(summarize([a,a],10),null);
 assert.equal(summarize([a,b],10).percentOfExplicitTotal,null);
});
