import {decodeCareer,jobLineage,talentList,type TalentCatalog} from './talents.ts';
import {immutableJson} from './version-core.ts';

export const THIEF_AMBUSH_02831=Object.freeze({
 channel:'hans-history-reference' as const,version:'0.28.31' as const,nodeId:'thief.2.ambush' as const,
 sourceId:'talent:thief.2.ambush' as const,part:'Emboscada' as const,
 mainSha:'67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b',
 soulSha:'111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c',
 talentSha:'0201182d55c963b52c029016dd74651640e02c783d487f9077a7cd92ce5bf600',talentCommit:'1b3ae686',
 radiusMeters:2,multiplier:.3,scope:'Historical client model only; not verified current JERRY or observed server damage.',
});
const ref=THIEF_AMBUSH_02831;
type Selection='selected'|'unselected'|'unknown'|'not-applicable';
export function readThiefAmbushSelection(catalog:TalentCatalog|null,job:string,packed:string):Selection{
 try{
  if(!catalog||catalog.server!=='hans'||catalog.sourceCommit!==ref.talentCommit||catalog.sha256!==ref.talentSha)return 'unknown';
  const current=catalog.jobs.filter(j=>j.job===job),thief=catalog.jobs.filter(j=>j.job==='thief');
  if(current.length!==1||thief.length!==1)return 'unknown';
  if(!jobLineage(catalog,current[0]).some(j=>j.job==='thief'))return 'not-applicable';
  const nodes=talentList(thief[0]).filter(n=>n.id===ref.nodeId);
  if(nodes.length!==1||nodes[0].maxRank!==1||nodes[0].originalName!=='Emboscada'||!nodes[0].requires.includes('thief.2.instinct'))return 'unknown';
  if(!packed)return 'unknown';
  const {career,error}=decodeCareer(catalog,packed);
  const lineage=jobLineage(catalog,current[0]).map(j=>j.job);
  if(error||!career||career.active!==job||career.jobs.some(j=>!lineage.includes(j)))return 'unknown';
  if(!career.jobs.includes('thief'))return 'unknown';
  return career.builds.thief?.[ref.nodeId]===1?'selected':'unselected';
 }catch{return 'unknown';}
}
type Parent=Readonly<{eventId:string;skillId:string;targetId:string;time:number;
 handler:'damageEnemy'|'procDamage'|'dotTick'|'unknown';part:string|null;critical:boolean;criticalConfirmed:boolean;
 resolvedDamage:number;damageConfirmed:boolean;historicalVersion:'0.28.31';sourceSha:string}>;
type Target=Readonly<{targetId:string;distanceMeters:number;alive:boolean;eligible:boolean;settlement?:Settlement}>;
type Settlement=Readonly<{
 parentEventId:string;targetId:string;sourceSha:string;complete:true;childCritical:boolean;
 baseDamageMultiplier:number;jobSkillMultiplier:number;randomFactor:number;
 // Ordered resolved 0.28.31 target factors: guard, mark, poison, zeny,
 // boss/undead, boss/elite, undead-specific, petrified, frozen.
 targetFactors:readonly [number,number,number,number,number,number,number,number,number];
 // Resolve the exact critical branch (sum of critical multiplier, true sight,
 // critical overflow and other overflow) OR the exact noncritical 1+overflow.
 criticalOrNoncriticalFactor:number;stillFactor:number;orderedDamageHooks:readonly number[];
}>;
export type ThiefAmbush02831Input=Readonly<{
 channel:typeof ref.channel;sourceVersion:typeof ref.version;sourceSha:string;catalog:TalentCatalog|null;job:string;packedTalent:string;
 confirmedOrdinaryUnmergedTargetGeometry:boolean;parent:Parent;
 targets:readonly Target[];
}>;
type Event=Readonly<{id:string;parentId:string;skillId:string;effectId:typeof ref.sourceId;part:typeof ref.part;targetId:string;time:number;
 rawOperand:number;finalDamage:number|null;childCritical:boolean|null;canTriggerSameTalent:false;cardHitHookEligible:false;
 resolution:'explicit-model-factors'|'unknown';reason:string}>;
const token=(v:unknown):v is string=>typeof v==='string'&&!!v.trim()&&v===v.trim();
const num=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const bool=(v:unknown)=>typeof v==='boolean';
function resolveChild(raw:number,p:Parent,t:Target):Pick<Event,'finalDamage'|'childCritical'|'resolution'|'reason'>{
 const s=t.settlement;
 const unknown={finalDamage:null,childCritical:null,resolution:'unknown' as const,reason:'Old damageEnemy re-resolution factors not independently confirmed; raw .3×parent only'};
 if(!s||s.complete!==true||s.parentEventId!==p.eventId||s.targetId!==t.targetId||s.sourceSha!==ref.mainSha||
  !bool(s.childCritical)||!num(s.baseDamageMultiplier)||!num(s.jobSkillMultiplier)||!num(s.randomFactor)||s.randomFactor<.9||s.randomFactor>=1.1||
  !Array.isArray(s.targetFactors)||s.targetFactors.length!==9||!s.targetFactors.every(num)||
  !num(s.criticalOrNoncriticalFactor)||!num(s.stillFactor)||!Array.isArray(s.orderedDamageHooks)||s.orderedDamageHooks.length>128||!s.orderedDamageHooks.every(num))return unknown;
 let o=s.baseDamageMultiplier*s.jobSkillMultiplier*s.randomFactor;
 for(const f of s.targetFactors)o*=f;
 o*=s.criticalOrNoncriticalFactor;
 o*=s.stillFactor;
 for(const f of s.orderedDamageHooks)o*=f;
 const h=Math.max(1,Math.round(raw*o));
 if(!Number.isSafeInteger(h))return unknown;
 return {finalDamage:h,childCritical:s.childCritical,resolution:'explicit-model-factors',reason:'Historical arithmetic using explicit same-event resolved factors; not observed damage'};
}
/** Historical single parent only. Parent must be actual confirmed old
 * damageEnemy hit, not aggregate/direct model DPS or a procDamage/DoT tick.
 * Other part-tagged damageEnemy events may qualify; do not reject all derived
 * events solely by tag. Emboscada is specifically excluded from recursion. */
