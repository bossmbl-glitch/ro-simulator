/** Current V2 model references only: static registry declarations, first
 * per-target conditional count, and RNG prerequisites. None are game events. */
import type {DamageEvent} from './damage-event-ledger.ts';
import type {EffectV3Card,EffectV3CardInput} from './effect-v3-event-contract.ts';
import type {AutomaticMoreDetail} from './effect-v3-automatic-more.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import sets from './data/hans-card-sets.json' with {type:'json'};

export const EFFECT_V3_AUTO_STATIC_EXTRA_IDS=[4392,4590,27209,4674,27360,4686] as const;
export const EFFECT_V3_AUTO_STATIC_COST_IDS=[4683,4688] as const;
type TargetKind='primary-boss'|'primary-nonboss'|'unknown';
type ExtraRoll=Omit<Extract<AutomaticMoreDetail,{kind:'roll-required-candidate'}>,'mechanic'>&{mechanic:'charm'|'scythe'};
export type AutomaticStaticExtraDetail=ExtraRoll|
 {kind:'target-count-candidate';mechanic:'nightmare-mark'|'poison-cap';targetId:string;targetKind:TargetKind;threshold:number;targetDirectCount:number;firstDirectAt:number;elapsedSeconds:number;registeredDuration:number;conditional:true;candidateEffectOnly:true}|
 {kind:'static-turret-reference';copies:number;perCard:number;registeredOrdinaryCap:number;baseCount:number|null;visualLimitPerSecond:number;nonDps:true}|
 {kind:'static-penalty-reference';mechanic:'skill-cooldown'|'incoming-damage'|'natural-movement-regen';registeredFraction:number;baseOnlyFraction:number|null;nonDps:true}|
 {kind:'note';reason:string};
