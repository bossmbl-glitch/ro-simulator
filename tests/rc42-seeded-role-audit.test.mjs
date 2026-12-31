/** Public-source, reproducible audit. Fixtures are hypothetical, NOT user saves or game measurements.
 * Run: node --test tests/rc42-seeded-role-audit.test.mjs
 * A passing accounting test is not permission to claim complete current-server DPS. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import talents from '../public/data/talents.json' with {type:'json'};
import {frozenJerryCatalogBundle,frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {createLatestRoleCardOptions} from '../src/latest-role-card-options.ts';
import {projectLatestRoleCards} from '../src/latest-role-card-integration.ts';
import {dummyInputs,socketLayout} from '../src/weapon-plans.ts';
import {defaultStatPlan,attributes,remainingAttributePoints} from '../src/loadout-attributes.ts';
import {loadoutTalentEffects} from '../src/loadout-talents.ts';
import {buildRoleCombatState} from '../src/role-combat-state.ts';
import {prepareRoleBattleCandidateInput} from '../src/role-battle-candidate-input.ts';
import {buildHistoricalRoleCandidateTimeline} from '../src/historical-role-candidate-timeline.ts';
import {createRoleBattleSession,calculateBoundRoleBattle} from '../src/role-battle-worker-contract.ts';
import {battleSourceKey,fullRoleBattleReport} from '../src/full-role-battle-report.ts';
import {createDamageLedger} from '../src/damage-event-ledger.ts';
import {bindFrozenRoleCardSourcesFromTable} from '../src/shared-current-card-source-binding.ts';
import {loadoutGearVersions} from '../src/loadout-equipment.ts';
import {gearVersionKey} from '../src/equipment-difficulty.ts';
import {equipmentUsableBy} from '../src/weapon-filters.ts';
import {isTwoHandedGear} from '../src/equipment-stats.ts';
import {createCareer,encodeCareer,decodeCareer,checkBuild,talentBudget,talentList} from '../src/talents.ts';
import {gsScalingForJob} from '../src/laps.ts';
import {latestRoleSetMembership} from '../src/latest-role-set-membership.ts';
import {latestCompatibleDummyAbility} from '../src/latest-compatible-dummy-ability.ts';

const SEED=0x42c0ffee;
function rng(seed){let s=seed>>>0;return n=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)%n}}
const snapshot=frozenJerryReference(index);
const read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),snapshot.packs[k].sha256);return JSON.parse(raw)};
const catalog=read('catalog'),mechanics=read('mechanics'),bundle=frozenJerryCatalogBundle(snapshot,catalog,mechanics);
const currentCatalog=catalog['public/data/catalog.json'];
const gearItems=new Map(currentCatalog.items.map(x=>[x.id,x]));
const stages=new Map(currentCatalog.stages.map(x=>[x.id,x]));
const close=(actual,want,label)=>assert.ok(Math.abs(actual-want)<=1e-8*Math.max(1,Math.abs(want)),label+': '+actual+' vs '+want);
const pick=(xs,next)=>xs[next(xs.length)];
const row=(x)=>({skillId:x.skillId,effectId:x.effectId});
const allowedEffect=(id,allowed)=>id===null||allowed.has(id)||id.endsWith(':burn')&&allowed.has(id.slice(0,-5));

function fixture(job,i){
 const next=rng(SEED+i),table=createLatestRoleCardOptions(snapshot,bundle,job.id);
 assert.equal(table.status,'ready',job.id);
 const gearClass=gsScalingForJob(table.rules,job.id);
 assert.ok(['melee','ranged','magic'].includes(gearClass),job.id+' sort class');
 const choicesFor=slot=>currentCatalog.items.filter(x=>x.slot===slot&&equipmentUsableBy(x,job.id)).flatMap(item=>{
  const versions=loadoutGearVersions(item,stages,bundle,[]).filter(v=>!v.raid&&!v.enhanced&&!v.t11&&!v.observedT11&&!v.hell5&&v.tier<=8);
  return versions.length?[{item,version:pick(versions,next)}]:[];
 });
 const gearChosen={};
 for(const [part,slot] of [['main','weapon'],['armor','armor'],['shoes','shoes']]){
  const options=choicesFor(slot);assert.ok(options.length,job.id+' legal '+slot);gearChosen[part]=pick(options,next);
 }
 const main=gearChosen.main;
 const gearLoadout=Object.fromEntries(Object.entries(gearChosen).map(([part,g])=>[part,{itemId:g.item.id,version:gearVersionKey(g.version),quality:4,refine:0,stars:0,affixes:[]}]));
 const draft={off:'shield',extra:{},selected:{},locked:{},required:{},gearLoadout};
 const validSlots=socketLayout(draft,!!main&&isTwoHandedGear(main.item)).flatMap(x=>x.holes);
 const legal=validSlots.filter(h=>h.part==='main'||h.part==='armor'||h.part==='shoes');
 const chosen=new Set();
 for(const h of legal.filter(h=>h.index===0)){
  // No invented slot/card ID. Prefer exact known stats and avoid duplicate copies.
  const options=table.options.filter(o=>o.rank===1&&o.metricUnknown.length===0&&!chosen.has(o.key)&&table.resolveSaved(o.key,h.type).status==='matched');
  if(options.length){const card=pick(options,next);draft.selected[h.id]=card.key;chosen.add(card.key)}
 }
 // Exercise at least one real compatible effect when the exact slot supports it.
 const extraSlot=legal.find(h=>h.part==='main'&&h.index===1);
 if(extraSlot){
  const candidates=table.options.filter(o=>o.rank===1&&o.metricUnknown.length===0&&!chosen.has(o.key)&&table.resolveSaved(o.key,extraSlot.type).status==='matched'&&latestCompatibleDummyAbility(o,table.rules.cardStep,bundle));
  if(candidates.length)draft.selected[extraSlot.id]=pick(candidates,next).key;
 }
 const selectedRole=talents.jobs.find(t=>t.job===job.id);
 let packedTalent='';
 if(selectedRole){
  const nodes=talentList(selectedRole).filter(n=>checkBuild(selectedRole,{[n.id]:1},talentBudget(talents,selectedRole),talents.branchGate)===null);
  if(nodes.length){
   const node=pick(nodes,next);packedTalent=encodeCareer(talents,createCareer(talents,selectedRole,{[node.id]:1}));
   assert.equal(decodeCareer(talents,packedTalent).error,null,job.id+' legal talent');
  }
 }
 const talentEffects=loadoutTalentEffects(talents,job.id,packedTalent);
 assert.equal(talentEffects.error,null,job.id);
 const statPlan=structuredClone(defaultStatPlan);
 statPlan.mode='new';statPlan.baseLevel=99;
 for(const key of attributes)statPlan.planned[key]=1+next(11);
 assert.ok(remainingAttributePoints(statPlan)>=0,job.id);
 const roleFor=(configuration)=>{
 const projection=projectLatestRoleCards(configuration,table,gearItems,stages,gearClass,new Map(),bundle);
 for(const [part,g] of Object.entries(gearChosen)){
  const equipped=projection.resolved.equippedGear.find(e=>e.partKey===part);
  assert.equal(equipped.item.id,g.item.id);assert.ok(equipped.result?.version,job.id+' exact gear version '+part);
 }
 const panel=dummyInputs(projection.resolved,statPlan,talentEffects.totals,job.id,projection.summary.metrics).panel;
 const cardSets=latestRoleSetMembership(snapshot,bundle,table,projection.resolved.slots.map(s=>({...s,key:configuration.selected[s.id]})));
 const readyReasons=[];
 if(!projection.directReady)readyReasons.push('card-static-inputs-unresolved');
 if(projection.resolved.slots.some(slot=>!!configuration.selected[slot.id]&&!slot.current))readyReasons.push('equipped-card-resolution-unresolved');
 if(projection.resolved.equippedGear.some(part=>part.gear?(!part.item||!part.result?.version||part.result.partial):!part.blocked&&(part.scores?.base!==undefined||part.scores?.final!==undefined)))readyReasons.push('gear-flee-source-incomplete');
 const rawGearCardFlee=readyReasons.length?undefined:(projection.resolved.gearTotals.get('flee%')??0)+(projection.summary.metrics.get('flee%')??0);
 const common={job:job.id,panel,slots:projection.resolved.slots,selected:configuration.selected,gearSkillDamage:projection.resolved.gearSkillDamage,talentCatalog:talents,packedTalent,talentEffects,skillCatalog:skills,skillCatalogError:false,snapshot,mechanics:bundle,table,cardSets,directReady:projection.directReady,rawGearCardFlee};
 const state=buildRoleCombatState(common);
 assert.equal(state.job,job.id);assert.equal(state.completeCombatRules,false);
 assert.deepEqual(state.version,{catalog:'0.38.0',catalogCommit:snapshot.commit,skill:'0.28.31',skillSha:skills.source.sha256});
 assert.deepEqual(state.cards.rows.map(r=>[r.slotId,r.cardKey]).sort(),Object.entries(configuration.selected).sort());
 assert.equal(bindFrozenRoleCardSourcesFromTable({...snapshot,version:'0.39.0'},bundle,job.id,state.equipped,table),null);
 const other=skills.jobs.find(j=>j.id!==job.id);
 assert.equal(bindFrozenRoleCardSourcesFromTable(snapshot,bundle,other.id,state.equipped,table),null);
 return {state,common,readyReasons};
 };
 const initial=roleFor(draft);
 return {...initial,main,gearChosen,gearClass,next,packedTalent,draft,roleFor};
}
function timeline(job,f,observe){
 const p=f.state.panel,n=f.next;
 // Explicit normal-hit candidate assumptions, not actual learned or current server receipts.
 const scene={mode:'expedition',primaryBoss:false,targetCount:1+n(3),targetsHit:1,radius:1,duration:8+n(7)};
 scene.targetsHit=scene.targetCount;
 return {scene,build:buildHistoricalRoleCandidateTimeline({catalog:skills,job:job.id,talentCatalog:f.common.talentCatalog,packedTalent:f.packedTalent,gearSkillDamage:f.state.gearSkillDamage,observedLearnedSkillIds:observe,
  scene,panel:{meleeAtk:p.meleeAtk,rangedAtk:p.rangedAtk,matk:p.matk,damageBonus:p.damageBonus,bossElite:p.bossElite,bossUndead:p.bossUndead,areaSkillDmgPct:0,hybridDmgPct:0},
  timing:{hastePct:Math.max(0,p.haste),dex:p.stats.dex,castHasteRatio:0,projectileSpeedMultiplier:1},advanced:false,initialRollingStacks:0,crossSkillTieOrder:'rolling-first',timingEffects:'not-verified'})};
}
let simulations=0,lastLedger=null;
const session=createRoleBattleSession((...args)=>{simulations++;lastLedger=calculateBoundRoleBattle(...args);return lastLedger});
let last=null;
const results=[];
for(const [i,job] of skills.jobs.entries()){
 test('public seeded role '+job.id,()=>{
  const f=fixture(job,i);
  // Full archive owner's skill capability coverage uses explicit hypothetical learning;
  // random actual-state candidate uses only a subset of unblocked lineage skills.
  const all=timeline(job,{...f,packedTalent:'',common:{...f.common,talentCatalog:null}},job.skills);
  assert.ok(all.build,job.id+' owner skill inventory');
  const owner=all.build.skills.filter(s=>job.skills.includes(s.skillId));
  assert.equal(owner.length,job.skills.length);
  const observed=f.state.skills.rows.filter(s=>!s.blocked&&s.skill&&f.next(2)===0).map(s=>s.id);
  const encounter={scene:{mode:'expedition',primaryBoss:false,targetCount:1+f.next(3),targetsHit:1,radius:1,duration:8+f.next(7)},observedLearnedSkillIds:observed,advanced:false,initialRollingStacks:0,crossSkillTieOrder:'rolling-first'};
  encounter.scene.targetsHit=encounter.scene.targetCount;
  const role=f.state, roleFingerprint=JSON.stringify(role);
  const prepared=prepareRoleBattleCandidateInput(role,encounter);
  // Do not supply manufactured readiness or patch a missing panel from another role.
  const blockers=[...f.readyReasons];
  if(!role.directReady)blockers.push('role.directReady=false');
  if(role.rawGearCardFlee===null)blockers.push('rawGearCardFlee=null');
  if(!(role.panel.hp>0))blockers.push('panel.hp-unavailable');
  const counts={};for(const s of owner)counts[s.status]=(counts[s.status]??0)+1;
  const receipt={job:job.id,skillCount:owner.length,...counts,gearId:f.main.item.id,equipment:Object.values(f.gearChosen).map(g=>g.item.id),cardCount:role.equipped.length,
    talent:!!f.packedTalent,learnedScenarioCount:observed.length,completeCurrent:false,readinessBlockers:blockers};
  assert.equal(prepareRoleBattleCandidateInput({...role,directReady:false},encounter),null);
  assert.equal(prepareRoleBattleCandidateInput({...role,version:{...role.version,catalog:'0.39.0'}},encounter),null);
  assert.equal(prepareRoleBattleCandidateInput({...role,version:{...role.version,skill:'0.38.0'}},encounter),null);
  assert.equal(prepareRoleBattleCandidateInput({...role,rawGearCardFlee:null},encounter),null);
  assert.equal(prepareRoleBattleCandidateInput({...role,job:skills.jobs.find(j=>j.id!==role.job).id},encounter),null,'mismatched job and skill linkage');
  if(blockers.length){assert.equal(prepared,null,job.id+' unresolved role must not enter worker');results.push({...receipt,bridged:false,events:0,rows:0});return;}
  assert.ok(prepared,job.id+' role-state bridge');
  assert.equal(prepared.native.learningSource,'upstream-role-state');
  assert.equal(prepared.complete,false);assert.equal(prepared.native.completeConfiguration,false);
  assert.equal(prepared.native.canReplayAsCompleteGame,false);
  const {input}=prepared;
  const inputScene=input.scene;
  assert.equal(inputScene.playerMaxHp,role.panel.hp);assert.equal(inputScene.rawGearCardFlee,role.rawGearCardFlee);
  assert.equal(inputScene.dotBonus,role.panel.dot);assert.equal(inputScene.critMultiplier,role.panel.critMult);
  assert.deepEqual(inputScene.catalogIds,role.cards.catalogIds);assert.deepEqual(inputScene.abilities,role.cards.abilities);
  assert.deepEqual(inputScene.events,prepared.native.events);assert.equal(input.coverage.completeConfiguration,false);
  assert.equal(JSON.stringify(role),roleFingerprint,'bridge must not rewrite role');
  for(const binding of role.cards.effectBindings){
   const strongest=binding.selected[0],slot=role.slots.find(s=>s.id===strongest.slotId);
   assert.equal(input.candidateLabels.cards[binding.effectId]?.label,slot.current.card.name);
  }
  for(const skill of role.skills.rows)assert.equal(input.candidateLabels.skills[skill.id],skill.skill?.name??skill.id);
  // Talent/sets are coverage only, not standalone invented damage leaves.
  assert.deepEqual(input.externalTalentLeaves,[]);
  const linked=new Set(role.skills.rows.map(s=>s.id));
  assert.ok(inputScene.events.every(e=>linked.has(e.skillId)),'only role-linked skills');
  const t={build:prepared.native};
  const allowed=new Set(f.state.cards.effectBindings.map(b=>b.effectId));
  const beforeCalculation=simulations;
  const reply=session.handle({kind:'calculate',requestId:job.id,input});
  const afterCalculation=simulations;
  assert.equal(afterCalculation-beforeCalculation,last?.calculationId===reply.calculationId?0:1,'one calculation for changed encounter');
  assert.equal(reply.kind,'calculated',job.id+' worker error: '+reply.reason);
  const ledger=lastLedger;assert.ok(ledger,'actual worker execution receipt');
  const events=ledger.ledger.events.filter(e=>e.role==='damage');
  for(const e of events){
   assert.ok(allowedEffect(e.effectId,allowed),job.id+' un-equipped effect '+e.effectId);
   if(e.formula){assert.ok(e.formula.trace);close(e.formula.value,e.amount,job.id+' formula amount')}
  }
  close(ledger.all.knownDamage,events.reduce((n,e)=>n+(e.amount??0),0),job.id+' event sum');
  close(ledger.main.knownDamage,events.filter(e=>e.targetId===ledger.ledger.mainTargetId).reduce((n,e)=>n+(e.amount??0),0),job.id+' primary sum');
  for(const report of [reply.all,reply.main]){
   assert.equal(report.complete,false);assert.equal(report.damage,null);assert.equal(report.dps,null);
   assert.ok(report.rows.every(r=>r.percentage===null),'no made-up % on partial totals');
   close(report.rows.reduce((n,r)=>n+r.knownDamage,0),report.knownDamage,job.id+' row sum');
   assert.ok(report.rows.every((r,j)=>j===0||report.rows[j-1].knownDamage>=r.knownDamage));
   for(const r of report.rows){
    assert.equal(r.detail.events,undefined);
    const skillLabel=input.candidateLabels.skills[r.skillId];
    const cardLabel=r.effectId===null?null:input.candidateLabels.cards[r.effectId];
    if(skillLabel&&(r.effectId===null||cardLabel))assert.equal(r.label,cardLabel?skillLabel+' × '+cardLabel.label:skillLabel);
    else assert.equal(r.label,null,'unbound source must not acquire a guessed name');
    const expanded=[];
    for(let offset=0;offset<r.detail.hitCount;offset+=20){
     const detail=session.handle({kind:'details',requestId:'page',calculationId:reply.calculationId,scope:report.scope,sourceKey:r.key,offset,limit:20});
     assert.equal(detail.kind,'details');expanded.push(...detail.events);
    }
    assert.equal(expanded.length,r.detail.hitCount);assert.equal(new Set(expanded.map(e=>e.id)).size,expanded.length);
    close(expanded.reduce((n,e)=>n+(e.amount??0),0),r.knownDamage,job.id+' detail sum');
    assert.ok(expanded.every(e=>e.skillId===r.skillId&&e.effectId===r.effectId),'source pages do not mix');
   }
  }
  assert.equal(session.handle({kind:'calculate',requestId:'repeat',input:structuredClone(input)}).calculationId,reply.calculationId,'same input does not recalculate');
  if(last&&last.calculationId!==reply.calculationId&&last.all.rows.length)
   assert.equal(session.handle({kind:'details',requestId:'old',calculationId:last.calculationId,scope:'all',sourceKey:last.all.rows[0].key,offset:0,limit:20}).kind,'error','stale role rejected');
  assert.equal(simulations,afterCalculation,'sorting, scope, details and repeat input do not recalculate');
  // Explicit equipment change: resolve new state once, then pass ONLY that
  // upstream state to bridge. No local copy of panel/skill formulas.
  const cleared=f.roleFor({...f.draft,selected:{}});
  const removed=prepareRoleBattleCandidateInput(cleared.state,encounter);
  assert.equal(cleared.state.equipped.length,0);
  assert.equal(cleared.state.cards.rows.length,0);
  assert.equal(JSON.stringify(role),roleFingerprint,'previous role immutable after card removal');
  assert.ok(removed,job.id+' cleared role bridge');
  assert.deepEqual(removed.input.scene.catalogIds,[]);assert.deepEqual(removed.input.scene.abilities,[]);
  assert.deepEqual(removed.input.candidateLabels.cards,{});
  const clean=session.handle({kind:'calculate',requestId:job.id+'-clear',input:removed.input});
  assert.equal(clean.kind,'calculated',clean.reason);assert.notEqual(clean.calculationId,reply.calculationId);
  assert.ok(clean.all.rows.every(r=>r.effectId===null),'removed cards cannot contribute damage');
  if(reply.all.rows.length)assert.equal(session.handle({kind:'details',requestId:'stale-card',calculationId:reply.calculationId,scope:'all',sourceKey:reply.all.rows[0].key,offset:0,limit:20}).kind,'error');
  last=clean;
  results.push({...receipt,bridged:true,compatibleEffectCount:allowed.size,rows:reply.all.rows.length,unlabeledSources:reply.all.rows.filter(r=>r.label===null).map(r=>({skillId:r.skillId,effectId:r.effectId})),events:events.length,formulaMissing:events.filter(e=>!e.formula?.trace).length,
   blockers:t.build.blockers,incompleteOwner:owner.filter(s=>s.status==='candidate-incomplete').map(s=>({skill:s.skillId,reason:s.reason})),
   noEventReasons:events.length?[]:t.build.skills.filter(s=>observed.includes(s.skillId)).map(s=>({skill:s.skillId,status:s.status,reason:s.reason})),
   missingFormulaSources:[...new Set(events.filter(e=>!e.formula?.trace).map(e=>battleSourceKey(e)))]});
 });
}
test('coverage receipt: all forty professions, always incomplete current model',()=>{
 assert.equal(results.length,40);assert.equal(results.reduce((n,r)=>n+r.skillCount,0),246);
 assert.ok(results.every(r=>r.bridged||r.readinessBlockers.length>0),'account for every blocked role');
 console.log('RC42_BRIDGE_AUDIT_JSON '+JSON.stringify({seed:SEED,rows:results}));
});
test('closed synthetic report only: percentages sum, formula amounts match, cross-version fails',()=>{
 const events=[],sources=[],duration=10,next=rng(SEED),version='test-fixture-not-game';
 for(let k=0;k<12;k++){
  const skillId='fixture-skill:'+k%3,effectId='fixture-effect:'+k,id='fixture-event:'+k,amount=1+next(500);
  events.push({id,skillId,effectId,versionId:version,time:k/2,targetId:'target:'+k%2,role:'damage',amount,formula:{versionId:version,unit:'damage',status:'known',value:amount,trace:{expression:'{value}',inputs:{value:amount},inputUnits:{value:'damage'}}},evidence:{reference:'synthetic accounting only',sourceVersion:version,confidence:'estimated',scope:'fixture'},reason:'fixture'});
  sources.push({skillId,effectId,label:'fixture',triggerCondition:'fixture',reason:'fixture',status:'triggered',activationByDamageEvent:{[id]:'activation:'+id}});
 }
 const ledger=createDamageLedger(version,duration,'target:0',events),coverage={required:sources.map(row),sources,completeConfiguration:true};
 for(const scope of ['all','main']){
  const report=fullRoleBattleReport(ledger,coverage,scope);assert.equal(report.complete,true);
  close(report.rows.reduce((n,r)=>n+r.percentage,0),100,'complete %');
  close(report.rows.reduce((n,r)=>n+r.damage,0),report.damage,'complete row total');
 }
 assert.throws(()=>createDamageLedger(version,duration,'target:0',[{...events[0],versionId:'other'}]),/Mixed rules versions/);
});
