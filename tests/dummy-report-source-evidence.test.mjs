import assert from 'node:assert/strict';
import test from 'node:test';
import {reportSourceEvidence} from '../src/dummy-report-source-evidence.ts';
import {traceDummyV2} from '../src/dummy-v2-trace.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {canonicalJson} from '../src/version-core.ts';
import {runObservedSkill} from '../src/observed-skill-dummy.ts';
import skills from '../public/data/skills.json' with {type:'json'};
const scene={modelId:'report-source-test',job:'guillotine_cross',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:[],duration:6,gap:1,targetCount:2,targetsHit:2,radius:1,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,primaryBoss:true,playerHp:100,primaryHp:100,playerMaxHp:500,rawGearCardFlee:0,hurtGap:0,incomingDamage:0,catalogIds:[4430],abilities:[{effect:'ifrit',params:cardAbilities[4430].levels[5],level:6,hero:false}],direct:{basis:'measured-input-estimate',measuredCrit:100,overflow:0}};
const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'100',primaryHp:'100',measured:'100',jerrySignature:'1'};
test('exact current V2 source and scope reveal captured leaves only; pooled formula absence remains unknown',()=>{
 const traced=traceDummyV2(scene,controls),frozen=canonicalJson(traced);
 for(const key of ['jerry','reference']){
  const run={key,label:key,...traced.pair[key]};
  const ledger=traced[key];
  const full=reportSourceEvidence(run,['direct','ifrit'],'all',ledger);
  assert.equal(full.status,'ready');
  assert.equal(full.sources[0].events.length,run.report.direct.hits);
  assert.ok(full.sources[0].events.every(e=>e.formula?.trace));
  assert.ok(full.sources[1].events.length>0);
  assert.ok(full.sources[1].events.every(e=>e.formula===null));
  const primary=reportSourceEvidence(run,['direct','ifrit'],'primary',ledger);
  assert.equal(primary.status,'ready');
  assert.ok(primary.sources.every(s=>s.events.every(e=>e.targetId===ledger.mainTargetId)));
  assert.equal(primary.sources[0].events.reduce((n,e)=>n+e.amount,0),run.report.direct.primary);
 }
 assert.equal(canonicalJson(traced),frozen);
});
test('missing legacy ledger or mismatched report fails closed, no invented source event',()=>{
 const traced=traceDummyV2(scene,controls),run={key:'jerry',label:'Jerry',...traced.pair.jerry};
 assert.equal(reportSourceEvidence(run,['direct'],'all').status,'missing');
 assert.equal(reportSourceEvidence({...run,report:{...run.report,direct:{...run.report.direct,damage:1}}},['direct'],'all',traced.jerry).status,'mismatch');
 assert.equal(reportSourceEvidence(run,['direct'],'primary',{...traced.jerry,events:traced.jerry.events.slice(1)}).status,'mismatch');
});
test('fixed observed direct ledger retains chosen non-cutter skill and selected-input formula',()=>{
 const {duration,gap,targetCount,targetsHit,radius,crit,critMultiplier,dotBonus,hpBonus,primaryBoss,playerHp,primaryHp,playerMaxHp,rawGearCardFlee,hurtGap,incomingDamage,burnCrit}=scene;
 const fixed={duration,gap,targetCount,targetsHit,radius,crit,critMultiplier,dotBonus,hpBonus,primaryBoss,playerHp,primaryHp,playerMaxHp,rawGearCardFlee,hurtGap,incomingDamage,burnCrit,primaryNormal:40,primaryCritical:100,otherNormal:20,otherCritical:60};
 const observed=runObservedSkill(skills,'mage','firebolt',fixed,[],1e6,true);
 const run={key:'reference',label:'reference',...observed.reference};
 const view=reportSourceEvidence(run,['direct'],'all');
 assert.equal(view.status,'ready');
 assert.ok(view.sources[0].events.every(e=>e.skillId==='firebolt'&&e.formula.formulaKey==='observed-skill-v2:direct-selected-input'));
});
