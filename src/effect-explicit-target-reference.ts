/** Future-candidate, read-only explicit target reference. Deliberately never
 * called by V2 engine, historical capture, shared DPS or role mutation.
 * The caller—not this function—supplies observed/scenario selection and phases. */
import {cardAbilities} from './card-combat-score.ts';
import {cardAbilityText} from './card-abilities.ts';
import audit from './data/hans-20261229-v1-card-params.json' with {type:'json'};

export const EXPLICIT_TARGET_REFERENCE_SCHEMA='jerry-explicit-target-reference-v1' as const;
export const EXPLICIT_TARGET_CARD_IDS=[4374,4972,4485] as const;
export type ExplicitTargetCardInput={catalogId:number;level:number;slotId:string};
export type ExplicitTargetKind='normal'|'elite'|'boss';
type Mode='ordinary'|'pvp'|'guild-war'|'battlefield'|'world-boss';
type Point={x:number;y:number};
export type ExplicitTarget=Point&{id:string;kind:ExplicitTargetKind;alive:boolean};
export type ExplicitTargetSnapshot={complete:boolean;targets:readonly ExplicitTarget[]};
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type Selection={origin:Point;geometryConfirmed:boolean;selectionConfirmed:boolean;snapshot:ExplicitTargetSnapshot;selectedIds?:readonly string[];readyBefore?:boolean};
export type ExplicitTargetEvent=Common&(
 {kind:'start'}|
 {kind:'link-select';selection:Selection}|
 {kind:'mark-select';selection:Selection;pairActive?:boolean}|
 {kind:'link-hit';activationId:string;targetId:string;eligible:boolean;readyBefore?:boolean;activeIds?:readonly string[];
  activeSelectionConfirmed:boolean;snapshot:ExplicitTargetSnapshot;damageBeforeLink?:number}|
 {kind:'mark-hit';activationId:string;targetId:string;eligible:boolean;markedBefore?:boolean;snapshot:ExplicitTargetSnapshot;
  damageBeforeMark?:number;critical?:boolean;readyBefore?:boolean;critFraction?:number;actualHitBasis?:number;
  /** Raw confirmed eligible accumulated critical hits before applying ov.
   * Explicit none differs from missing; no reconstruction from earlier hits. */
  carry?:{kind:'none-confirmed'}|{kind:'confirmed';rawDamage:number;oldestTime:number};
  splash?:{geometryConfirmed:boolean;selectionConfirmed:boolean;selectedIds:readonly string[];snapshot:ExplicitTargetSnapshot}}
);
export type ExplicitTargetScenario={schema:typeof EXPLICIT_TARGET_REFERENCE_SCHEMA;mode:Mode;cards:readonly ExplicitTargetCardInput[];events:readonly ExplicitTargetEvent[]};
type Resolved=ExplicitTargetCardInput&{effect:'energyLink'|'nightmare';canonicalId:4374|4485;parameters:Readonly<Record<string,number>>;description:string;
 provenance:{numericReference:string;descriptionSource:string;descriptionSourceSha:string;relatedSetSource?:string;relatedSetVersion?:string;relatedSetSha?:string;runtimeVerified:false}};
type Detail=
 {kind:'eligibility';mechanic:string;reason:string;priorityCandidates?:readonly string[];normalCandidates?:readonly string[];eligibleCandidates?:readonly string[];operands?:Readonly<Record<string,number>>}|
 {kind:'selection';mechanic:'energyLink'|'nightmare';origin:Point;targets:readonly {id:string;kind:ExplicitTargetKind;distance:number}[];until:number;selectionConfirmed:true;pairActive?:boolean}|
 {kind:'modifier';mechanic:'nightmare marked damage';targetId:string;factor:number;base?:number;incrementDamage?:number;resultDamage?:number;activationId:string}|
 {kind:'damage';mechanic:'energyLink shared hit'|'nightmare critical splash';targetId:string;triggeringTargetId:string;base:number;multiplier:number;amount:number;activationId:string;
  carryRaw?:number;carryFactor?:number;critFraction?:number;critFactor?:number};
