import type {RoleCombatState} from './role-combat-state.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
import {buildHistoricalRoleCandidateTimeline} from './historical-role-candidate-timeline.ts';
import {HISTORICAL_NATIVE_ROLE_SOURCE} from './historical-native-source.ts';
import {JERRY_REFERENCE_CHECKPOINT} from './jerry-reference-checkpoint.ts';
import type {RoleBattleInput,CandidateSourceLabels} from './role-battle-worker-contract.ts';
import type {BattleSourceEvidence,FullRoleCoverage} from './full-role-battle-report.ts';
import type {EffectOutcome} from './damage-event-ledger.ts';
import {roleTalentSetBattleCoverage} from './role-talent-set-battle-coverage.ts';
import {sharedEquippedCardDTO} from './shared-current-card-source-binding.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
/** Internal historical model only. Explicit encounter assumptions are not
 * role attributes and are never persisted into equipment or talent data. */
export type CandidateEncounter=Readonly<{
 scene:SharedDummyScene;observedLearnedSkillIds:readonly string[];
 initialRollingStacks:number|null;crossSkillTieOrder:'rolling-first'|'ripper-first'|null;
 advanced:boolean;
}>;
export function prepareRoleBattleCandidateInput(role:RoleCombatState,encounter:CandidateEncounter){
 if(!role.directReady||!role.cards||!role.skills||!role.skillCatalog||role.version.catalog!==JERRY_REFERENCE_CHECKPOINT.version||
  role.version.skill!==HISTORICAL_NATIVE_ROLE_SOURCE.version||role.version.skillSha!==HISTORICAL_NATIVE_ROLE_SOURCE.soulSha||role.rawGearCardFlee===null)return null;
 const p=role.panel;if(!(p.hp&&p.hp>0)||role.rawGearCardFlee<0)return null;
 // Historical ordinary-hit candidate isolates the static panel. Unknown
 // dynamic haste/crit/skill conditions are not assumed as actual game rules.
 const native=buildHistoricalRoleCandidateTimeline({job:role.job,catalog:role.skillCatalog,talentCatalog:null,packedTalent:'',gearSkillDamage:[],
  observedLearnedSkillIds:encounter.observedLearnedSkillIds,modelBasicSkillIds:role.modelBasicSkillIds,skillLinkage:{job:role.job,sourceVersion:role.version.skill,sourceSha:role.version.skillSha,linkage:role.skills},
  scene:encounter.scene,panel:{meleeAtk:p.meleeAtk,rangedAtk:p.rangedAtk,matk:p.matk,damageBonus:p.damageBonus,bossElite:p.bossElite,bossUndead:p.bossUndead,areaSkillDmgPct:0,hybridDmgPct:0},
  timing:{hastePct:p.haste,dex:p.stats.dex,castHasteRatio:0,projectileSpeedMultiplier:1},advanced:encounter.advanced,initialRollingStacks:encounter.initialRollingStacks,
  crossSkillTieOrder:encounter.crossSkillTieOrder,timingEffects:'not-verified'});
 if(!native)return null;
 const talentSet=roleTalentSetBattleCoverage(role,native.activeSkillIds);
 const skillLabels=Object.fromEntries(role.skills.rows.map(s=>[s.id,s.skill?.name??s.id]));
 const labels:CandidateSourceLabels={skills:{...skillLabels,basic_attack:'普通攻擊','role:timed-card':'定時／獨立卡片'},cards:{}};
 for(const binding of role.cards.effectBindings){
  const strongest=binding.selected[0],slot=role.slots.find(s=>s.id===strongest?.slotId);
  if(!slot?.current)continue;
  const row=role.cards.rows.find(r=>r.slotId===slot.id);
  const label=slot.current.card.name,trigger=row&&'description'in row&&row.description?row.description:'已裝備圖鑑卡片；完整觸發時序待核';
  labels.cards[binding.effectId]={label,trigger};
  if(binding.effectId==='card:4487')labels.cards[binding.effectId+':burn']={label:label+'（燃燒）',trigger};
 }
 for(const row of role.cards.rows){
  if(row.catalogId===null||row.status==='static-only')continue;
  const id='card:'+(HERO_BASE_CARD[row.catalogId]??row.catalogId),slot=role.slots.find(s=>s.id===row.slotId);
  if(slot?.current&&!labels.cards[id])labels.cards[id]={label:slot.current.card.name,trigger:'description'in row&&row.description?row.description:'已裝備圖鑑卡片，條件未完成'};
 }
 const required:FullRoleCoverage['required']=native.skills.filter(s=>s.status!=='not-selected'&&s.status!=='non-damage-reference').map(s=>({skillId:s.skillId,effectId:null}));
 const sources:BattleSourceEvidence[]=required.map(s=>({...s,label:skillLabels[s.skillId]??(s.skillId==='basic_attack'?'普通攻擊':s.skillId),triggerCondition:'角色已選或學習狀態待核',status:'unknown',reason:'歷史候選，未核對現行傷害'}));
 const resolvedNewEffects=role.newCardSources?.effects??[];
 const coveredNewIds=new Set(resolvedNewEffects.map(e=>e.effectId));
 const effects:EffectOutcome[]=[{effectId:'role:source-parity',status:'unknown',reason:'0.28.31 歷史技能、0.38 圖鑑參數不是完整現行伺服器'},
  ...native.blockers.map((b,i)=>({effectId:'role:blocker:'+i,status:'unknown' as const,reason:b})),
  ...role.cards.rows.filter(r=>r.status!=='compatible-v2'&&r.status!=='static-only'&&!coveredNewIds.has('card:'+r.catalogId)).map((r,i)=>({effectId:'role:card-gap:'+i,status:'unknown' as const,reason:'已裝卡片特效未完成：'+(role.slots.find(s=>s.id===r.slotId)?.current?.card.name??r.slotId)})),
  ...resolvedNewEffects,...talentSet.effects];
 const anomaly=role.anomalyRules?.rules.length?{rules:role.anomalyRules,initial:{time:0,hp:p.hp,maxHp:p.hp,hpBonusPercent:p.hpBonus,freshEncounter:true,mode:'ordinary' as const},receipts:[]}:undefined;
 const input:RoleBattleInput={...(anomaly?{anomaly}:{}),boundCards:sharedEquippedCardDTO(role.cards),cardReceipts:[],scene:{basis:native.basis,modelVersion:native.modelVersion,events:native.events,duration:encounter.scene.duration,targetCount:encounter.scene.targetCount,
  radius:encounter.scene.radius,primaryBoss:encounter.scene.primaryBoss,playerHp:100,primaryHp:100,hurtGap:0,incomingDamage:0,crit:0,critMultiplier:p.critMult,dotBonus:p.dot,
  hpBonus:Math.max(0,p.hpBonus-p.vitHpBonus),burnMultiplier:1,rawGearCardFlee:role.rawGearCardFlee,playerMaxHp:p.hp,
  catalogIds:role.cards.catalogIds,abilities:role.cards.abilities},effects,externalTalentLeaves:talentSet.externalTalentLeaves,coverage:{required:[...required,...talentSet.coverage.required],sources:[...sources,...talentSet.coverage.sources],completeConfiguration:false},candidateLabels:labels};
 return {input,native,complete:false as const};
}
