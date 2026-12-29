import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {currentConfigCoverage,currentSourceContribution} from '../src/dummy-current-config-coverage.ts';
import {traceDummyV2} from '../src/dummy-v2-trace.ts';
import {dummyCardAbility} from '../src/dummy-v2-engine.ts';
import {canonicalJson} from '../src/version-core.ts';
const step=catalog.lapRules.cardStep;
const options=cardOptions(catalog.cards,catalog.lapRules,'guillotine_cross');
const c=(id,lap=6)=>options.find(x=>x.card.id===id&&x.lap===lap&&x.plus===0);
function fixture(cards=[c(4487),c(4430),c(4430,5),c(4683),c(4686),c(4688),c(4220),c(300009)]){
 const slots=cards.map((current,i)=>({id:'slot:'+i,current})),selected=Object.fromEntries(slots.map(s=>[s.id,s.current.key]));
 return {cards,slots,selected};
}
test('exact configured slots divide V2 source entries, independent reference, panel-only and unknown without adding damage',()=>{
 const f=fixture(),before=canonicalJson(f.selected),r=currentConfigCoverage(f.cards,f.slots,f.selected,step,'raid',false);
 assert.deepEqual(r.counts,{'shared-v2':3,reference:3,'panel-only':1,unknown:1});
 assert.deepEqual(r.cards.map(c=>c.key),f.cards.map(c=>c.key));
 assert.deepEqual(r.cards[0].sources,['pillar','pillarBurn']);
 assert.deepEqual(r.cards.slice(1,3).map(c=>c.sameSourceCount),[2,2]);
 assert.ok(r.cards.slice(3,6).every(c=>c.automaticPartial&&c.sources.length===0));
 assert.equal(r.cards.at(-2).hasCatalogLink,true);
 assert.equal(r.cards.at(-1).category,'unknown');
 const set=id=>r.sets.find(s=>s.id===id);
 assert.equal(set('K4487').category,'shared-partial');assert.deepEqual(set('K4487').tiers,[2]);
 assert.equal(set('S8').category,'reference');assert.deepEqual(set('S8').tiers,[3]);
 assert.equal(set('S9').category,'not-met');
 assert.equal(canonicalJson(f.selected),before);
});
test('configured source facts use actual V2 same-capture source status, not individual contribution or new sums',()=>{
 const f=fixture([c(4487),c(4430),c(4430,5),c(4688),c(300009)]);
 const scene={modelId:'current-coverage-fixture',job:'guillotine_cross',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:['synthetic'],duration:15,gap:.5,targetCount:2,targetsHit:2,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:80,primaryHp:90,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,catalogIds:f.cards.map(c=>c.card.id%step),abilities:f.cards.flatMap(c=>{const a=dummyCardAbility(c,step);return a?[a]:[]}),direct:{basis:'measured-input-estimate',measuredCrit:200,overflow:0}};
 const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'80',primaryHp:'90',measured:'200',jerrySignature:'1'};
 const t=traceDummyV2(scene,controls),before=canonicalJson(t),r=currentConfigCoverage(f.cards,f.slots,f.selected,step,'raid',false);
 const runs=['jerry','reference'].map(key=>({key,label:key,report:t.pair[key].report}));
 const a=currentSourceContribution(r.cards[1],runs),b=currentSourceContribution(r.cards[2],runs);
 assert.deepEqual(a,b);assert.ok(a.every(row=>row.sources[0].status==='positive'));
 assert.ok(currentSourceContribution(r.cards[3],runs).every(r=>!r.sources.length));
 assert.deepEqual(currentSourceContribution(r.cards[0],[]),[]);
 assert.equal(canonicalJson(t),before);
});
test('unknown current profile, active socket mismatch or version/order mismatch fail closed',()=>{
 const f=fixture([c(4430),c(4220)]);
 assert.equal(currentConfigCoverage(f.cards,f.slots,f.selected,step,'raid',true),null);
 assert.equal(currentConfigCoverage(f.cards,f.slots,{...f.selected,'slot:0':'unknown:0'},step,'raid',false),null);
 assert.equal(currentConfigCoverage(f.cards.slice().reverse(),f.slots,f.selected,step,'raid',false),null);
 assert.equal(currentConfigCoverage(f.cards,[...f.slots,{id:'unresolved',current:null}],{...f.selected,unresolved:'4430:0:6'},step,'raid',false),null);
});
