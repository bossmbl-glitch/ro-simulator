/** Additional direct-evaluation-only candidate checkpoints. Never create hit,
 * proc, damage, skill, RNG, cooldown, or counter-reset events. */
import type {DamageEvent} from './damage-event-ledger.ts';
import {resolveEffectV3Card,type EffectV3Card,type EffectV3CardInput} from './effect-v3-event-contract.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import raw from './data/hans-card-abilities.json' with {type:'json'};
export const EFFECT_V3_AUTO_MORE_IDS=[4367,300272,300148,4305,4318] as const;
type Mechanic='falcon'|'judgment'|'tidal';
export type AutomaticMoreDetail=
 | {kind:'first-counter-candidate';mechanic:Mechanic;directCount:number;threshold:number;thresholdSource:'registry'|'exact-set-registry'|'display-crosschecked';conditional:true;candidateEffectOnly:true;relatedPartner?:EffectV3Card;distanceCap?:{value:number;source:'max'|'setMax'};falconHitOverload?:{stacks:1;targetPartner:{catalogId:number;level:number;slotId:string};status:'rule-only'}}
 | {kind:'roll-required-candidate';mechanic:'explosion'|'freeze';chance:number;targetId:string;targetKind:'primary-boss'|'primary-nonboss'|'unknown';requiresRoll:true;eligibilityConfirmed:false;readinessConfirmed:false;conditional:true;candidateEffectOnly:true}
 | {kind:'note';reason:string};
type AutomaticMoreRow={time:number;sourceEventId:string|null;status:'conditional-reference'|'excluded'|'unknown';detail:AutomaticMoreDetail};
type Input=Readonly<{source:EffectV3Card;cards:readonly EffectV3CardInput[];cardStep:number;direct:readonly DamageEvent[];complete:boolean;mainTargetId:string;primaryBoss:boolean}>;
const canonical=(id:number,step:number)=>HERO_BASE_CARD[id%step]??id%step;
export function automaticMoreReference({source,cards,cardStep,direct,complete,mainTargetId,primaryBoss}:Input):readonly AutomaticMoreRow[]{
 const id=source.canonicalId,p=source.params,rows:AutomaticMoreRow[]=[];
 const note=(reason:string,status:AutomaticMoreRow['status']='unknown')=>rows.push({time:0,sourceEventId:null,status,detail:{kind:'note',reason}});
 if(!EFFECT_V3_AUTO_MORE_IDS.some(x=>x===id))return rows;
 // Only receive the verified stream from the current V2 adapter.
 if(!complete){note('Incomplete positive direct stream; no first checkpoint or roll-candidate inferred.');return rows;}
 if(id===4367||id===300272||id===300148){
  let threshold=p.n,thresholdSource:Extract<AutomaticMoreDetail,{kind:'first-counter-candidate'}>['thresholdSource']='registry';
  let relatedPartner:EffectV3Card|undefined;
  if(id===4367){
   const possible=cards.filter(c=>canonical(c.catalogId,cardStep)===4365);
   if(possible.length){
    const exact=possible.length===1&&possible[0].catalogId===4365?resolveEffectV3Card(possible[0],cardStep):null;
    if(!exact||exact.registryId!==4365||exact.canonicalId!==4365){note('Exact Magic Bow partner variant or duplicate membership unresolved; neither base nor set threshold inferred.');return rows;}
    threshold=p.setN;thresholdSource='exact-set-registry';relatedPartner=exact;
   }
  }else if(id===300148){
   const found=source.description.match(/每 ([0-9]+) 擊 ([0-9]+) 隻各 ([0-9.]+) 倍，×（1＋範圍×([0-9.]+)）/);
   const meta=raw['300148'].mechanic.trigger;
   if(!found||meta.mode!=='hit'||Number(found[1])!==meta.n||Number(found[2])!==meta.max){note('Tidal displayed count and registered hit threshold could not be crosschecked.');return rows;}
   threshold=meta.n;thresholdSource='display-crosschecked';
  }
  if(!Number.isSafeInteger(threshold)||threshold<=0){note('Exact counter threshold unavailable.');return rows;}
  const first=direct[threshold-1];
  if(first){
   const mechanic:Mechanic=id===4367?'falcon':id===300272?'judgment':'tidal';
   rows.push({time:first.time,sourceEventId:first.id,status:'conditional-reference',detail:{kind:'first-counter-candidate',mechanic,directCount:threshold,threshold,thresholdSource,conditional:true,candidateEffectOnly:true,...(relatedPartner?{relatedPartner}:{}) ,...(id===4367?{distanceCap:{value:relatedPartner?p.setMax:p.max,source:relatedPartner?'setMax' as const:'max' as const},...(relatedPartner?{falconHitOverload:{stacks:1 as const,targetPartner:{catalogId:relatedPartner.catalogId,level:relatedPartner.level,slotId:relatedPartner.slotId},status:'rule-only' as const}}:{})}:{})}});
  }else note('Complete direct model stream does not reach the first conditional threshold; no game activation/exclusion inferred.');
  note('First direct-only count candidate assumes count zero and qualifying direct evaluations. Actual eligibility, phase, reset, effect basis and target selection remain unknown. No additional cycles or DPS inferred.');
 }else{
  const chance=p.chance;
  if(!Number.isFinite(chance)||chance<0||chance>1){note('Exact registered chance unavailable.');return rows;}
  // Freeze cannot apply to a known boss. Secondary target class unknown.
  const first=direct.find(e=>id!==4318||!primaryBoss||e.targetId!==mainTargetId);
  if(!first){
   if(id===4318&&primaryBoss&&direct.length)note('All captured target-hit evaluations are on the explicitly boss-labelled primary. Freeze requires nonboss; no roll candidate inferred.','excluded');
   else note('No captured positive direct evaluation to identify as an RNG-condition candidate.');
   return rows;
  }
  const targetKind=first.targetId===mainTargetId?(primaryBoss?'primary-boss':'primary-nonboss'):'unknown';
  rows.push({time:first.time,sourceEventId:first.id,status:'conditional-reference',detail:{kind:'roll-required-candidate',mechanic:id===4305?'explosion':'freeze',chance,targetId:first.targetId,targetKind,requiresRoll:true,eligibilityConfirmed:false,readinessConfirmed:false,conditional:true,candidateEffectOnly:true}});
  note(id===4305?'First direct-evaluation candidate only; chance is the registered parameter, not independently crosschecked or runtime measured. Source does not provide eligible-hit readiness or an RNG result, actual effect/targets/basis unresolved. No later cooldown state inferred.':'First direct-evaluation candidate only; actual nonboss target, eligible hit, prior frozen state and RNG result not established. No freeze or damage inferred.');
 }
 return rows;
}
