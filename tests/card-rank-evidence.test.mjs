import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CARD_RANK_REVIEW_IDS,cardRankEvidence,RANK_REVIEW_SOURCE} from '../src/card-rank-evidence.ts';
import {cardMultiplier,cardPlusLimit,cardPlusMultiplier,cardScore,plusCardScore,gsRepresentativeJob} from '../src/laps.ts';
import {fusionTier,jerryFusionTier,levelMultiplier,levelCost,ascensionStep} from '../src/card-fusion.ts';
import {cardRankOf} from '../src/card-quick-filters.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {cardOptions} from '../src/card-loadout.ts';
import {loadoutRecipes} from '../src/loadout-cost.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const stageMap=new Map(catalog.stages.map(s=>[s.id,s])),rules=catalog.lapRules;
const find=id=>catalog.cards.find(c=>c.id===id);
const expected={
 4687:{floor:'normal',cls:'c5_mini',mult:[6.325,9.085,13.6275,18.17,22.7125,27.255],gs:[[141,206,313,420,526,631],[141,206,313,420,526,631],[141,206,313,420,526,631]]},
 4688:{floor:'normal',cls:'c5_mini',mult:[6.325,9.085,13.6275,18.17,22.7125,27.255],gs:[[131,192,291,391,490,588],[131,192,291,391,490,588],[177,257,389,522,653,784]]},
 27298:{floor:'mini',cls:'bd1_mini',mult:[7.59,10.902,16.353,21.804,27.255,32.706],gs:[[195,276,410,543,677,810],[195,276,410,543,677,810],[195,276,410,543,677,810]]},
 27304:{floor:'mini',cls:'bd1_mini',mult:[7.59,10.902,16.353,21.804,27.255,32.706],gs:[[191,271,401,532,663,794],[191,271,401,532,663,794],[294,418,622,827,1031,1235]]}
};
test('RC3 keeps four exact monster ranks, explicit GS floors, fusion/quick-filter tier and C4C separate',()=>{
 assert.deepEqual(CARD_RANK_REVIEW_IDS,[4687,4688,27298,27304]);assert.equal(RANK_REVIEW_SOURCE.gameVerified,false);
 for(const id of CARD_RANK_REVIEW_IDS){
  const c=find(id),meta=catalog.monsters.find(m=>m.id===c.monsterId),e=cardRankEvidence(c,rules,stageMap,6,5),x=expected[id];
  assert.equal(meta.bossRank,'normal');assert.equal(c.bossRank,'normal');assert.equal(e.monsterRank,'normal');
  assert.equal(c.gsFloorRank,x.floor);assert.equal(e.registeredGsFloorRank,x.floor);assert.equal(e.effectiveGsFloorRank,x.floor);
  assert.equal(cardRankOf(c),'mini');assert.equal(e.quickFilterRank,'mini');assert.equal(fusionTier(c),'mini');assert.equal(jerryFusionTier(c,stageMap),'mini');
  assert.equal(e.multiplierClass,x.cls);assert.equal(e.selectedMultiplier,x.mult[5]);
  assert.equal(e.selectedBossFloor,x.floor==='mini'?654:null);
  assert.ok(e.sourceNote.includes(id<10000?'V0.28.31':'無際篇章'));assert.equal(e.gameVerified,false);
  assert.ok(c.sources.every(s=>s.stageRefs.every(ref=>ref.boss===false)));
 }
});
test('current formulas preserve both model scores, exact registered multiplier and GS floor through all +1..+5',()=>{
 for(const id of CARD_RANK_REVIEW_IDS){
  const c=find(id),x=expected[id];assert.equal(cardMultiplier(c,rules,6),x.mult[0]);
  for(let p=0;p<=5;p++){
   assert.equal(levelMultiplier('mini',p,id),x.mult[p]);
   if(p>0)assert.equal(cardPlusMultiplier(c,rules,p),x.mult[p]);
   for(const [i,cls] of ['melee','magic','ranged'].entries()){
    const job=gsRepresentativeJob(rules,cls);
    for(const model of ['jerry-current','hans-reference']){
     const score=p===0?cardScore(c,rules,6,job,undefined,0,model):plusCardScore(c,rules,p,job,model);
     assert.equal(score,x.gs[i][p],id+':'+cls+':'+p+':'+model);
    }
    const evidence=cardRankEvidence(c,rules,stageMap,6,p);
    assert.equal(evidence.selectedBossFloor,x.floor==='mini'?Math.round(rules.bossFloors.mini*x.mult[p]):null);
   }
  }
 }
});
test('proved Jerry 12/22 recipes preserve +5 ordinary versions and raw fees, not historical HANS mini discount',()=>{
 const steps=[5,4,3,2,2],fees=[1_500_000,2_500_000,3_500_000,4_500_000,5_500_000];
 for(const id of CARD_RANK_REVIEW_IDS){
  const c=find(id),e=cardRankEvidence(c,rules,stageMap,6,5);
  assert.equal(e.fusable,true);assert.equal(cardPlusLimit(c,rules),5);assert.equal(e.maxPlus,5);assert.equal(e.historicalHansFeeMultiplier,.2);assert.equal(e.historicalHansFeePending,true);
  assert.deepEqual(e.plus5Cost,{cards:240,fee:130_500_000});assert.deepEqual(levelCost(5,'mini'),e.plus5Cost);
  const variants=catalogCardVariants([c],rules);
  assert.deepEqual(variants.map(v=>v.id),[id]);
  const options=cardOptions(variants,rules,'swordsman');assert.deepEqual(options.map(o=>o.key),[...Array.from({length:6},(_,i)=>id+':0:'+(i+1)),...Array.from({length:5},(_,i)=>id+':'+(i+1))]);
  assert.equal(options.find(o=>o.key===id+':5').gs,expected[id].gs[0][5]);assert.ok(options.every(o=>!o.card.raidVariant));
  const recipes=loadoutRecipes(options,rules,stageMap);assert.equal(recipes.length,5);
  for(let i=0;i<5;i++){
   assert.deepEqual(ascensionStep(i+1,'mini'),{cards:steps[i],fee:fees[i]});
   assert.deepEqual(recipes[i],{source:i===0?id+':0:6':id+':'+i,output:id+':'+(i+1),count:steps[i],fee:fees[i],level:i+1});
  }
 }
});
test('rank evidence is view-only, fails closed for unrelated/offset IDs and preserves actual field if changed, never silently rewrites',()=>{
 const c=find(4687),before=JSON.stringify(c);
 assert.equal(cardRankEvidence({...c,id:6_004_687},rules),undefined);
 assert.equal(cardRankEvidence({...c,raidVariant:true},rules),undefined);
 assert.equal(cardRankEvidence(find(4430),rules),undefined);
 const e=cardRankEvidence(c,rules,stageMap,6,5);assert.equal(Object.isFrozen(e),true);
 assert.equal(JSON.stringify(c),before);
 const absent={...c};delete absent.gsFloorRank;
 const fallback=cardRankEvidence(absent,rules,stageMap,6,0);
 assert.equal(fallback.registeredGsFloorRank,null);assert.equal(fallback.effectiveGsFloorRank,'normal');
 const changed=cardRankEvidence({...c,gsFloorRank:'mini'},rules,stageMap,6,5);
 assert.equal(changed.effectiveGsFloorRank,'mini');assert.equal(changed.selectedBossFloor,545);
 assert.equal(cardRankEvidence(c,rules,stageMap,6,6).selectedMultiplier,null);
});
