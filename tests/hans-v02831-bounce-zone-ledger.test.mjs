import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer,decodeCareer,changeRank,talentBudget} from '../src/talents.ts';
import {TALENT_EVENT_SOURCE as source} from '../src/historical-talent-event-reference.ts';
import {HISTORICAL_BOUNCE_ZONE_RULES as rules,calculateHistoricalBounceZoneLedger as calculate} from '../src/hans-v02831-bounce-zone-ledger.ts';
function selection(nodeId){
 const rule=rules[nodeId],job=catalog.jobs.find(x=>x.job===rule.job),career=createCareer(catalog,job),branch=job.branches.find(x=>x.talents.some(n=>n.id===nodeId)),final=branch.talents.find(x=>x.id===nodeId);
 let build={};
 // Fill legal earlier rows and the chosen branch, preserving budget for final.
 const ordered=branch.talents.filter(n=>n.row<final.row&&(!n.path||n.path.endsWith('a'))).sort((a,b)=>a.row-b.row);
 for(const node of ordered){
  while((build[node.id]??0)<node.maxRank&&Object.values(build).reduce((a,b)=>a+b,0)<talentBudget(catalog,job)-1){
   const next=changeRank(job,build,node.id,1,talentBudget(catalog,job),catalog.branchGate);if(!next)break;build=next;
  }
 }
 build=changeRank(job,build,nodeId,1,talentBudget(catalog,job),catalog.branchGate);
 assert.ok(build,nodeId);
 career.builds[job.job]=build;const packedTalent=encodeCareer(catalog,career);
 assert.equal(decodeCareer(catalog,packedTalent).error,null);
 return {job:rule.job,packedTalent};
}
const target=(id,x,y=0)=>({id,x,y,radius:0,dead:false,hiddenUntil:0});
const context=(targetId,time,overrides={})=>({targetId,time,alive:true,ordinaryUnmerged:true,notHiddenOrRemoved:true,boss:false,elite:false,undead:false,guardFraction:null,markBonus:null,poisonActive:false,zenyMarkActive:false,petrified:false,frozenActive:false,
 classBalance:1,advancedSkillFactor:1,damageMult:1,damageBuff:0,moraleBuff:0,blessingBuff:0,lowHp:false,lowHpDamage:0,bossUndeadMult:1,bossEliteMult:1,poisonVuln:0,petrifyVuln:0,
 critChance:1,critBuff:0,critMult:2,trueSight:0,otherOverflow:0,oldSkillOverflowConfirmed:true,stillTime:0,stillDmg:0,wallRage:0,lastBreath:0,areaSkillDmgExt:0,jobDmgExt:1,ambushBuff:0,
 otherNonCardHooksNeutralConfirmed:true,otherCardDamageFactor:1,otherCardDamageFactorConfirmed:true,card4678AppliedToChild:false,rolls:{kind:'midpoint-model'},...overrides});
