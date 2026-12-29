/** Additional current-only direct-evaluation first-checkpoint references.
 * No actual hit, RNG, effect activation, damage, control, status or reset. */
import type {DamageEvent} from './damage-event-ledger.ts';
import type {EffectV3Card} from './effect-v3-event-contract.ts';
import type {AutomaticMoreDetail} from './effect-v3-automatic-more.ts';
import raw from './data/hans-card-abilities.json' with {type:'json'};

export const EFFECT_V3_AUTO_EXTRA_IDS=[27298,4526,4582,4592,4698,4529] as const;
type ExtraCounter=Omit<Extract<AutomaticMoreDetail,{kind:'first-counter-candidate'}>,'mechanic'>&{
 mechanic:'rock-armor'|'abyssal-surge'|'laughing-quake'|'death-roll'|'drill';
};
type ExtraRoll=Omit<Extract<AutomaticMoreDetail,{kind:'roll-required-candidate'}>,'mechanic'>&{mechanic:'rampage'};
export type AutomaticExtraDetail=ExtraCounter|ExtraRoll|{kind:'note';reason:string};
type Row={time:number;sourceEventId:string|null;status:'conditional-reference'|'unknown';detail:AutomaticExtraDetail};
type Input=Readonly<{source:EffectV3Card;direct:readonly DamageEvent[];complete:boolean;mainTargetId:string;primaryBoss:boolean}>;
const mechanics:Readonly<Record<number,ExtraCounter['mechanic']>>={27298:'rock-armor',4526:'abyssal-surge',4582:'laughing-quake',4592:'death-roll',4698:'drill'};
const extraMissing:Readonly<Record<number,string>>={
 27298:'Armor points, confirmed triggering-hit basis, exact eligible count and range/key/other effect interactions not inferred.',
 4526:'Independent damage basis, center/targets and optional partner 4591 damage composition unresolved; no set multiplier or subsequent proc.',
 4582:'Effect center/targets, exact basis, nonboss control state and attack-haste overlap unknown; no haste or stun output.',
 4592:'Exact cooldown state, four linked bite events/bases/live targets and S11 repeat RNG/feedback unknown; no bite sequence inferred.',
 4698:'Actual ordered forward piercing path/origin, selected live targets and independent damage basis absent; no circular area inferred.',
};
export function automaticExtraReference({source,direct,complete,mainTargetId,primaryBoss}:Input):readonly Row[]{
 const id=source.canonicalId,p=source.params,rows:Row[]=[];
 const note=(reason:string)=>rows.push({time:0,sourceEventId:null,status:'unknown',detail:{kind:'note',reason}});
 if(!EFFECT_V3_AUTO_EXTRA_IDS.some(x=>x===id))return rows;
 // Source handler accepts exact ordinary identity only; don't select modulo aliases.
 if(source.registryId!==id||source.catalogId!==id){note('Exact ordinary registered card identity unavailable.');return rows;}
 if(!complete){note('Incomplete positive direct stream; no additional first checkpoint or roll-candidate inferred.');return rows;}
 if(id===4529){
  const chance=p.chance,first=direct[0];
  if(!Number.isFinite(chance)||chance<0||chance>1||!Number.isFinite(p.cd)||p.cd<0){note('Exact registered chance or cooldown parameter unavailable.');return rows;}
  if(!first){note('No captured positive direct evaluation to identify as an RNG-condition candidate.');return rows;}
  rows.push({time:first.time,sourceEventId:first.id,status:'conditional-reference',detail:{kind:'roll-required-candidate',mechanic:'rampage',chance,targetId:first.targetId,targetKind:first.targetId===mainTargetId?(primaryBoss?'primary-boss':'primary-nonboss'):'unknown',requiresRoll:true,eligibilityConfirmed:false,readinessConfirmed:false,conditional:true,candidateEffectOnly:true}});
  note('First direct-evaluation candidate only. Actual qualifying hit, first cooldown phase, independent RNG, area origin/targets and damage basis unresolved. No later readiness inferred.');
  return rows;
 }
 let threshold=p.n,thresholdSource:ExtraCounter['thresholdSource']='registry';
 if(id===27298){
  // Same per-level displayed formula/registry count crosscheck as the
  // boundless-status manual handler; numeric levels intentionally empty.
  const match=source.description.match(/每 ([0-9]+) 擊追加 ([0-9.]+) 倍，×（1＋護甲÷100×([0-9.]+)）/);
  const meta=raw['27298'].mechanic.trigger;
  if(!match||meta.mode!=='hit'||Number(match[1])!==meta.n||meta.max!==1){note('Rock armor displayed count and registered hit threshold could not be crosschecked.');return rows;}
  threshold=meta.n;thresholdSource='display-crosschecked';
 }
 if(!Number.isSafeInteger(threshold)||threshold<=0){note('Exact counter threshold unavailable.');return rows;}
 const first=direct[threshold-1];
 if(first)rows.push({time:first.time,sourceEventId:first.id,status:'conditional-reference',detail:{kind:'first-counter-candidate',mechanic:mechanics[id],directCount:threshold,threshold,thresholdSource,conditional:true,candidateEffectOnly:true}});
 else note('Complete direct model stream does not reach the first conditional threshold; no game activation/exclusion inferred.');
 note('First direct-only candidate assumes zero start and qualifying direct evaluations only. Later count/reset/phase not inferred. '+extraMissing[id]);
 return rows;
}
