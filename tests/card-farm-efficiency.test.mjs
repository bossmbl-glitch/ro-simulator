import assert from 'node:assert/strict';
import {test} from 'node:test';
import {calculateCardFarmEfficiency as calc,compareCardFarmPlans as compare} from '../src/card-farm-efficiency.ts';
import {bossDropFromSliders} from '../src/discovery.ts';

const input={probabilityPerRoll:.02,independentRollsPerRun:2,completionSeconds:120,betweenRunsSeconds:30};
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} != ${expected}`);

test('explicit independent rolls and full cycle time determine expected yield and success, not a drop-rate curve',()=>{
 const r=calc(input);
 assert.equal(r.basis,'explicit-independent-rolls');
 assert.equal(r.cycleSeconds,150);assert.equal(r.runsPerHour,24);
 assert.equal(r.expectedCardsPerRun,.04);close(r.chanceAtLeastOnePerRun,.0396);
 close(r.expectedCardsPerHour,.96);close(r.meanHoursPerCard,1/.96);
 close(r.meanHoursUntilSuccessfulRun,1/(24*.0396)-30/3600);
 assert.ok(r.meanHoursUntilSuccessfulRun>r.meanHoursPerCard);
 assert.equal(calc({...input,betweenRunsSeconds:0}).runsPerHour,30);
});
test('zero chance and zero rolls remain valid zeros; certainty and tiny rates computed stably',()=>{
 for(const i of [{...input,probabilityPerRoll:0},{...input,independentRollsPerRun:0},{...input,probabilityPerRoll:1,independentRollsPerRun:0}]){
  const r=calc(i);assert.equal(r.expectedCardsPerHour,0);assert.equal(r.chanceAtLeastOnePerRun,0);
  assert.equal(r.meanHoursPerCard,null);assert.equal(r.meanHoursUntilSuccessfulRun,null);
 }
 const sure=calc({...input,probabilityPerRoll:1});
 assert.equal(sure.chanceAtLeastOnePerRun,1);assert.equal(sure.expectedCardsPerRun,2);close(sure.meanHoursUntilSuccessfulRun,120/3600);
 const rare=calc({...input,probabilityPerRoll:1e-17});
 assert.ok(rare.chanceAtLeastOnePerRun>0);close(rare.chanceAtLeastOnePerRun,2e-17);
 assert.ok(Number.isFinite(rare.meanHoursPerCard));
});
test('invalid units, absent values, negative values, noninteger and unsafe counts fail closed',()=>{
 for(const bad of [
  {...input,probabilityPerRoll:2},{...input,probabilityPerRoll:-.1},{...input,probabilityPerRoll:'0.02'},
  {...input,independentRollsPerRun:1.5},{...input,independentRollsPerRun:-1},
  {...input,independentRollsPerRun:Number.MAX_SAFE_INTEGER+1},
  {...input,completionSeconds:0},{...input,completionSeconds:Infinity},{...input,betweenRunsSeconds:-5},
  {...input,betweenRunsSeconds:NaN},{...input,betweenRunsSeconds:undefined},
  {...input,completionSeconds:Number.MAX_VALUE,betweenRunsSeconds:Number.MAX_VALUE},
  {...input,completionSeconds:Number.MIN_VALUE,betweenRunsSeconds:0},
  null])assert.equal(calc(bad),null);
});
test('team plan comparison uses only supplied roll count/probability and cycle time, never divides or multiplies by team count',()=>{
 const plan=(id,fields={})=>({id,label:id,scope:'personal',teamSize:1,...input,...fields});
 const solo=plan('solo'),pair=plan('pair',{teamSize:2}),slowStrong=plan('slow',{probabilityPerRoll:.04,completionSeconds:400,teamSize:4});
 const rows=compare([solo,pair,slowStrong]).ranked;
 assert.deepEqual(rows.map(r=>r.id),['solo','pair','slow']);
 assert.deepEqual(rows[0].efficiency,rows[1].efficiency);
 const moreRolls=plan('more',{independentRollsPerRun:4,teamSize:4});
 assert.equal(compare([solo,moreRolls]).ranked[0].id,'more');
 assert.equal(compare([solo,plan('whole-team',{scope:'team'})]),null);
 assert.equal(compare([solo,plan('solo')]),null);
 assert.equal(compare([solo,plan('invalid-team',{teamSize:0})]),null);
 assert.equal(compare([solo,plan('invalid-rate',{probabilityPerRoll:null})]),null);
 assert.equal(compare([]),null);
});
test('existing difficulty curve remains unchanged; explicit curve output can be used as a separately identified user input',()=>{
 const drop=bossDropFromSliders([10,10,10,10,10,10]);
 close(drop.chance,.05);
 const result=calc({...input,probabilityPerRoll:drop.chance});
 close(result.expectedCardsPerHour,2.4);
 close(result.chanceAtLeastOnePerRun,.0975);
 close(bossDropFromSliders([20,20,20,20,20,20]).chance,.075);
});