type Row={time:number;sourceEventId:string|null;status:'modeled'|'conditional-reference'|'unknown';detail:AutomaticStaticExtraDetail};
type Input=Readonly<{source:EffectV3Card;group:readonly EffectV3Card[];cards:readonly EffectV3CardInput[];cardStep:number;direct:readonly DamageEvent[];complete:boolean;mainTargetId:string;primaryBoss:boolean}>;
const canonical=(id:number,step:number)=>HERO_BASE_CARD[id%step]??id%step;
function groupContext(cards:readonly EffectV3CardInput[],step:number,setId:string){
 const set=sets.sets.find(s=>s.id===setId);
 if(!set)throw Error('Missing documented set identity');
 const relevant=cards.filter(c=>set.members.includes(canonical(c.catalogId,step)));
 if(setId==='S2'){
  const exactLevels=new Map<number,number>();
  let mixed=false;
  for(const c of relevant){
   const id=c.catalogId%step;
   if(c.catalogId!==id||canonical(c.catalogId,step)!==id||!set.members.includes(id)||!Number.isSafeInteger(c.level)||c.level<1||c.level>22){mixed=true;continue;}
   const prior=exactLevels.get(id);
   if(prior!==undefined&&prior!==c.level)mixed=true;
   exactLevels.set(id,c.level);
  }
  return {count:exactLevels.size,mixed};
 }
 const distinct=new Set(relevant.map(c=>canonical(c.catalogId,step)));
 return {count:relevant.length,mixed:relevant.length!==distinct.size||relevant.some(c=>c.catalogId!==canonical(c.catalogId,step))};
}
export function exactTurretCopies(group:readonly EffectV3Card[]):boolean {
 return group.length>0&&group.every(c=>c.catalogId===4392&&c.registryId===4392&&c.level===group[0].level&&JSON.stringify(c.params)===JSON.stringify(group[0].params));
}
export function automaticStaticExtraReference({source,group,cards,cardStep,direct,complete,mainTargetId,primaryBoss}:Input):readonly Row[]{
 const id=source.canonicalId,p=source.params,rows:Row[]=[];
 const note=(reason:string)=>rows.push({time:0,sourceEventId:null,status:'unknown',detail:{kind:'note',reason}});
 if(![...EFFECT_V3_AUTO_STATIC_EXTRA_IDS,...EFFECT_V3_AUTO_STATIC_COST_IDS].some(x=>x===id))return rows;
 if(source.catalogId!==id||source.registryId!==id){note('Exact ordinary registered card identity unavailable.');return rows;}
 if(id===4392){
  if(!exactTurretCopies(group)||!Number.isSafeInteger(p.maxN)||p.maxN<=0||!Number.isFinite(p.vis)||p.vis<=0||group.length<1){note('Exact same-rank turret count parameters unavailable.');return rows;}
  const s2=groupContext(cards,cardStep,'S2'),uncertain=s2.count>=3||s2.mixed;
  // Same exact-rank group count as documented manual handler. This is a
  // registry deployment declaration, not an observed entity or shot stream.
  rows.push({time:0,sourceEventId:null,status:uncertain?'unknown':'modeled',detail:{kind:'static-turret-reference',copies:group.length,perCard:p.maxN,registeredOrdinaryCap:15,baseCount:uncertain?null:Math.min(15,p.maxN*group.length),visualLimitPerSecond:p.vis,nonDps:true}});
  note(uncertain?'S2 cap/overclock or exact membership ambiguity; base parameters shown, effective deployment count not selected.':'Declared count only. Actual normal attack rate, basic-hit basis, haste, nearest targets and merged display shots unresolved. No turret entity or shot emitted.');
  return rows;
 }
 if(id===4686||id===4683||id===4688){
  const mechanic=id===4686?'skill-cooldown':id===4683?'incoming-damage':'natural-movement-regen';
  const fraction=id===4686?p.cCd:id===4683?p.cHurt:p.cRegen;
  if(!Number.isFinite(fraction)||fraction<0||id===4688&&fraction>1){note('Exact registered ongoing owner cost unavailable.');return rows;}
  const s8=groupContext(cards,cardStep,'S8'),uncertain=s8.count>=3;
  rows.push({time:0,sourceEventId:null,status:uncertain?'unknown':'modeled',detail:{kind:'static-penalty-reference',mechanic,registeredFraction:fraction,baseOnlyFraction:uncertain?null:fraction,nonDps:true}});
  note(uncertain?'S8 cost modification possible; only registered base penalty shown. No effective owner cost or HP replacement inferred.':
   id===4683?'Base registered ongoing incoming-damage penalty, owner. Actual hurt, protection priority and reflection basis unresolved. No reflected or received damage computed.':
   id===4688?'Base registered ongoing natural/movement regeneration penalty, owner; other healing excluded. Actual regen, eligible count, recipient HP and shield state unresolved. No HP or shield change.':
   'Base registered ongoing skill cooldown penalty, player slot. Actual skill cast identity, cooldown, overlap and proc timing unresolved. No actual cast or DPS change.');
  return rows;
 }
 if(!complete){note('Incomplete positive direct stream; no per-target count or roll-candidate inferred.');return rows;}
 const targetKind=(e:DamageEvent):TargetKind=>e.targetId===mainTargetId?(primaryBoss?'primary-boss':'primary-nonboss'):'unknown';
 if(id===4590||id===27209){
  const threshold=p.stacks,duration=p.secs;
  if(!Number.isSafeInteger(threshold)||threshold<=0||!Number.isFinite(duration)||duration<=0){note('Exact target stack cap/duration unavailable.');return rows;}
  const byTarget=new Map<string,DamageEvent[]>();
  for(const e of direct){
   // Nightmare's control explicitly requires nonboss; boss amp unresolved.
   // Do not infer type/alive/mark state for any secondary target.
   if(id===4590&&targetKind(e)==='primary-boss')continue;
   const list=byTarget.get(e.targetId)??[];list.push(e);byTarget.set(e.targetId,list);
   if(list.length===threshold){
    const elapsedSeconds=e.time-list[0].time;
    // Only the initial target-specific count can be a candidate; do not
    // infer refresh, choose a later rolling window, or cross expiry boundary.
    if(elapsedSeconds+1e-8>=duration)continue;
    rows.push({time:e.time,sourceEventId:e.id,status:'conditional-reference',detail:{kind:'target-count-candidate',mechanic:id===4590?'nightmare-mark':'poison-cap',targetId:e.targetId,targetKind:targetKind(e),threshold,targetDirectCount:threshold,firstDirectAt:list[0].time,elapsedSeconds,registeredDuration:duration,conditional:true,candidateEffectOnly:true}});
    break;
   }
  }
  if(!rows.length)note('No first target-specific direct count within the registered duration on a potentially eligible target; no mark/stack or reset inferred.');
  note(id===4590?'Conditional target-only direct count from zero. Eligibility, actual living/nonboss target, mark prestate/expiry, S10 kill marks and S11 repeat remain unknown. No sleep or damage amplification.':'Conditional target-only direct count from zero. Actual active poison stacks, independent expiry/refresh, hit eligibility and per-second damage basis unknown. No poison application or tick.');
  return rows;
 }
 const chance=p.chance;
 if(!Number.isFinite(chance)||chance<0||chance>1){note('Exact registered chance unavailable.');return rows;}
 if(id===4674){
  const s2=groupContext(cards,cardStep,'S2');
  if(s2.count>=3||s2.mixed){note('S2 charm capacity interaction or exact membership ambiguous; no RNG candidate selected.');return rows;}
 }
 const first=direct.find(e=>id!==4674||targetKind(e)!=='primary-boss');
 if(!first){note(id===4674?'No potentially eligible nonboss target candidate; explicit boss primary excluded.':'No captured positive direct evaluation.');return rows;}
 rows.push({time:first.time,sourceEventId:first.id,status:'conditional-reference',detail:{kind:'roll-required-candidate',mechanic:id===4674?'charm':'scythe',chance,targetId:first.targetId,targetKind:targetKind(first),requiresRoll:true,eligibilityConfirmed:false,readinessConfirmed:false,conditional:true,candidateEffectOnly:true}});
 note(id===4674?'Actual nonboss/living target, active charm identities/capacity, eligible hit and independent roll unresolved. No charm, AI or damage inferred.':'Actual qualifying hit, readiness, independent roll, effect origin/targets, exact damage basis and pair applicability unresolved. No proc or later cooldown inferred.');
 return rows;
}
