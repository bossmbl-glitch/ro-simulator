import {createRoot} from 'react-dom/client';
import {useMemo,useState} from 'react';
import LoadoutTrainingDummy from '../../src/LoadoutTrainingDummy';
import {loadReleaseIndex,loadReleasePack} from '../../src/game-release-data';
import {frozenJerryReference,frozenJerryCatalogBundle} from '../../src/jerry-reference-checkpoint';
import {createLatestRoleCardOptions} from '../../src/latest-role-card-options';
import {projectLatestRoleCards} from '../../src/latest-role-card-integration';
import {dummyInputs} from '../../src/weapon-plans';
import {defaultStatPlan} from '../../src/loadout-attributes';
import {loadoutTalentEffects} from '../../src/loadout-talents';
import {buildRoleCombatState} from '../../src/role-combat-state';
import {createCareer,encodeCareer} from '../../src/talents';
import {latestRoleSetMembership} from '../../src/latest-role-set-membership';
import {latestCompatibleDummyAbility} from '../../src/latest-compatible-dummy-ability';
import {loadoutGearVersions} from '../../src/loadout-equipment';
import {equipmentUsableBy} from '../../src/weapon-filters';
import {gearVersionKey} from '../../src/equipment-difficulty';
import type {SkillCatalog} from '../../src/skills';
import type {TalentCatalog} from '../../src/talents';
import type {Catalog} from '../../src/types';
import '../../src/styles.css';
import '../../src/card-loadout.css';
import '../../src/wiki-theme.css';
import '../../src/dark.css';
import '../../src/jerry-light.css';
import '../../src/jerry-semantic-theme.css';

document.documentElement.dataset.jerryTheme='dusk';
const root=createRoot(document.getElementById('root')!);
const snapshot=frozenJerryReference(await loadReleaseIndex())!;
const [archive,mechanics,skills,talents]=await Promise.all([loadReleasePack(snapshot,'catalog'),loadReleasePack(snapshot,'mechanics'),fetch('/data/skills.json').then(r=>r.json()) as Promise<SkillCatalog>,fetch('/data/talents.json').then(r=>r.json()) as Promise<TalentCatalog>]);
const bundle=frozenJerryCatalogBundle(snapshot,archive,mechanics)!;
const catalog=archive['public/data/catalog.json'] as Catalog,job='guillotine_cross';
const table=createLatestRoleCardOptions(snapshot,bundle,job);
if(table.status!=='ready')throw Error('fixture source unavailable');
const gearItems=new Map(catalog.items.map(item=>[item.id,item])),stages=new Map(catalog.stages.map(stage=>[stage.id,stage]));
const main=catalog.items.flatMap(item=>item.slot==='weapon'&&equipmentUsableBy(item,job)?loadoutGearVersions(item,stages,bundle,[]).filter(v=>!v.raid&&!v.enhanced&&!v.t11&&!v.observedT11&&v.tier<=8).slice(0,1).map(version=>({item,version})):[])[0];
if(!main)throw Error('fixture gear unavailable');
const card=table.options.find(option=>option.rank===1&&option.metricUnknown.length===0&&table.resolveSaved(option.key,'weapon').status==='matched'&&latestCompatibleDummyAbility(option,table.rules.cardStep,bundle));
if(!card)throw Error('fixture card unavailable');
const career=talents.jobs.find(j=>j.job===job)!;
const packed=encodeCareer(talents,createCareer(talents,career,{'guillotine_cross.0.s1':1}));
const talentEffects=loadoutTalentEffects(talents,job,packed);
const statPlan={...structuredClone(defaultStatPlan),mode:'new' as const,baseLevel:99};
function Fixture(){
 const [equipped,setEquipped]=useState(true);
 const [ready,setReady]=useState(true);
 const [learned,setLearned]=useState(true);
 const model=useMemo(()=>{
  const selected=equipped?{'main:0':card.key}:{};
  const draft={off:'shield' as const,extra:{},selected,locked:{},required:{},gearLoadout:{main:{itemId:main.item.id,version:gearVersionKey(main.version),quality:4,refine:0,stars:0,affixes:[]}}};
  const projection=projectLatestRoleCards(draft,table,gearItems,stages,'melee',new Map(),bundle);
  const actualPacked=learned?packed:'';
  const effects=learned?talentEffects:loadoutTalentEffects(talents,job,actualPacked);
  const {panel,skillBonus}=dummyInputs(projection.resolved,statPlan,effects.totals,job,projection.summary.metrics);
  const cardSets=latestRoleSetMembership(snapshot,bundle,table,projection.resolved.slots.map(s=>({...s,key:selected[s.id as keyof typeof selected]})));
  const role=buildRoleCombatState({job,panel,slots:projection.resolved.slots,selected,gearSkillDamage:projection.resolved.gearSkillDamage,skillCatalog:skills,talentCatalog:talents,packedTalent:actualPacked,talentEffects:effects,skillCatalogError:false,snapshot,mechanics:bundle,table,cardSets,directReady:ready&&projection.directReady,rawGearCardFlee:(projection.resolved.gearTotals.get('flee%')??0)+(projection.summary.metrics.get('flee%')??0)});
  return {role,panel,skillBonus,effects,actualPacked,cardSets,selected,slots:projection.resolved.slots,gearSkillDamage:projection.resolved.gearSkillDamage};
 },[equipped,ready,learned]);
 return <div style={{maxWidth:1160,margin:'0 auto',padding:8}}>
  <div aria-label="合成測試角色控制" style={{display:'flex',flexWrap:'wrap',gap:4}}><button onClick={()=>setEquipped(e=>!e)}>切換測試卡片</button><button onClick={()=>setReady(r=>!r)}>切換測試資料完整性</button><button onClick={()=>setLearned(l=>!l)}>切換測試學習狀態</button></div>
  <LoadoutTrainingDummy combatState={model.role} latestMechanics={bundle} latestCards={catalog.cards} legacyEffectsAllowed={false} currentCardSets={model.cardSets} records={{}} previewProfile="synthetic-dev-fixture" job={job} cardStep={table.rules.cardStep} slots={model.slots} options={table.options} panel={model.panel} skillBonus={model.skillBonus} weaponKey="synthetic-main" talentCatalog={talents} packedTalent={model.actualPacked} talentEffects={model.effects} gearSkillDamage={model.gearSkillDamage} talentError="" compareWeapons={()=>[]} panelFor={()=>model.panel} rawGearCardFleeFor={()=>model.role.rawGearCardFlee??0} selected={model.selected as Record<string,string>} ascensionInputKey="synthetic" ascensionPlan={()=>{throw Error('fixture does not run upgrade')}}/>
 </div>;
}
root.render(<Fixture/>);
