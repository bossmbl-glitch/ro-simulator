import {test} from 'node:test';import assert from 'node:assert/strict';
import catalog from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer,changeRank,talentBudget,decodeCareer} from '../src/talents.ts';
import {projectIndependentSkillBleed} from '../src/old-conditional-skill-bleed.ts';
import {projectIndependentBounceZone} from '../src/old-conditional-bounce-zone-projection.ts';
function selection(jobId,nodeId){
 const job=catalog.jobs.find(x=>x.job===jobId),career=createCareer(catalog,job),branch=job.branches.find(x=>x.talents.some(n=>n.id===nodeId)),final=branch.talents.find(x=>x.id===nodeId);
 let build={},ordered=branch.talents.filter(n=>n.row<final.row&&(!n.path||n.path.endsWith('a'))).sort((a,b)=>a.row-b.row);
 for(const node of ordered){
  while((build[node.id]??0)<node.maxRank&&Object.values(build).reduce((a,b)=>a+b,0)<talentBudget(catalog,job)-1){
   const next=changeRank(job,build,node.id,1,talentBudget(catalog,job),catalog.branchGate);if(!next)break;build=next;
  }
 }
 build=changeRank(job,build,nodeId,1,talentBudget(catalog,job),catalog.branchGate);assert.ok(build);
 career.builds[job.job]=build;const packedTalent=encodeCareer(catalog,career);assert.equal(decodeCareer(catalog,packedTalent).error,null);
 return packedTalent;
}
test('selected assassin normal-hit bleed, independently calculated, no fabricated live total',()=>{
 const job='assassin',skill='grimtooth',packedTalent=selection(job,'assassin.0.s2a2'),ledger=[{id:'one',src:skill,time:0,target:'target:0',damage:1000,status:'hit-estimate'}];
 const x=projectIndependentSkillBleed({talentCatalog:catalog,packedTalent,job,skill,duration:3,dotBonusPercent:20,ledger});
 assert.equal(x.maxHit,40);assert.equal(x.total,200);assert.equal(x.hits,5);assert.equal(x.countsTowardDps,false);
 assert.equal(projectIndependentSkillBleed({talentCatalog:catalog,packedTalent:'',job,skill,duration:3,dotBonusPercent:20,ledger}),null);
});
test('cross ripper bounce second pipeline midpoint, no merge or advanced invention',()=>{
 const job='guillotine_cross',skill='cross_ripper_slasher',packedTalent=selection(job,'guillotine_cross.0.s2af'),scene={mode:'expedition',primaryBoss:false,targetCount:2,targetsHit:1,radius:1,duration:5},ledger=[{id:'one',src:skill,time:0,target:'target:0',damage:1000,status:'hit-estimate'}];
 const arg={catalog,packedTalent,job,skill,scene,advanced:false,damageBonus:0,bossUndead:0,bossElite:0,ledger};
 const x=projectIndependentBounceZone(arg);assert.equal(x.events.length,1);assert.equal(x.modelTotal,1434);assert.equal(x.countsTowardDps,false);assert.equal(x.events[0].time,.12);
 assert.equal(projectIndependentBounceZone({...arg,advanced:true}),null);
});
