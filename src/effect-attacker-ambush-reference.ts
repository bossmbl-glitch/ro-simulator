/** Isolated source reference. No calls from frozen V2/history/shared DPS. */
import {cardAbilities} from './card-combat-score.ts';
import {cardAbilityText} from './card-abilities.ts';
import audit from './data/hans-20261229-v1-card-params.json' with {type:'json'};

export const ATTACKER_AMBUSH_REFERENCE_SCHEMA='jerry-attacker-ambush-reference-v1' as const;
export const ATTACKER_AMBUSH_IDS=[4673,4678] as const;
type Mode='ordinary'|'pvp'|'guild-war'|'battlefield'|'world-boss';
type Card={catalogId:number;level:number;slotId:string};
type ConfirmedAmount={amount:number;confirmed:true};
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type Hurt=Common&{kind:'hurt';actualHit?:boolean;attackerId?:string;
 /** Supplied independently; no implicit derivation from HP or shield. */
 effectiveHurt?:boolean;shieldFullyAbsorbed?:boolean;
 /** Pre-shield damage AFTER any confirmed preceding mitigation, not gross attack. */
 beforeShield?:ConfirmedAmount;hpLoss?:ConfirmedAmount;maxHp?:ConfirmedAmount;
 attackerReadyBefore?:boolean;cooldownBoundaryConfirmed?:boolean;
 /** Other modifiers, including S2 overclock and S4 enhanced damage, are out of scope. */
};
type AmbushHit=Common&{kind:'ambush-hit';targetId?:string;eligibleHit?:boolean;
 phase?:'opening'|'rearm'|'after-hurt';readyBefore?:boolean;
 quietWindowConfirmed?:boolean;quietSeconds?:number;quietBoundaryConfirmed?:boolean;
 /** For an explicit same-time hurt/hit or same-wave ordering. */
 orderConfirmed?:boolean;beforeAmbush?:ConfirmedAmount};
export type AttackerAmbushEvent=Common&{kind:'start'}|Hurt|AmbushHit;
export type AttackerAmbushScenario={schema:typeof ATTACKER_AMBUSH_REFERENCE_SCHEMA;mode:Mode;cards:readonly Card[];baseEffectOnlyConfirmed?:boolean;events:readonly AttackerAmbushEvent[]};
type Resolved=Card&{mechanic:'guardReflect'|'ambush';parameters:Readonly<Record<string,number>>;description:string;provenance:{numericSourceSha:string;descriptionSource:string;descriptionSourceSha:string;templateSha:string;runtimeVerified:false}};
type Detail={kind:'condition';reason:string}|
 {kind:'guard-basis-comparison';attackerId:string;multiplier:number;basisUnresolved:true;alternatives:readonly {basis:'pre-shield'|'hp-loss';input:number;projectedAmount:number}[];nominalShield?:{maxHp:number;fraction:number;amount:number;notApplied:true}}|
 {kind:'ambush-multiplier';targetId:string;factor:number;quietSeconds:number;phase:NonNullable<AmbushHit['phase']>;base?:number;increment?:number;result?:number;splashUnmodeled:true};
export type AttackerAmbushRow={eventId:string;time:number;evidence:Common['evidence'];status:'eligible'|'modeled'|'unknown'|'excluded';catalogId:number;slotId:string;level:number;detail:Detail;parameters:Resolved['parameters'];provenance:Resolved['provenance']};
export type AttackerAmbushResult={schema:typeof ATTACKER_AMBUSH_REFERENCE_SCHEMA;referenceOnly:true;mode:Mode;cards:readonly Resolved[];unresolved:readonly {card:Card;reason:string}[];rows:readonly AttackerAmbushRow[];limitations:readonly string[]};

