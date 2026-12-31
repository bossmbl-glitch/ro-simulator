import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import talents from '../public/data/talents.json' with {type:'json'};
process.env.VITE_JERRY_PRIVATE_SITE='1';
const server=await createServer({configFile:false,server:{middlewareMode:true},appType:'custom'});
try{
 const {default:Internal}=await server.ssrLoadModule('/src/InternalRoleBattleCandidate.tsx');
 const {frozenJerryReference,frozenJerryCatalogBundle}=await server.ssrLoadModule('/src/jerry-reference-checkpoint.ts');
 const {createLatestRoleCardOptions}=await server.ssrLoadModule('/src/latest-role-card-options.ts');
 const {projectLatestRoleCards}=await server.ssrLoadModule('/src/latest-role-card-integration.ts');
 const {dummyInputs}=await server.ssrLoadModule('/src/weapon-plans.ts');
 const {defaultStatPlan}=await server.ssrLoadModule('/src/loadout-attributes.ts');
 const {loadoutTalentEffects}=await server.ssrLoadModule('/src/loadout-talents.ts');
 const {buildRoleCombatState}=await server.ssrLoadModule('/src/role-combat-state.ts');
 const {createCareer,encodeCareer}=await server.ssrLoadModule('/src/talents.ts');
 const {latestRoleSetMembership}=await server.ssrLoadModule('/src/latest-role-set-membership.ts');
 const snap=frozenJerryReference(index);
 const read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+snap.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),snap.packs[k].sha256);return JSON.parse(raw)};
 const bundle=frozenJerryCatalogBundle(snap,read('catalog'),read('mechanics')),job='guillotine_cross',table=createLatestRoleCardOptions(snap,bundle,job);
 const packed=encodeCareer(talents,createCareer(talents,talents.jobs.find(j=>j.job===job),{'guillotine_cross.0.s1':1}));
 const scene={mode:'raid',primaryBoss:true,targetCount:3,targetsHit:3,radius:1,duration:10};
 function roleFor(learned=true,ready=true){
  const selection=learned?packed:'',talentEffects=loadoutTalentEffects(talents,job,selection);
  const draft={off:'shield',extra:{},selected:{},locked:{},required:{}};
  const projection=projectLatestRoleCards(draft,table,new Map(),new Map(),'melee');
  const panel=dummyInputs(projection.resolved,defaultStatPlan,talentEffects.totals,job,projection.summary.metrics).panel;
  const cardSets=latestRoleSetMembership(snap,bundle,table,projection.resolved.slots.map(s=>({...s,key:undefined})));
  return buildRoleCombatState({job,panel,slots:projection.resolved.slots,selected:draft.selected,gearSkillDamage:[],talentCatalog:talents,packedTalent:selection,talentEffects,skillCatalog:skills,skillCatalogError:false,snapshot:snap,mechanics:bundle,table,cardSets,directReady:ready&&projection.directReady,rawGearCardFlee:0});
 }
 const markup=(role,environment=scene,available=true)=>renderToStaticMarkup(createElement(Internal,{role,scene:environment,available}));
 assert.match(markup(roleFor()),/正在計算目前角色傷害/);
 assert.match(markup(roleFor()),/非完整實戰 DPS/);
 assert.match(markup(roleFor(false)),/目前沒有可核對的技能命中事件/);
 assert.match(markup(roleFor(true,false)),/暫不計算/);
 assert.match(markup(roleFor(),null),/請核對戰鬥環境設定/);
 assert.match(markup(roleFor(),scene,false),/目前配裝尚無完整可核對資料/);
 assert.match(markup(undefined),/正在核對角色與已選技能/);
 console.log('PASS RC42 real candidate component SSR: valid upstream state, no learned assumption, missing data, invalid scene');
}finally{await server.close()}
