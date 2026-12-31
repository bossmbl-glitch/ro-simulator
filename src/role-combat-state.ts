import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import type {LatestRoleCardOptionsResult} from './latest-role-card-options.ts';
import {prepareFrozenAnomalyActorRules} from './frozen-anomaly-actor.ts';
import {frozenNewCardRoleSources} from './frozen-new-card-coverage.ts';
import {bindFrozenRoleCardSourcesFromTable} from './shared-current-card-source-binding.ts';
import type {FitSlot} from './card-loadout.ts';
import {promotedBasicSkillCandidates} from './job-skill-reference.ts';
import {currentDummySkills} from './current-dummy-skill.ts';
import type {SkillCatalog} from './skills.ts';
import type {TalentCatalog} from './talents.ts';
import type {loadoutTalentEffects} from './loadout-talents.ts';
import type {projectedPanel} from './loadout-attributes.ts';
import type {GearSkillBonus} from './job-skill-bonuses.ts';
import type {latestRoleSetMembership} from './latest-role-set-membership.ts';
type Input={
 job:string;panel:ReturnType<typeof projectedPanel>;slots:readonly FitSlot[];selected:Readonly<Record<string,string|undefined>>;
 gearSkillDamage:readonly GearSkillBonus[];talentCatalog:TalentCatalog|null;packedTalent:string;talentEffects:ReturnType<typeof loadoutTalentEffects>;
 skillCatalog:SkillCatalog|null;skillCatalogError:boolean;snapshot?:GameReleaseSnapshot|null;mechanics?:ReleaseBundle;table?:LatestRoleCardOptionsResult|null;
 cardSets?:ReturnType<typeof latestRoleSetMembership>;directReady:boolean;rawGearCardFlee?:number;
};
/** Role state is the upstream owner of resolved equipment/attributes, learned
 * skill linkage and equipped effect bindings. No scene-specific battle
 * arithmetic or inventory/save mutations are allowed here. */
export function buildRoleCombatState(input:Input){
 const {job,panel,slots,selected,gearSkillDamage,talentCatalog,packedTalent,talentEffects,skillCatalog,skillCatalogError,snapshot,mechanics,table,cardSets}=input;
 const equipped=slots.flatMap(slot=>slot.unopened||!selected[slot.id]?[]:[{slotId:slot.id,slotType:slot.type,cardKey:selected[slot.id]!}]);
 const cards=snapshot&&mechanics&&table?bindFrozenRoleCardSourcesFromTable(snapshot,mechanics,job,equipped,table):null;
 const newCardSources=snapshot&&mechanics&&cards?frozenNewCardRoleSources(snapshot,mechanics,cards.rows):null;
 const anomalyRules=snapshot&&mechanics&&newCardSources?.sources.length?prepareFrozenAnomalyActorRules(snapshot,mechanics,newCardSources.sources,{mode:'ordinary',hpBonusPercent:panel.hpBonus}):null;
 const skills=skillCatalog?currentDummySkills(skillCatalog,job,talentCatalog,packedTalent,{},gearSkillDamage,talentEffects):null;
 const modelBasicSkillIds=skillCatalog&&skills&&!skills.problem?promotedBasicSkillCandidates(skillCatalog,talentCatalog,job,packedTalent):[];
 const activeSetGroups=cardSets?.groups.filter(group=>group.activeTiers.length>0)??[];
 const version={catalog:snapshot?.version??null,catalogCommit:snapshot?.commit??null,skill:skillCatalog?.source?.version??null,skillSha:skillCatalog?.source?.sha256??null};
 return {job,panel,slots,equipped,cards,newCardSources,anomalyRules,skills,modelBasicSkillIds,skillCatalog,skillCatalogError,gearSkillDamage,talentCatalog,packedTalent,talentEffects,cardSets,activeSetGroups,
  version,rawGearCardFlee:typeof input.rawGearCardFlee==='number'&&Number.isFinite(input.rawGearCardFlee)?input.rawGearCardFlee:null,directReady:input.directReady&&!!skills&&!skillCatalogError,completeCombatRules:false as const};
}
export type RoleCombatState=ReturnType<typeof buildRoleCombatState>;