function fixture(nodeId){
 const rule=rules[nodeId],parent={id:'p',src:rule.skill,part:null,target:{id:'a',x:0,y:0},time:0,loggedRawDamage:1000};
 const entry=rule.kind==='chain'?{nodeId,parent,kind:'chain',completeParentDamageConfirmed:true,query:{at:0,completeAndOrdered:true,orderedTargets:[target('a',0),target('b',100),target('c',20)]},targetAliveAtExecution:true,contexts:[context('b',.12)]}:
 {nodeId,parent,kind:'field',completeParentDamageConfirmed:true,areaMultiplier:1,ticks:[1,2,3,4].map(tick=>({tick,query:{at:tick,completeAndOrdered:true,orderedTargets:[target('a',0),target('b',60),target('c',100)]}})),contexts:[1,2,3,4].flatMap(time=>[context('a',time),context('b',time)])};
 return {source,catalog,...selection(nodeId),mode:'expedition',duration:5,completeParentStreamConfirmed:true,cases:[entry]};
}
test('cross ripper slasher bounce: explicit old midpoint independent settlement, first query target not nearest, delay, no live damage',()=>{
 const f=fixture('guillotine_cross.0.s2af'),r=calculate(f);
 assert.equal(r.status,'calculated-model');assert.equal(r.events.length,1);const e=r.events[0];
 assert.equal(e.targetId,'b');assert.equal(e.parentId,'p');assert.equal(e.time,.12);assert.equal(e.rawOperand,1000);assert.equal(e.modelDamage,2868);
 assert.equal(r.modelTotal,2868);assert.equal(r.rows[0].highestModelHit,2868);assert.equal(r.modelDps,573.6);assert.equal(r.rows[0].sharePercent,null);assert.equal(r.actualDamage,null);assert.equal(e.countsTowardDps,false);
 const boss=calculate({...f,cases:[{...f.cases[0],contexts:[context('b',.12,{boss:true})]}]});
 assert.equal(boss.events[0].modelDamage,Math.round(1000*1.34*1.07*3.92*2*1.4));assert.equal(boss.events[0].childSettlement.trace.areaBoss,1.4);
});
test('blacksmith axe bounce not area, retains mode coefficient and child independent rolls',()=>{
 const f=fixture('blacksmith.0.s2af');
 const r=calculate({...f,mode:'raid',cases:[{...f.cases[0],contexts:[context('b',.12,{boss:true,critChance:.2,areaSkillDmgExt:1,rolls:{kind:'explicit-model',damageRoll:0,critRoll:.4}})]}]});
 assert.equal(r.status,'calculated-model');assert.equal(r.events[0].modelDamage,3240);
 assert.equal(r.events[0].childSettlement.trace.areaBoss,1);assert.equal(r.events[0].childSettlement.trace.area,1);assert.equal(r.events[0].childCritical,false);
});
test('three zone models four explicit ticks, each target exactly once, never infer out-of-range child',()=>{
 for(const [node,expected] of [['wizard.0.s2af',492],['ranger.1.s1af',488],['rune_knight.0.s1af',549]]){
  const f=fixture(node),r=calculate(f);
  assert.equal(r.status,'calculated-model',node);assert.equal(r.events.length,8);assert.ok(r.events.every(e=>e.rawOperand===200&&e.modelDamage===expected&&e.part==='Zona'));
  assert.equal(r.modelTotal,expected*8);assert.equal(r.rows[0].firstCandidateTime,1);
 }
});
test('zone cooldown, incomplete ticks and missing child context refuse full totals',()=>{
 const f=fixture('wizard.0.s2af'),a=f.cases[0];
 const early={...a,parent:{...a.parent,id:'p2',time:.3},ticks:[],contexts:[]};
 const r=calculate({...f,cases:[a,early]});assert.equal(r.status,'calculated-model');assert.equal(r.events.length,8);
 const partial=calculate({...f,cases:[{...a,ticks:a.ticks.slice(0,3),contexts:a.contexts.filter(c=>c.time<4)}]});
 assert.equal(partial.status,'partial-model');assert.equal(partial.modelTotal,null);assert.equal(partial.knownModelSubtotal,6*492);
 const missing=calculate({...f,cases:[{...a,contexts:a.contexts.slice(1)}]});assert.equal(missing.status,'partial-model');assert.equal(missing.modelTotal,null);
 const beyond=calculate({...f,duration:3,cases:[{...a,ticks:a.ticks.slice(0,3),contexts:a.contexts.filter(c=>c.time<=3)}]});assert.equal(beyond.status,'calculated-model');
});
test('no recursion, no invented child for dead execution, duplicate parent/context and invalid selection rejected',()=>{
 const f=fixture('guillotine_cross.0.s2af'),a=f.cases[0];
 const tagged=calculate({...f,cases:[{...a,parent:{...a.parent,part:'Rebote'},contexts:[]}]});
 assert.equal(tagged.events.length,0);assert.equal(tagged.modelTotal,0);
 const dead=calculate({...f,cases:[{...a,targetAliveAtExecution:false,contexts:[]}]});assert.equal(dead.modelTotal,0);
 assert.equal(calculate({...f,cases:[a,a]}).status,'unknown');
 assert.equal(calculate({...f,cases:[{...a,contexts:[...a.contexts,...a.contexts]}]}).status,'unknown');
 assert.equal(calculate({...f,packedTalent:''}).status,'unknown');
 assert.equal(calculate({...f,cases:[{...a,contexts:[context('b',.12,{card4678AppliedToChild:true})]}]}).status,'partial-model');
 assert.equal(calculate({...f,completeParentStreamConfirmed:false}).modelTotal,null);
});