type Status='modeled'|'eligible'|'excluded'|'unknown';
export type ExplicitTargetTrace={ordinal:number;eventId:string;time:number;evidence:Common['evidence'];catalogId:number;canonicalId:4374|4485;slotId:string;level:number;status:Status;detail:Detail;parameters:Resolved['parameters'];provenance:Resolved['provenance']};
export type ExplicitTargetResult={schema:typeof EXPLICIT_TARGET_REFERENCE_SCHEMA;mode:Mode;referenceOnly:true;cards:readonly Resolved[];unresolved:readonly {card:ExplicitTargetCardInput;reason:string}[];rows:readonly ExplicitTargetTrace[];limitations:readonly string[]};
const EPS=1e-8;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const signed=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e6;
const optionalNumber=(x:unknown)=>x===undefined||finite(x);
const optionalBool=(x:unknown)=>x===undefined||typeof x==='boolean';
const point=(x:Point)=>!!x&&signed(x.x)&&signed(x.y);
const listIds=(x:readonly string[]|undefined)=>x===undefined||Array.isArray(x)&&x.length<=200&&new Set(x).size===x.length&&x.every(id=>typeof id==='string'&&!!id);
const snapshot=(x:ExplicitTargetSnapshot)=>!!x&&typeof x.complete==='boolean'&&Array.isArray(x.targets)&&x.targets.length<=200&&new Set(x.targets.map(t=>t.id)).size===x.targets.length&&
 x.targets.every(t=>typeof t.id==='string'&&!!t.id&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean'&&point(t));
const selection=(x:Selection)=>!!x&&point(x.origin)&&typeof x.geometryConfirmed==='boolean'&&typeof x.selectionConfirmed==='boolean'&&snapshot(x.snapshot)&&listIds(x.selectedIds)&&optionalBool(x.readyBefore);
const radiusFrom=(p:Point,t:Point)=>Math.hypot(t.x-p.x,t.y-p.y);
const priority=(t:ExplicitTarget)=>t.kind==='boss'||t.kind==='elite';
const templateSha='9dc61193bcbe165c3f0ba989dc184dd9fa80ddc3d421087d47d2dd042838ff71';
function resolve(c:ExplicitTargetCardInput):Resolved|null{
 if(![4374,4972,4485].includes(c.catalogId))return null;
 const effect=c.catalogId===4485?'nightmare':'energyLink',canonicalId=effect==='nightmare'?4485:4374;
 const p=cardAbilities[c.catalogId]?.levels[c.level-1],description=cardAbilityText(c.catalogId,c.level);
 const keys=effect==='energyLink'?['every','n','range','secs','pct','cd']:['every','range','secs','dmg','bounce','pct','cd','setSecs','setDmg','xK','ov','solo','soloN'];
 if(!p||!description||!keys.every(key=>finite(p[key])))return null;
 return Object.freeze({...c,effect,canonicalId,parameters:Object.freeze({...p}),description,provenance:Object.freeze({
  numericReference:audit.baselineSha256,descriptionSource:'local card-abilities.ts template',descriptionSourceSha:templateSha,
  ...(effect==='nightmare'?{relatedSetSource:'local card-abilities.ts cardSets pair 4485+4407',relatedSetVersion:'project pair template',relatedSetSha:templateSha}:{}),
  runtimeVerified:false as const})});
}
function validate(s:ExplicitTargetScenario){
 if(s.schema!==EXPLICIT_TARGET_REFERENCE_SCHEMA||!['ordinary','pvp','guild-war','battlefield','world-boss'].includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.cards.some(c=>!c.slotId||!Number.isSafeInteger(c.catalogId)||c.catalogId<=0||!Number.isInteger(c.level)||c.level<1||c.level>22)||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0)throw Error('Invalid explicit target scenario');
 let time=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(!e.id||ids.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||
   !['start','link-select','mark-select','link-hit','mark-hit'].includes(e.kind))throw Error('Invalid explicit target event order');
  time=e.time;ids.add(e.id);
  if(e.kind==='start')continue;
  if(e.kind==='link-select'||e.kind==='mark-select'){if(!selection(e.selection)||e.kind==='mark-select'&&!optionalBool(e.pairActive))throw Error('Invalid target selection');continue;}
  if(!e.activationId||!e.targetId||typeof e.eligible!=='boolean'||!snapshot(e.snapshot)||!optionalBool(e.readyBefore))throw Error('Invalid hit target state');
  if(e.kind==='link-hit'&&(!listIds(e.activeIds)||typeof e.activeSelectionConfirmed!=='boolean'||!optionalNumber(e.damageBeforeLink)))throw Error('Invalid link operands');
  if(e.kind==='mark-hit'&&(!optionalBool(e.markedBefore)||!optionalBool(e.critical)||!optionalNumber(e.damageBeforeMark)||!optionalNumber(e.critFraction)||!optionalNumber(e.actualHitBasis)||
   e.carry!==undefined&&(!e.carry||!['none-confirmed','confirmed'].includes(e.carry.kind)||e.carry.kind==='confirmed'&&(!finite(e.carry.rawDamage)||!finite(e.carry.oldestTime)))||
   e.splash!==undefined&&(!e.splash||typeof e.splash.geometryConfirmed!=='boolean'||typeof e.splash.selectionConfirmed!=='boolean'||!Array.isArray(e.splash.selectedIds)||!listIds(e.splash.selectedIds)||!snapshot(e.splash.snapshot))))throw Error('Invalid nightmare operands');
 }
}
const limitations=[
 'Independent future-candidate registration reference; no actual same-version Jerry combat proof, no V2/history/role changes, no aggregation.',
 'All target kinds, coordinates, effect origin/geometry, alive state, complete candidate/selected lists and active selected lists must be explicitly supplied; no distance-based choice, boss-vs-elite order, tie-break or maximum-fill rule manufactured.',
 'Initial timer phase and proc cooldown readiness are explicit. Re-select, window overlap, unlink/retarget and cooldown scope remain unknown; no generated events.',
 'Nightmare computes the marked-target increment independently of actual post-effect critical hit basis; no inferred modifier ordering. Only supplied selected splash targets are calculated; no solo return or inferred missing-neighbor damage.',
 'Explicit critical indication, normalized crit fraction and confirmed raw eligible carry (or confirmed none) required; no RNG generation, overflow accumulation or prior-crit reconstruction.',
 'Ordinary scene only; exact ordinary/hero registration parameters, duplicates/mixed hero priority, 4407 pair activation, and restricted scene behavior require evidence.'
] as const;
type Window={eventId:string;start:number;until:number;selectedIds:readonly string[];pairActive:boolean;lastProc?:number};
export function replayExplicitTargets(s:ExplicitTargetScenario):ExplicitTargetResult{
 validate(s);
 const cards:Resolved[]=[],unresolved:ExplicitTargetResult['unresolved'][number][]=[],rows:ExplicitTargetTrace[]=[],selected=new Map<Resolved['effect'],Resolved>();
 const groups={energyLink:s.cards.filter(c=>c.catalogId%1_000_000===4374||c.catalogId%1_000_000===4972),nightmare:s.cards.filter(c=>c.catalogId%1_000_000===4485)};
 for(const inputs of Object.values(groups))for(const input of inputs){
  const c=resolve(input);
  if(!c){unresolved.push({card:input,reason:'Exact registered ordinary/hero ID and rank required; no raid/offset fallback.'});continue;}
  cards.push(c);
  if(inputs.length!==1){unresolved.push({card:input,reason:'Duplicate/mixed hero priority and stacking unresolved.'});continue;}
  selected.set(c.effect,c);
 }
 const partner=s.cards.filter(c=>c.catalogId%1_000_000===4407);
 const exactPartner=partner.length===1&&partner[0].catalogId===4407&&!!cardAbilities[4407]?.levels[partner[0].level-1];
 const emit=(c:Resolved,e:ExplicitTargetEvent,status:Status,detail:Detail)=>rows.push({ordinal:rows.length+1,eventId:e.id,time:e.time,evidence:e.evidence,catalogId:c.catalogId,canonicalId:c.canonicalId,slotId:c.slotId,level:c.level,status,detail,parameters:c.parameters,provenance:c.provenance});
 const note=(c:Resolved,e:ExplicitTargetEvent,status:Status,mechanic:string,reason:string,more:Partial<Extract<Detail,{kind:'eligibility'}>>={})=>emit(c,e,status,{kind:'eligibility',mechanic,reason,...more});
 const windows=new Map<Resolved['effect'],Window>();
 function select(c:Resolved,e:Extract<ExplicitTargetEvent,{kind:'link-select'|'mark-select'}>){
  const p=c.parameters,x=e.selection,link=c.effect==='energyLink',old=windows.get(c.effect);
  if(!x.snapshot.complete||!x.geometryConfirmed){note(c,e,'unknown','selection','Complete candidate target snapshot and explicit effect origin/geometry confirmation required.');return;}
  const candidates=x.snapshot.targets.filter(t=>t.alive&&radiusFrom(x.origin,t)<=p.range+EPS);
  const high=candidates.filter(priority),low=candidates.filter(t=>!priority(t));
  const info={priorityCandidates:high.map(t=>t.id),normalCandidates:low.map(t=>t.id),eligibleCandidates:(link?candidates:high).map(t=>t.id)};
  if(x.readyBefore!==true){note(c,e,x.readyBefore===false?'excluded':'unknown','selection phase','Explicit activation timer readiness required; no first-ready assumed.',info);return;}
  if(old&&e.time-old.start<p.every-EPS){note(c,e,'unknown','selection phase','Supplied activation conflicts with registered minimum interval; reset/priority unknown.',info);return;}
  if(old&&e.time<old.until-EPS){note(c,e,'unknown','selection phase','Previous window still active; re-selection/overlap unresolved.',info);return;}
  if(!x.selectionConfirmed||x.selectedIds===undefined){note(c,e,'eligible','selection','Eligible candidate groups only. Explicit selected IDs required; boss/elite relative priority and distance ties unresolved.',info);return;}
  const chosen=x.selectedIds.map(id=>candidates.find(t=>t.id===id));
  if(chosen.some(t=>!t)){note(c,e,'excluded','selection','Selected target missing, dead or outside caller-confirmed registered range.',info);return;}
  const chosenTargets=chosen as ExplicitTarget[];
  let pairActive=false;
  if(link){
   if(chosenTargets.length>p.n){note(c,e,'excluded','energyLink selection','Supplied selection exceeds registered cap.',info);return;}
   if(chosenTargets.some(t=>!priority(t))&&high.some(t=>!x.selectedIds!.includes(t.id))){
    note(c,e,'unknown','energyLink priority','Normal selected while an eligible boss/elite is omitted; conflicts with documented priority, no alternate target inferred.',info);return;
   }
   if(chosenTargets.length===0){note(c,e,'excluded','energyLink selection','No explicit linked target.',info);return;}
  }else{
   if(chosenTargets.length!==1||!priority(chosenTargets[0])){note(c,e,'unknown','nightmare selection','Exactly one explicitly confirmed boss or elite mark per reference event required; multiple/normal-target marks not established.',info);return;}
   const declared=e.kind==='mark-select'?e.pairActive:undefined;
   if(declared===undefined&&partner.length||declared===true&&!exactPartner||partner.length>0&&!exactPartner){note(c,e,'unknown','nightmare pair','4407 pair activation/identity must be explicitly confirmed; no mere card presence fallback.',info);return;}
   pairActive=declared===true;
  }
  const until=e.time+(!link&&pairActive?p.setSecs:p.secs);
  windows.set(c.effect,{eventId:e.id,start:e.time,until,selectedIds:Object.freeze([...x.selectedIds]),pairActive});
  emit(c,e,'modeled',{kind:'selection',mechanic:c.effect,origin:{...x.origin},targets:chosenTargets.map(t=>({id:t.id,kind:t.kind,distance:radiusFrom(x.origin,t)})),until,selectionConfirmed:true,...(!link?{pairActive}:{})});
  if(link&&chosenTargets.length<Math.min(candidates.length,p.n))note(c,e,'eligible','energyLink selection count','Explicit actual/scenario list accepted within cap; source says up to N, no unselected target or maximal-fill rule added.',info);
 }
 function active(c:Resolved,e:Extract<ExplicitTargetEvent,{kind:'link-hit'|'mark-hit'}>):Window|undefined{
  const w=windows.get(c.effect);
  if(!w||e.activationId!==w.eventId||e.time>=w.until-EPS){note(c,e,'unknown','active window','Matching active selection event and documented duration required; no re-link or mark generation.');return undefined;}
  if(!e.eligible){note(c,e,'excluded','hit eligibility','Caller excluded this hit from effect trigger.');return undefined;}
  if(!e.snapshot.complete){note(c,e,'unknown','target state','Complete live current target snapshot required.');return undefined;}
  const target=e.snapshot.targets.find(t=>t.id===e.targetId);
  if(!target||!target.alive){note(c,e,'excluded','target state','Hit target absent or explicitly not alive.');return undefined;}
  if(!w.selectedIds.includes(e.targetId)){note(c,e,'excluded','target membership','Hit target is not in the explicit confirmed selection.');return undefined;}
  return w;
 }
 function procReady(c:Resolved,e:Extract<ExplicitTargetEvent,{kind:'link-hit'|'mark-hit'}>,w:Window){
  if(e.readyBefore!==true){note(c,e,e.readyBefore===false?'excluded':'unknown','proc cooldown','Explicit proc readiness required; cooldown scope/initial phase unknown.');return false;}
  if(w.lastProc!==undefined&&e.time-w.lastProc<c.parameters.cd-EPS){note(c,e,'unknown','proc cooldown','Supplied readiness conflicts with registered spacing; global/per-target cooldown scope unresolved.');return false;}
  return true;
 }
 for(const e of s.events){
  if(e.kind==='start')continue;
  const effect=e.kind==='link-select'||e.kind==='link-hit'?'energyLink':'nightmare',c=selected.get(effect);
  if(!c)continue;
  if(s.mode!=='ordinary'){note(c,e,'unknown','scene restrictions','Mode-specific behavior not independently established.');continue;}
  if(e.kind==='link-select'||e.kind==='mark-select'){select(c,e);continue;}
  const w=active(c,e);if(!w)continue;
  const p=c.parameters;
  if(e.kind==='link-hit'){
   if(!e.activeSelectionConfirmed||e.activeIds===undefined){note(c,e,'unknown','energyLink membership','Explicit currently linked active IDs required; no persistent membership/retarget assumption.');continue;}
   if(e.activeIds.some(id=>!w.selectedIds.includes(id))){note(c,e,'unknown','energyLink membership','New linked IDs not in confirmed activation; re-link policy unresolved.');continue;}
   if(!e.activeIds.includes(e.targetId)){note(c,e,'excluded','energyLink membership','Hit target not currently linked.');continue;}
   if(e.activeIds.some(id=>!e.snapshot.targets.some(t=>t.id===id&&t.alive))){note(c,e,'unknown','energyLink membership','Current linked list contradicts supplied live target state.');continue;}
   const others=e.activeIds.filter(id=>id!==e.targetId);
   if(!others.length){note(c,e,'excluded','energyLink shared hit','No confirmed other active linked target; no single-target damage.');continue;}
   if(!procReady(c,e,w))continue;
   w.lastProc=e.time; // confirmed eligible opportunity, even if damage basis is absent
   if(e.damageBeforeLink===undefined){note(c,e,'eligible','energyLink shared hit','Explicit triggering damage basis required.');continue;}
   for(const targetId of others)emit(c,e,'modeled',{kind:'damage',mechanic:'energyLink shared hit',targetId,triggeringTargetId:e.targetId,base:e.damageBeforeLink,multiplier:p.pct,amount:e.damageBeforeLink*p.pct,activationId:e.activationId});
   continue;
  }
  if(e.markedBefore!==true){note(c,e,e.markedBefore===false?'excluded':'unknown','nightmare mark','Explicit marked state immediately before this hit required.');continue;}
  const current=e.snapshot.targets.find(t=>t.id===e.targetId)!;
  if(!priority(current)){note(c,e,'unknown','nightmare mark','Current marked target category no longer boss/elite; transition not established.');continue;}
  const factor=1+(w.pairActive?p.setDmg:p.dmg);
  emit(c,e,'modeled',{kind:'modifier',mechanic:'nightmare marked damage',targetId:e.targetId,factor,activationId:e.activationId,
   ...(e.damageBeforeMark===undefined?{}:{base:e.damageBeforeMark,incrementDamage:e.damageBeforeMark*(factor-1),resultDamage:e.damageBeforeMark*factor})});
  if(e.critical!==true){note(c,e,e.critical===false?'excluded':'unknown','nightmare splash','Explicit actual critical hit required; no generated RNG.');continue;}
  if(!procReady(c,e,w))continue;
  w.lastProc=e.time; // unknown splash operands must not imply no proc opportunity
  if(e.actualHitBasis===undefined||e.critFraction===undefined||e.carry===undefined){note(c,e,'eligible','nightmare splash','Explicit actual hit basis, normalized crit fraction and confirmed raw carry or confirmed none required; not inferred from mark increment.');continue;}
  const carry=e.carry.kind==='confirmed'?e.carry.rawDamage:0;
  if(e.carry.kind==='confirmed'&&(e.carry.oldestTime>e.time+EPS||e.time-e.carry.oldestTime>2+EPS)){note(c,e,'unknown','nightmare carry','Confirmed carry must be within documented two-second window.');continue;}
  const splash=e.splash;
  if(!splash?.selectionConfirmed||!splash.geometryConfirmed||!splash.snapshot.complete){note(c,e,'unknown','nightmare splash selection','Explicit confirmed complete splash target snapshot, geometry and selected IDs required.');continue;}
  const anchor=splash.snapshot.targets.find(t=>t.id===e.targetId);
  if(!anchor?.alive||!priority(anchor)||radiusFrom(current,anchor)>EPS){note(c,e,'unknown','nightmare splash geometry','Marked target position/category must match hit snapshot; no alternate splash center inferred.');continue;}
  if(splash.selectedIds.length>p.bounce||splash.selectedIds.includes(e.targetId)){note(c,e,'excluded','nightmare splash selection','Selected list exceeds registered bounce or includes triggering target.');continue;}
  const neighbors=splash.selectedIds.map(id=>splash.snapshot.targets.find(t=>t.id===id));
  if(neighbors.some(t=>!t||!t.alive||radiusFrom(anchor,t)>p.range+EPS||!e.snapshot.targets.some(now=>now.id===t.id&&now.alive&&now.kind===t.kind&&radiusFrom(now,t)<=EPS))){note(c,e,'unknown','nightmare splash geometry','Selected neighbor absent, dead or outside confirmed registered-range scenario; actual splash radius semantics unresolved.');continue;}
  const critFactor=1+e.critFraction*p.xK,base=e.actualHitBasis+carry*p.ov,amount=base*p.pct*critFactor;
  if(!Number.isFinite(amount)){note(c,e,'unknown','nightmare splash','Nonfinite supplied operand product.');continue;}
  for(const targetId of splash.selectedIds)emit(c,e,'modeled',{kind:'damage',mechanic:'nightmare critical splash',targetId,triggeringTargetId:e.targetId,base:e.actualHitBasis,multiplier:p.pct,amount,activationId:e.activationId,
   carryRaw:carry,carryFactor:p.ov,critFraction:e.critFraction,critFactor});
  if(splash.selectedIds.length<Math.min(p.soloN,p.bounce))note(c,e,'eligible','nightmare solo return','Missing-neighbor return registered; not included in this target-selection reference; no synthetic solo damage.',{operands:{selected:splash.selectedIds.length,solo:p.solo,soloN:p.soloN}});
 }
 return {schema:EXPLICIT_TARGET_REFERENCE_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations};
}
