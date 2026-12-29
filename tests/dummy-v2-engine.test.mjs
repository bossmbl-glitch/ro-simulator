import test from 'node:test';
import assert from 'node:assert/strict';
import * as v1 from '../src/loadout-training-dummy.ts';
import * as v2 from '../src/dummy-v2-engine.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {dummyV2Sources} from '../src/dummy-v2-report.ts';

test('320 comparisons pin 304 matches and 16 non-aligned Ifrit refresh differences, not game truth',()=>{
 assert.deepEqual(v1.dummySources,['direct','ambush','ifrit','firework','stomp','volley']);
 assert.deepEqual(v2.previewEngine.dummySources,dummyV2Sources);
 assert.equal(v2.previewEngine.engine,'rolling-cutter-dummy-v2');
 let total=0,differences=0;
 for(const complex of [false,true])for(const [effect,id] of Object.entries(v1.dummyCardIds))
 for(const level of [1,22])for(const gap of [.1,.37,.5,.73,1,1.4,2,4])for(const newer of [false,true]){
  const scene={duration:complex?29.7:30,gap,targetCount:complex?4:2,targetsHit:complex?3:2,radius:1,hurtGap:complex?1.2:0,
   crit:complex?37:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:complex?80:0,playerHp:100,
   primaryHp:100,primaryBoss:false,playerMaxHp:100,rawGearCardFlee:0,catalogIds:[id],
   abilities:[{effect,level,hero:false,params:cardAbilities[id].levels[level-1]}],direct:(i,c)=>complex?(c?200:100)/(1+i):100,newer};
  const a=v1.simulateTrainingDummy(scene),b=v2.simulateTrainingDummy(scene);
  assert.deepEqual(a.direct,b.direct);
  const expected=complex&&effect==='ifrit'&&[.1,.37,.73,1.4].includes(gap);
  const changed=Math.abs(a[effect].damage-b[effect].damage)>1e-6;
  assert.equal(changed,expected,JSON.stringify({effect,level,gap,newer,complex}));
  assert.equal(a[effect].hits,b[effect].hits);
  assert.equal(a[effect].activations,b[effect].activations);
  if(expected&&level===1&&gap===.1&&!newer){
   assert.ok(Math.abs(a.ifrit.damage-4390.180042176054)<1e-6);
   assert.ok(Math.abs(b.ifrit.damage-4412.620491670553)<1e-6);
  }
  total++;if(changed)differences++;
 }
 assert.deepEqual([total,differences],[320,16]);
});

test('actual v2 adapter freezes paired reports, rejects incomplete, trial and over-budget scenes',()=>{
 const scene={modelId:'fixture',job:'guillotine_cross',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,
  trial:false,signatureEnabled:true,burnCrit:false,unmodeledCards:[],duration:10,gap:.5,targetCount:2,targetsHit:2,
  radius:1,hurtGap:1,crit:20,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,
  incomingDamage:20,playerHp:80,primaryHp:90,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,
  catalogIds:[4651],abilities:[{effect:'earthquake',hero:true,level:1,params:{...cardAbilities[4651].levels[0]}}],
  direct:{basis:'model-input-estimate',baseBeforeSignature:100,bossFactor:2,overflow:0}};
 const controls={trialId:'',hurtGap:'1',incomingDamage:'20',playerHp:'80',primaryHp:'90',measured:'',jerrySignature:'1'};
 const pair=v2.previewDummyV2(scene,controls);
 assert.equal(pair.engine,v2.previewEngine.engine);
 assert.ok(pair.jerry.report.earthquake.damage>0);
 assert.ok(pair.reference.allDps>pair.jerry.allDps);
 assert.throws(()=>{pair.reference.report.direct.damage=0},TypeError);
 assert.throws(()=>v2.previewDummyV2(scene,{...controls,trialId:'4651'}));
 assert.throws(()=>v2.previewDummyV2(scene,{...controls,primaryHp:''}));
 assert.throws(()=>v2.previewDummyV2({...scene,hurtGap:1e-8},{...controls,hurtGap:'1e-8'}),/Too many/);
 assert.throws(()=>v2.simulateTrainingDummy({...scene,hurtGap:1e-8}),/Too many/);
 scene.abilities[0].params.n=999;
 assert.equal(pair.jerry.scene.abilities[0].params.n,10);
});

test('v2 firework uses separate bounce/solo cooldowns in mixed geometry; legacy remains unchanged',()=>{
 // Same version model fixture only. The center has no neighbor within 4m,
 // while outer targets can chain. Neither the queue ownership nor damage
 // amounts are claimed to have been measured in the game.
 const scene={duration:1,gap:.2,targetCount:8,targetsHit:2,radius:4.5,hurtGap:0,crit:45,
  critMultiplier:1,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,
  primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:100,catalogIds:[4997],direct:()=>100,
  abilities:[{effect:'firework',params:cardAbilities[4997].levels[6],level:7,hero:false}],newer:true};
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
 const trace=s=>{const events=[];const report=v2.simulateTrainingDummy(s,(source,target,amount,time)=>{if(source==='firework')events.push({target,amount,time:Math.round(time*10)/10});});return {events,report};};
 const old=v1.simulateTrainingDummy(scene).firework;
 close(old.damage,3899.747635);close(old.primary,183.33967736);
 const mixed=trace(scene);
 assert.deepEqual(mixed.events.filter(e=>e.target===0).map(e=>e.time),[.4]);
 assert.deepEqual([...new Set(mixed.events.filter(e=>e.target!==0).map(e=>e.time))],[.2,.8]);
 close(mixed.events.reduce((sum,e)=>sum+e.amount,0),mixed.report.firework.damage);
 const simultaneous=trace({...scene,crit:100});
 assert.deepEqual(simultaneous.events.filter(e=>e.target===0).map(e=>e.time),[0,.6]);
 assert.deepEqual([...new Set(simultaneous.events.filter(e=>e.target!==0).map(e=>e.time))],[0,.6]);
 assert.equal(simultaneous.report.firework.activations,4);
 const unchanged=v1.simulateTrainingDummy({...scene,crit:100}).firework;
 close(unchanged.damage,7522.688678400002);close(unchanged.primary,394.8405216000001);
 const legacy=trace({...scene,crit:100,newer:false});
 assert.equal(legacy.report.firework.primary,0);close(legacy.report.firework.damage,2576);
});
