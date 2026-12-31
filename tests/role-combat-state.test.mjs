import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryCatalogBundle,frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {createLatestRoleCardOptions} from '../src/latest-role-card-options.ts';
import {projectLatestRoleCards} from '../src/latest-role-card-integration.ts';
import {dummyInputs} from '../src/weapon-plans.ts';
import {defaultStatPlan} from '../src/loadout-attributes.ts';
import {loadoutTalentEffects} from '../src/loadout-talents.ts';
import {buildRoleCombatState} from '../src/role-combat-state.ts';
import skills from '../public/data/skills.json' with {type:'json'};
const snap=frozenJerryReference(index),read=k=>JSON.parse(gunzipSync(readFileSync('public/data/game-releases/'+snap.packs[k].file)));
const bundle=frozenJerryCatalogBundle(snap,read('catalog'),read('mechanics'));
const job='guillotine_cross',table=createLatestRoleCardOptions(snap,bundle,job),card=table.options.find(c=>c.card.equipSlot==='weapon'&&c.effectStatus==='pending-runtime'&&c.rank===6);
const talentEffects=loadoutTalentEffects(null,job,'');
const draft={off:'weapon',extra:{},selected:{'main:0':card.key},locked:{},required:{}};
const make=d=>{const p=projectLatestRoleCards(d,table,new Map(),new Map(),'melee');
 const panel=dummyInputs(p.resolved,defaultStatPlan,talentEffects.totals,job,p.summary.metrics).panel;
 return buildRoleCombatState({job,panel,slots:p.resolved.slots,selected:d.selected,gearSkillDamage:p.resolved.gearSkillDamage,talentCatalog:null,packedTalent:'',talentEffects,skillCatalog:skills,skillCatalogError:false,snapshot:snap,mechanics:bundle,table,directReady:p.directReady});};
test('one current character snapshot owns the role panel, learned skills, and actual equipped cards; version sources remain distinct',()=>{
 const state=make(draft);assert.equal(state.equipped.length,1);assert.equal(state.cards.rows.length,1);assert.equal(state.cards.rows[0].cardKey,card.key);
 assert.ok(state.skills.rows.some(r=>r.id==='rolling_cutter'));assert.equal(state.version.catalog,'0.38.0');assert.equal(state.version.skill,'0.28.31');
 assert.equal(state.completeCombatRules,false);
 const cleared=make({...draft,selected:{}});assert.equal(cleared.cards.rows.length,0);assert.equal(cleared.equipped.length,0);
 assert.equal(state.cards.rows.length,1,'prior snapshot preserved on scheme changes');
});

test('candidate bridge consumes the exact role snapshot, rejects unresolved gear and never advertises current total',async()=>{
 const {prepareRoleBattleCandidateInput}=await import('../src/role-battle-candidate-input.ts');
 const {createRoleBattleSession}=await import('../src/role-battle-worker-contract.ts');
 const state=make(draft);
 const encounter={scene:{mode:'expedition',primaryBoss:false,targetCount:2,targetsHit:2,radius:1,duration:8},observedLearnedSkillIds:['rolling_cutter'],initialRollingStacks:0,crossSkillTieOrder:'rolling-first',advanced:false};
 assert.equal(prepareRoleBattleCandidateInput(state,encounter),null,'unresolved gear/card flee input rejected');
 // Synthetic exact input receipt; never represent these values as a current game character.
 const ready={...state,directReady:true,rawGearCardFlee:0,panel:{...state.panel,hp:1000,meleeAtk:100}};
 const candidate=prepareRoleBattleCandidateInput(ready,encounter);
 assert.ok(candidate);assert.equal(candidate.complete,false);
 assert.deepEqual(candidate.input.scene.catalogIds,state.cards.catalogIds);
 assert.deepEqual(candidate.input.scene.abilities,state.cards.abilities);
 assert.equal(candidate.input.scene.playerMaxHp,1000);
 assert.ok(candidate.native.events.some(e=>e.kind==='contact'&&e.skillId==='rolling_cutter'));
 const session=createRoleBattleSession();
 const summary=session.handle({kind:'calculate',requestId:'candidate',input:candidate.input});
 assert.equal(summary.kind,'calculated',summary.reason);
 assert.equal(summary.all.complete,false);assert.equal(summary.all.damage,null);
 assert.ok(summary.all.rows.find(r=>r.skillId==='rolling_cutter'&&r.effectId===null)?.label);
 assert.ok(summary.all.rows.every(r=>r.percentage===null));
 assert.equal(prepareRoleBattleCandidateInput({...ready,version:{...ready.version,skill:'0.39.0'}},encounter),null);
});