export function resolveThiefAmbush02831(input:ThiefAmbush02831Input){
 const no=(status:'unknown'|'excluded',reason:string)=>({status,reason,events:[] as Event[],complete:false as const,source:ref});
 if(!input||input.channel!==ref.channel||input.sourceVersion!==ref.version||input.sourceSha!==ref.mainSha)return no('unknown','Version/source mismatch');
 const selection=readThiefAmbushSelection(input.catalog,input.job,input.packedTalent);
 if(selection==='unselected'||selection==='not-applicable')return no('excluded','Exact talent not selected or job lineage not eligible');
 if(selection!=='selected')return no('unknown','Talent selection not confirmed');
 const p=input.parent;
 if(!p||p.historicalVersion!==ref.version||p.sourceSha!==ref.mainSha||!token(p.eventId)||!token(p.skillId)||!token(p.targetId)||!num(p.time)||
  !['damageEnemy','procDamage','dotTick','unknown'].includes(p.handler)||!(p.part===null||token(p.part)))return no('unknown','Historical parent receipt missing');
 if(p.handler==='procDamage'||p.handler==='dotTick'||p.part===ref.part)return no('excluded','Not a damageEnemy critical hook or same-talent recursion forbidden');
 if(p.handler!=='damageEnemy'||p.criticalConfirmed!==true||p.damageConfirmed!==true||!bool(p.critical)||!Number.isSafeInteger(p.resolvedDamage)||p.resolvedDamage<0)return no('unknown','Actual parent critical/result not confirmed');
 if(!p.critical||p.resolvedDamage===0)return no('excluded','Not a positive confirmed critical hit');
 if(input.confirmedOrdinaryUnmergedTargetGeometry!==true||!Array.isArray(input.targets)||input.targets.length>200||
  input.targets.some(t=>!t||!token(t.targetId)||!num(t.distanceMeters)||!bool(t.alive)||!bool(t.eligible))||
  new Set(input.targets.map(t=>t.targetId)).size!==input.targets.length)return no('unknown','Complete ordinary target geometry not confirmed (merge exception unsupported)');
 const raw=p.resolvedDamage*ref.multiplier;
 const events=input.targets.filter(t=>t.targetId!==p.targetId&&t.distanceMeters<=ref.radiusMeters&&t.alive&&t.eligible).map(t=>({
  id:JSON.stringify([ref.sourceId,p.eventId,t.targetId]),parentId:p.eventId,skillId:p.skillId,effectId:ref.sourceId,part:ref.part,targetId:t.targetId,time:p.time,rawOperand:raw,
  ...resolveChild(raw,p,t),canTriggerSameTalent:false as const,cardHitHookEligible:false as const,
 }));
 return immutableJson({status:'reference' as const,reason:'Exact historical trigger, independently resolved targets only',events,complete:events.every(e=>e.finalDamage!==null),source:ref});
}
/** Distinct parent receipt stream. One event ID per actual parent, no guessed
 * cascade or card/talent mixing. Summary is separate and never merged into V2. */
export function summarizeThiefAmbush02831(inputs:readonly ThiefAmbush02831Input[],duration:number,confirmedTotalIncludingTalent?:number){
 if(!Number.isFinite(duration)||duration<=0||!Array.isArray(inputs)||inputs.length>20000)return null;
 const ids=new Set<string>();let known=true;const events:Event[]=[];
 for(const i of inputs){
  const p=i?.parent;
  if(!p||!token(p.eventId)||ids.has(p.eventId)||!num(p.time)||p.time>duration)return null;
  ids.add(p.eventId);
  const r=resolveThiefAmbush02831(i);if(r.status==='unknown'||r.status==='reference'&&!r.complete)known=false;
  events.push(...r.events);
  if(events.length>20000)return null;
 }
 const rawTotal=events.reduce((a,e)=>a+e.rawOperand,0);
 const knownFinalSubtotal=events.reduce((a,e)=>a+(e.finalDamage??0),0);
 if(!Number.isFinite(rawTotal)||!Number.isFinite(knownFinalSubtotal))return null;
 const share=known&&num(confirmedTotalIncludingTalent)&&confirmedTotalIncludingTalent>0&&confirmedTotalIncludingTalent>=knownFinalSubtotal?100*knownFinalSubtotal/confirmedTotalIncludingTalent:null;
 return immutableJson({source:ref,referenceOnly:true as const,events,rawTotal,knownFinalSubtotal,complete:known,
  finalTotal:known?knownFinalSubtotal:null,finalDps:known?knownFinalSubtotal/duration:null,
  highestFinalHit:known&&events.length?Math.max(...events.map(e=>e.finalDamage!)):null,
  firstTime:events.length?Math.min(...events.map(e=>e.time)):null,
  percentOfExplicitTotal:share,actualDamage:null,dps:null});
}