const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e30;
const optBool=(v:unknown)=>v===undefined||typeof v==='boolean';
const optNum=(v:unknown)=>v===undefined||finite(v);
const optId=(v:unknown)=>v===undefined||typeof v==='string'&&v.trim().length>0;
const amount=(v:ConfirmedAmount|undefined)=>v===undefined||!!v&&v.confirmed===true&&finite(v.amount);
const eps=1e-8;
const phases=['opening','rearm','after-hurt'];
function resolve(c:Card):Resolved|null{
 if(c.catalogId!==4673&&c.catalogId!==4678)return null;
 const guard=c.catalogId===4673,p=cardAbilities[c.catalogId]?.levels[c.level-1],description=cardAbilityText(c.catalogId,c.level);
 if(!p||!description||!(guard?['refl','shield','cd']:['still','mult','r','splash']).every(k=>finite(p[k])))return null;
 return {...c,mechanic:guard?'guardReflect':'ambush',parameters:Object.freeze({...p}),description,provenance:{numericSourceSha:audit.baselineSha256,descriptionSource:'src/data/hans-card-sets.json special exact level via cardAbilityText',descriptionSourceSha:'82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f',templateSha:'9dc61193bcbe165c3f0ba989dc184dd9fa80ddc3d421087d47d2dd042838ff71',runtimeVerified:false}};
}
function validate(s:AttackerAmbushScenario){
 if(s.schema!==ATTACKER_AMBUSH_REFERENCE_SCHEMA||!['ordinary','pvp','guild-war','battlefield','world-boss'].includes(s.mode)||!optBool(s.baseEffectOnlyConfirmed)||
 !Array.isArray(s.cards)||s.cards.length>100||new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.cards.some(c=>!c.slotId||!Number.isSafeInteger(c.catalogId)||c.catalogId<=0||!Number.isInteger(c.level)||c.level<1||c.level>22)||
 !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0)throw Error('Invalid attacker/ambush scenario');
 let last=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(!e.id||ids.has(e.id)||!finite(e.time)||e.time>7200||e.time<last||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&last>=0||!['start','hurt','ambush-hit'].includes(e.kind))throw Error('Invalid attacker/ambush timeline');
  ids.add(e.id);last=e.time;
  if(e.kind==='hurt'&&(!optBool(e.actualHit)||!optId(e.attackerId)||!optBool(e.effectiveHurt)||!optBool(e.shieldFullyAbsorbed)||!amount(e.beforeShield)||!amount(e.hpLoss)||!amount(e.maxHp)||!optBool(e.attackerReadyBefore)||!optBool(e.cooldownBoundaryConfirmed)))throw Error('Invalid confirmed hurt operands');
  if(e.kind==='ambush-hit'&&(!optId(e.targetId)||!optBool(e.eligibleHit)||e.phase!==undefined&&!phases.includes(e.phase)||!optBool(e.readyBefore)||!optBool(e.quietWindowConfirmed)||!optNum(e.quietSeconds)||!optBool(e.quietBoundaryConfirmed)||!optBool(e.orderConfirmed)||!amount(e.beforeAmbush)))throw Error('Invalid confirmed ambush operands');
 }
}
const limitations=[
 'Independent base-card reference; not same-version Jerry runtime proof. No frozen V2, shared DPS, battle report, HP/shield state or history mutation.',
 'Guard source specifies per-attacker cooldown and shield-full absorption counts as hit. The UI/model must not substitute main target, global cooldown, or simulated zero HP loss for actual hit.',
 'Pre-shield damage and actual HP loss are independent alternative operands; neither is asserted as actual reflection basis. Nominal shield grant is not effective absorbed amount, stacking, expiry, refresh, or ordering.',
 'Ambush no-damage classification, opening/rearm readiness, same-wave order and exact thresholds are not derived. Explicit eligibility and verified quiet window required; splash geometry and before/after-hit basis unresolved.',
 'Only base ordinary effects with explicit no other modifications; S2 overclock, S4 enhanced pairs/repeats, S3 buffs, restricted mode and duplicate or offset versions fail closed.'
] as const;
export function replayAttackerAmbush(s:AttackerAmbushScenario):AttackerAmbushResult{
 validate(s);
 const cards:Resolved[]=[],rows:AttackerAmbushRow[]=[],unresolved:AttackerAmbushResult['unresolved'][number][]=[],selected=new Map<number,Resolved>();
 for(const base of ATTACKER_AMBUSH_IDS){
  const matches=s.cards.filter(c=>c.catalogId%1_000_000===base);
  for(const input of matches){
   const c=resolve(input);if(!c){unresolved.push({card:input,reason:'Exact base registered ID/rank required; no offset substitution.'});continue;}
   cards.push(c);if(matches.length!==1){unresolved.push({card:input,reason:'Duplicate or offset combination unresolved.'});continue;}selected.set(base,c);
  }
 }
 const guard=selected.get(4673),ambush=selected.get(4678);
 const emit=(c:Resolved,e:AttackerAmbushEvent,status:AttackerAmbushRow['status'],detail:Detail)=>rows.push({eventId:e.id,time:e.time,evidence:e.evidence,status,catalogId:c.catalogId,slotId:c.slotId,level:c.level,detail,parameters:c.parameters,provenance:c.provenance});
 const note=(c:Resolved,e:AttackerAmbushEvent,status:AttackerAmbushRow['status'],reason:string)=>emit(c,e,status,{kind:'condition',reason});
 const guardOpportunities=new Map<string,number>(),hurts:Hurt[]=[];
 let lastAmbushOpportunity:number|undefined;
 for(const e of s.events){
  if(e.kind==='start')continue;
  if(e.kind==='hurt'){
   hurts.push(e);
   if(!guard)continue;
   if(s.mode!=='ordinary'||s.baseEffectOnlyConfirmed!==true){note(guard,e,'unknown','Ordinary isolated base effect not explicitly confirmed; mode or set modifier unresolved.');continue;}
   const p=guard.parameters;
   if(e.actualHit===false){note(guard,e,e.shieldFullyAbsorbed===true||e.hpLoss&&e.hpLoss.amount>0?'unknown':'excluded','Actual hit denied; no guard proc inferred.');continue;}
   if(e.actualHit!==true||!e.attackerId){note(guard,e,'unknown','Actual hit and attacking entity ID required; no inferred attacker.');continue;}
   if(e.shieldFullyAbsorbed===true&&e.hpLoss&&e.hpLoss.amount!==0||e.beforeShield&&e.hpLoss&&e.hpLoss.amount>e.beforeShield.amount+eps){
    note(guard,e,'unknown','Confirmed damage operands contradict supplied shield/hit state.');continue;
   }
   if(e.attackerReadyBefore!==true){note(guard,e,e.attackerReadyBefore===false?'excluded':'unknown','Per-attacker cooldown readiness explicitly required; no initial or global cooldown assumed.');continue;}
   const prev=guardOpportunities.get(e.attackerId);
   if(prev!==undefined){
    const gap=e.time-prev;
    if(gap<p.cd-eps){note(guard,e,'unknown','Same attacker within registered cooldown contradicts supplied readiness; no second reference proc.');continue;}
    if(Math.abs(gap-p.cd)<=eps&&e.cooldownBoundaryConfirmed!==true){note(guard,e,'unknown','Exact cooldown boundary requires explicit confirmation.');continue;}
   }
   guardOpportunities.set(e.attackerId,e.time); // qualified opportunity, not assertion of actual proc
   const alternatives:Extract<Detail,{kind:'guard-basis-comparison'}>['alternatives'][number][]=[];
   if(e.beforeShield)alternatives.push({basis:'pre-shield',input:e.beforeShield.amount,projectedAmount:e.beforeShield.amount*p.refl});
   if(e.hpLoss)alternatives.push({basis:'hp-loss',input:e.hpLoss.amount,projectedAmount:e.hpLoss.amount*p.refl});
   const nominalShield=e.maxHp&&e.maxHp.amount>0?{maxHp:e.maxHp.amount,fraction:p.shield,amount:e.maxHp.amount*p.shield,notApplied:true as const}:undefined;
   if(e.shieldFullyAbsorbed===true)note(guard,e,'eligible','Explicit actual hit fully absorbed by shield remains eligible by source; no inference of actual reflection or shield update.');
   if(!alternatives.length&&!nominalShield){note(guard,e,'eligible','Hit condition and individual cooldown confirmed; reflection and shield operands absent.');continue;}
   emit(guard,e,'eligible',{kind:'guard-basis-comparison',attackerId:e.attackerId,multiplier:p.refl,basisUnresolved:true,alternatives,nominalShield});
   continue;
  }
  if(!ambush)continue;
  if(s.mode!=='ordinary'||s.baseEffectOnlyConfirmed!==true){note(ambush,e,'unknown','Ordinary isolated base effect not explicitly confirmed; mode or set modifier unresolved.');continue;}
  const p=ambush.parameters;
  if(e.eligibleHit!==true||!e.targetId){note(ambush,e,e.eligibleHit===false?'excluded':'unknown','Explicit eligible next hit and target required.');continue;}
  if(!e.phase||e.readyBefore!==true){note(ambush,e,e.readyBefore===false?'excluded':'unknown','Explicit opening, after-hurt or rearm phase and readiness required; no default first proc or rearm clock.');continue;}
  if(e.phase==='opening'&&lastAmbushOpportunity!==undefined){note(ambush,e,'unknown','Opening phase contradicts prior eligible ambush opportunity.');continue;}
  if(e.quietWindowConfirmed!==true||e.quietSeconds===undefined){note(ambush,e,'unknown','Explicit effective-no-damage interval required; shield, dodge and HP loss do not determine qualification automatically.');continue;}
  if(e.quietSeconds<p.still-eps){note(ambush,e,'excluded','Confirmed no-effective-damage duration below registered threshold.');continue;}
  if(Math.abs(e.quietSeconds-p.still)<=eps&&e.quietBoundaryConfirmed!==true){note(ambush,e,'unknown','Exact quiet-window boundary requires explicit confirmation.');continue;}
  const from=e.time-e.quietSeconds;
  const relevant=hurts.filter(h=>h.time>from+eps&&h.time<=e.time+eps||Math.abs(h.time-from)<=eps&&e.quietBoundaryConfirmed!==true);
  if(relevant.some(h=>h.effectiveHurt===true)){note(ambush,e,'unknown','Supplied quiet window conflicts with explicit effective hurt event.');continue;}
  if(relevant.some(h=>h.effectiveHurt===undefined)){note(ambush,e,'unknown','Effective damage classification missing for a hurt event in quiet window.');continue;}
  // A hurt event exactly at the hit, or a second outgoing hit in the same wave,
  // is never ordered by timestamp alone.
  if((s.events.some(h=>h.kind==='hurt'&&Math.abs(h.time-e.time)<=eps)||s.events.some(h=>h.kind==='ambush-hit'&&h.id!==e.id&&Math.abs(h.time-e.time)<=eps))&&e.orderConfirmed!==true){
   note(ambush,e,'unknown','Same-time event order not explicitly confirmed.');continue;
  }
  lastAmbushOpportunity=e.time;
  const base=e.beforeAmbush?.amount;
  emit(ambush,e,base===undefined?'eligible':'modeled',{kind:'ambush-multiplier',targetId:e.targetId,factor:p.mult,quietSeconds:e.quietSeconds,phase:e.phase,
   ...(base===undefined?{}:{base,increment:base*(p.mult-1),result:base*p.mult}),splashUnmodeled:true});
 }
 return {schema:ATTACKER_AMBUSH_REFERENCE_SCHEMA,referenceOnly:true,mode:s.mode,cards,unresolved,rows,limitations};
}
