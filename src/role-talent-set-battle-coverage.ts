import type {RoleCombatState} from './role-combat-state.ts';
import type {EffectOutcome} from './damage-event-ledger.ts';
import type {BattleSourceEvidence,FullRoleCoverage} from './full-role-battle-report.ts';
import type {ExternalTalentLeaf} from './shared-role-event-ledger.ts';
import {selectedTalentEventReferences} from './selected-talent-event-reference.ts';

/** Downstream, read-only coverage from the single resolved role snapshot.
 * No catalog membership reconstruction, packed talent decoding, stat arithmetic
 * or historical coefficients are allowed in this layer. */
export type RoleTalentSetSnapshot=Pick<RoleCombatState,'talentEffects'|'skills'|'cardSets'|'activeSetGroups'|'version'>;
const talentSource=(id:string)=>'talent:'+id;
const slotSkill='role:talent-events',setSkill='role:set-events';
const keys=(s:BattleSourceEvidence)=>JSON.stringify([s.skillId,s.effectId]);
export function roleTalentSetBattleCoverage(role:RoleTalentSetSnapshot,participatingSkillIds:readonly string[]){
 const eligible=new Set(participatingSkillIds);
 const paths=role.skills?.rows.flatMap(s=>s.paths.map(p=>({...p,skillId:s.id})))??[];
 const conditional=new Map(role.talentEffects.conditional.map(n=>[n.id,n]));
 const appliedByNode=new Map<string,RoleCombatState['talentEffects']['applied']>();
 for(const a of role.talentEffects.applied){const found=appliedByNode.get(a.id)??[];found.push(a);appliedByNode.set(a.id,found);}
 const effects=new Map<string,EffectOutcome>();
 const rows=new Map<string,BattleSourceEvidence>();
 function row(e:BattleSourceEvidence){rows.set(keys(e),e);}
 const unknown=(effectId:string,reason:string)=>effects.set(effectId,{effectId,status:'unknown',reason});
 const selected=new Map([...conditional.keys(),...paths.map(p=>p.nodeId)].map(id=>[id,{conditional:conditional.get(id),paths:paths.filter(p=>p.nodeId===id)}]));
 const staticContributions=[...appliedByNode].map(([id,applied])=>({
  effectId:talentSource(id),applied,alreadyIncluded:true as const,hasConditional:selected.has(id)
 }));
 // Stat/skill modifier already belongs to the upstream panel/linkage.
 // It is not a second independent damage event in the battle report.
 for(const stat of staticContributions){
  if(!stat.hasConditional)effects.set(stat.effectId,{effectId:stat.effectId,status:'support-only',reason:'固定天賦數值已由角色狀態納入；木樁不再加算'});
 }
 // Known event conditions are references, never historical damage inference.
 for(const [id,selection] of selected){
  const effectId=talentSource(id);
  // Only rank paths that are actually selected in the resolved role may
  // participate; a generic conditional might have a known old event reference.
  const fact=selectedTalentEventReferences.find(f=>f.nodeId===id);
  const linked=selection.paths.map(p=>p.skillId).filter(skill=>eligible.has(skill));
  const candidates=fact?.skill?[fact.skill]:fact?.trigger.startsWith('普通攻擊')?['basic_attack']:fact?.nodeId==='thief.2.ambush'?[...eligible]:linked;
  const skillIds=[...new Set(candidates.filter(skill=>eligible.has(skill)))];
  // Unknown conditions cannot be truthfully assigned to arbitrary skills;
  // keep an independent source under the role-level event label.
  const label=selection.conditional?.name??selection.paths[0]?.label??fact?.label??id;
  const trigger=selection.conditional?.summary??selection.paths[0]?.summary??fact?.trigger??'條件待核';
  const reason='已選天賦，當前傷害／觸發機制未核對；固定數值不重複計算';
  if(fact?.skill&&!eligible.has(fact.skill)){
   effects.set(effectId,{effectId,status:'not-triggered',reason:'本次沒有對應技能事件；其他現行機制仍待核'});
   continue;
  }
  unknown(effectId,reason);
  for(const skillId of skillIds.length?skillIds:[slotSkill])row({skillId,effectId,label,triggerCondition:trigger,status:'unknown',reason});
 }
 if(role.talentEffects.error||role.skills?.problem||!role.skills)unknown('role:talent-selection-unresolved',role.talentEffects.error??role.skills?.problem??'角色技能與天賦路徑未核對');
 if(role.cardSets?.status!=='known')unknown('role:set-membership-unresolved','目前精確套裝成員未完整核對');
 for(const group of role.activeSetGroups){
  for(const tier of group.activeTiers){
   const effectId='set:'+group.id+':'+tier,reason='目前角色圖鑑成員與階級已解析；現行獨立傷害／時序尚未核對';
   unknown(effectId,reason);
   row({skillId:setSkill,effectId,label:group.name+'（'+tier+'）',triggerCondition:group.text,status:'unknown',reason});
  }
 }
 const sources=[...rows.values()];
 // No verified shared/current runtime leaf exists yet. Explicit historical
 // isolated adapter remains separate and may not run against this snapshot.
 const externalTalentLeaves:ExternalTalentLeaf[]=[];
 const coverage:FullRoleCoverage={required:sources.map(({skillId,effectId})=>({skillId,effectId})),sources,completeConfiguration:false};
 return {effects:[...effects.values()],coverage,externalTalentLeaves,staticContributions,complete:false as const};
}
