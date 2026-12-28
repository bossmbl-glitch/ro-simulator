// Reproducible model observations only. Does not establish actual game rules.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url));
const expectedCommit='0012ff0e34341e560e1e18b5536b858b1387c0d6';
const worktree=path.resolve(process.argv[2]??'');
if(!process.argv[2])throw Error('Usage: node scripts/research-ambush.mjs <clean #6 WIP worktree>');
const git=(...args)=>execFileSync('git',['-C',worktree,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),expectedCommit,'Pin the reviewed WIP revision');
git('diff','--exit-code','HEAD','--');
const relative='src/data/hans-card-abilities.json';
const bytes=readFileSync(path.join(root,relative));
assert.deepEqual(bytes,readFileSync(path.join(worktree,relative)),'Do not silently mix parameter snapshots');
const abilityData=JSON.parse(bytes);
const levels=abilityData['4678'].levels,params=levels[6];
const {simulateTrainingDummy:simulate}=await import(pathToFileURL(path.join(worktree,'src/loadout-training-dummy.ts')).href);
const ability={effect:'ambush',params,level:7};
const base={duration:1,gap:2,targetCount:5,targetsHit:1,radius:1.5,hurtGap:0,
 crit:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,direct:()=>1_000_000,abilities:[ability],newer:true};
const cases={
 opening:{},outside:{radius:1.5001},single:{targetCount:1},
 repeat:{duration:8,gap:1},halfSecond:{duration:8,gap:.5},
 hurt:{duration:8,gap:1,hurtGap:2,incomingDamage:1},
 zeroHurt:{duration:8,gap:1,hurtGap:2,incomingDamage:0},
 critical:{crit:100,direct:(_,critical)=>critical?2_000_000:1_000_000},
 duplicates:{abilities:[ability,ability]},
 equalRankFirstLower:{abilities:[ability,{...ability,params:{...params,mult:4}}]},
 equalRankFirstHigher:{abilities:[{...ability,params:{...params,mult:4}},ability]},
 oldComparison:{newer:false},multiDirect:{targetsHit:5},
};
const observations=Object.entries(cases).map(([name,patch])=>{
 const scenario={...base,...patch},report=simulate(scenario);
 return {name,fixtureOnly:true,scenario:{duration:scenario.duration,gap:scenario.gap,targetCount:scenario.targetCount,
  targetsHit:scenario.targetsHit,radius:scenario.radius,hurtGap:scenario.hurtGap,incomingDamage:scenario.incomingDamage??null,
  crit:scenario.crit,ordinaryHit:1_000_000,criticalHit:patch.direct?2_000_000:1_000_000,abilities:scenario.abilities,newer:scenario.newer},
  direct:report.direct.damage,ambush:report.ambush,
  total:Object.values(report).reduce((sum,row)=>sum+row.damage,0)};
});
assert.equal(observations[0].total,12_264_000,'Hand-calculated isolated fixture');
assert.equal(observations.find(row=>row.name==='outside').total,2_920_000);
assert.equal(observations.find(row=>row.name==='repeat').ambush.activations,3);
assert.equal(observations.find(row=>row.name==='halfSecond').ambush.activations,4);
assert.equal(observations.find(row=>row.name==='hurt').ambush.activations,1);
assert.equal(observations.find(row=>row.name==='duplicates').total,observations[0].total);
let levelRuns=0;
for(const [index,params] of levels.entries()){
 for(const key of ['still','mult','r','splash'])assert.ok(Number.isFinite(params[key])&&params[key]>=0,`level ${index+1}: ${key}`);
 for(const targetCount of [1,5])for(const crit of [0,100]){
  const report=simulate({...base,targetCount,crit,abilities:[{effect:'ambush',params,level:index+1}]});
  for(const row of Object.values(report))assert.ok(Number.isFinite(row.damage)&&row.damage>=0&&row.primary<=row.damage);
  levelRuns++;
 }
}
console.log(JSON.stringify({
 classification:'model-observation-not-game-verification',wipCommit:expectedCommit,
 parameterFile:relative,parameterSha256:createHash('sha256').update(bytes).digest('hex'),
 cardId:4678,dataLevelIndexOneBased:7,params,caseCount:observations.length,levelRuns,
 unresolved:['movement reset','separate cooldown','opening stationary duration','zero-damage hit reset','multi-card strongest rule','same-version Jerry applicability','惡魔之連 name and ID'],
 observations,
},null,2));
