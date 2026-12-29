/** Final reactive group: isolated registration-level reference events.
 * No V2/HP/inventory/history mutation, inferred enemy death, set scheduling,
 * cooldown phase, charm AI, hit feedback or aggregate DPS. */
import {cardAbilities} from './card-combat-score.ts';
import {cardAbilityText,HERO_BASE_CARD} from './card-abilities.ts';
import descriptions from './data/hans-mvp-descriptions.json' with {type:'json'};
import expansion from './data/hans-card-sets.json' with {type:'json'};
import numericReference from './data/hans-20261229-v1-card-params.json' with {type:'json'};

export const EFFECT_FINAL_REACTIVE_SCHEMA='jerry-effect-final-reactive-v3.1' as const;
export const EFFECT_FINAL_REACTIVE_IDS=[4590,4674,4676,4690,4692] as const;
export type FinalReactiveId=typeof EFFECT_FINAL_REACTIVE_IDS[number];
type Mode='ordinary'|'pvp'|'guild-war'|'battlefield'|'world-boss';
export type FinalReactiveCardInput={slotId:string;catalogId:number;level:number};
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type Kind='normal'|'elite'|'boss';
type Target={id:string;kind:Kind;alive:boolean;distance:number};
type Area={centerId:string;targets:readonly Target[]};
type MarkBefore={stacks:number;active:boolean};
export type FinalReactiveEvent=Common&(
 {kind:'start'}|
 {kind:'hit';eligible:boolean;targetId:string;targetKind:Kind;targetAlive:boolean;
  nightmareBefore?:MarkBefore;charmRoll?:number;activeCharmIds?:readonly string[]}|
 {kind:'kill';eligible:boolean;targetId:string;targetKind:Kind;
  /** Explicit S10 targets after this specific kill, each actual pre-mark state. */
  s10Targets?:readonly (Target&{before:MarkBefore})[]}|
 {kind:'hurt';eligible:boolean;maxHp?:number;hpBefore?:number;
  energyBefore?:number;damageBasis?:{amount:number;kind:'actual-hp-loss'|'damage-before-effect'|'independent-observed-base'};
  shieldDischargeConfirmed?:boolean;shieldAmountConfirmed?:number;blessingArea?:Area;
  angerCountBefore?:number;angerReadyBefore?:boolean}|
 {kind:'basic-hit';eligible:boolean;targetId:string;triggerEventId:string;
  hitDamageBeforeEffect?:number;splashTargets?:readonly {id:string;alive:boolean;confirmedEligible:boolean}[]}|
 {kind:'s6-form';eligible:boolean;confirmedActive:boolean}|
 {kind:'fatal';eligible:boolean;fatalConfirmed:boolean;hpBefore?:number;maxHp?:number;damageBeforeEffect?:number;
  undyingReadyBefore?:boolean;s6FormEventId?:string}|
 {kind:'lifesteal-hit';eligible:boolean;triggerEventId:string;hitDamage?:number;hpBefore?:number;maxHp?:number;appliedHealConfirmed?:number}|
 {kind:'undying-expire';eligible:boolean;triggerEventId:string;hpBefore?:number;maxHp?:number;fellConfirmed?:boolean}
);
export type FinalReactiveScenario={schema:typeof EFFECT_FINAL_REACTIVE_SCHEMA;mode:Mode;cards:readonly FinalReactiveCardInput[];events:readonly FinalReactiveEvent[]};
type Provenance={numericReference:string;descriptionVersion:string;descriptionSourceSha:string;descriptionSource:string;runtimeVerified:false;setReference?:{source:string;version:string;sha256:string}};
type Resolved=FinalReactiveCardInput&{registryId:number;canonicalId:FinalReactiveId;parameters:Readonly<Record<string,number>>;description:string;provenance:Provenance};
type Detail=
 {kind:'eligibility';mechanic:string;reason:string;operands?:Readonly<Record<string,number>>}|
 {kind:'count';mechanic:string;before:number;after:number;threshold:number;targetId?:string;source?:'card-hit'|'S10-kill';registeredDuration?:number}|
 {kind:'control';mechanic:'sleep'|'charm';targetId:string;duration:number;until:number}|
 {kind:'modifier';mechanic:'nightmare target damage taken'|'anger damage';factor:number;duration:number;until:number;targetId?:string}|
 {kind:'energy';mechanic:string;before:number;damageBasis:number;basisKind:string;storedFraction:number;candidateAdded:number;capacity:number;candidateAfter:number;overflow:number}|
 {kind:'shield';mechanic:string;confirmedAmount:number;storedCapacity:number}|
 {kind:'state';mechanic:'anger window'|'undying window';duration:number;until:number;triggerEventId:string;lifestealRate?:number;hpThreshold?:number}|
 {kind:'damage';mechanic:string;targetId:string;amount:number;base:number;baseKind:string;multiplier:number;radius?:number;centerId?:string;triggerEventId?:string}|
 {kind:'lifesteal';mechanic:string;damageBase:number;rate:number;requestedHp:number;maxMissingHp?:number;appliedHpConfirmed?:number}|
 {kind:'survival';mechanic:'undying expiry';hp:number;maxHp:number;hpRatio:number;threshold:number;condition:'below-threshold'|'threshold-met';fellConfirmed?:boolean};
type Status='modeled'|'eligible'|'unknown'|'excluded';
export type FinalReactiveTrace={ordinal:number;eventId:string;time:number;evidence:Common['evidence'];cardId:number;slotId:string;catalogId:number;registryId:number;canonicalId:FinalReactiveId;level:number;status:Status;detail:Detail;parameters:Resolved['parameters'];provenance:Provenance};
export type FinalReactiveResult={schema:typeof EFFECT_FINAL_REACTIVE_SCHEMA;mode:Mode;referenceOnly:true;cards:readonly Resolved[];unresolved:readonly {card:FinalReactiveCardInput;reason:string}[];rows:readonly FinalReactiveTrace[];limitations:readonly string[]};
const IDS=EFFECT_FINAL_REACTIVE_IDS as readonly number[],EPS=1e-8;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const integer=(x:unknown):x is number=>finite(x)&&Number.isInteger(x);
const optionalNumber=(x:unknown)=>x===undefined||finite(x);
const optionalBool=(x:unknown)=>x===undefined||typeof x==='boolean';
const targetKind=(x:unknown)=>['normal','elite','boss'].includes(String(x));
const canonical=(id:number)=>HERO_BASE_CARD[id%1_000_000]??id%1_000_000;
const setReference={source:'local audited hans-card-sets.json',version:expansion.version,sha256:'82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f'};
const keys:Record<FinalReactiveId,readonly string[]>={4590:['stacks','secs','sleep','amp','ampSecs'],4674:['chance','secs','maxN'],4676:['absorb','cap','mult','r'],4690:['n','secs','dmg','splash','cd'],4692:['secs','ls','hp','cd']};
function resolve(c:FinalReactiveCardInput):Resolved|null{
 const registryId=c.catalogId%1_000_000,id=canonical(c.catalogId) as FinalReactiveId;
 if(!IDS.includes(id)||registryId!==id||c.catalogId!==registryId)return null;
 const p=cardAbilities[id]?.levels[c.level-1],description=cardAbilityText(id,c.level);
 if(!p||!description||!keys[id].every(k=>finite(p[k])))return null;
 const evidence=id===4590?{descriptionVersion:descriptions.version,descriptionSourceSha:descriptions.soulSha256,descriptionSource:'HANS registered display descriptions'}:
 {descriptionVersion:expansion.version,descriptionSourceSha:setReference.sha256,descriptionSource:setReference.source};
 return Object.freeze({...c,registryId,canonicalId:id,parameters:Object.freeze({...p}),description,provenance:Object.freeze({numericReference:numericReference.baselineSha256,...evidence,setReference,runtimeVerified:false as const})});
}
const validTargetList=(xs:readonly Target[])=>Array.isArray(xs)&&xs.length<=200&&new Set(xs.map(t=>t.id)).size===xs.length&&xs.every(t=>typeof t.id==='string'&&!!t.id&&typeof t.alive==='boolean'&&targetKind(t.kind)&&finite(t.distance));
const validArea=(a:Area|undefined)=>a===undefined||!!a&&typeof a.centerId==='string'&&!!a.centerId&&validTargetList(a.targets);
const validMark=(m:MarkBefore|undefined)=>m===undefined||!!m&&integer(m.stacks)&&typeof m.active==='boolean';
const validHp=(hp:number|undefined,max:number|undefined)=>optionalNumber(hp)&&optionalNumber(max)&&max!==0&&(hp===undefined||max===undefined||hp<=max);
function validate(s:FinalReactiveScenario){
 if(s.schema!==EFFECT_FINAL_REACTIVE_SCHEMA||!['ordinary','pvp','guild-war','battlefield','world-boss'].includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.cards.some(c=>!c.slotId||!Number.isSafeInteger(c.catalogId)||c.catalogId<=0||!Number.isInteger(c.level)||c.level<1||c.level>22))throw Error('Invalid final reactive scenario');
 let time=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(!e.id||ids.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||
   !['start','hit','kill','hurt','basic-hit','s6-form','fatal','lifesteal-hit','undying-expire'].includes(e.kind))throw Error('Invalid final reactive event order');
  ids.add(e.id);time=e.time;if(e.kind==='start')continue;
  if(typeof e.eligible!=='boolean')throw Error('Invalid event eligibility');
  if(e.kind==='hit'&&(!e.targetId||!targetKind(e.targetKind)||typeof e.targetAlive!=='boolean'||!validMark(e.nightmareBefore)||e.charmRoll!==undefined&&(!finite(e.charmRoll)||e.charmRoll>=1)||e.activeCharmIds!==undefined&&(!Array.isArray(e.activeCharmIds)||e.activeCharmIds.length>100||new Set(e.activeCharmIds).size!==e.activeCharmIds.length||e.activeCharmIds.some((id:unknown)=>typeof id!=='string'||!id))))throw Error('Invalid hit operands');
  if(e.kind==='kill'&&(!e.targetId||!targetKind(e.targetKind)||e.s10Targets!==undefined&&(!validTargetList(e.s10Targets)||!e.s10Targets.every((t:Target&{before:MarkBefore})=>!!t.before&&validMark(t.before)))))throw Error('Invalid kill operands');
  if(e.kind==='hurt'&&(!validHp(e.hpBefore,e.maxHp)||!optionalNumber(e.energyBefore)||!optionalNumber(e.shieldAmountConfirmed)||!optionalBool(e.shieldDischargeConfirmed)||!validArea(e.blessingArea)||
   e.damageBasis!==undefined&&(!e.damageBasis||!finite(e.damageBasis.amount)||!['actual-hp-loss','damage-before-effect','independent-observed-base'].includes(e.damageBasis.kind))||
   e.damageBasis?.kind==='actual-hp-loss'&&e.hpBefore!==undefined&&e.damageBasis.amount>e.hpBefore||
   e.angerCountBefore!==undefined&&!integer(e.angerCountBefore)||!optionalBool(e.angerReadyBefore)))throw Error('Invalid hurt operands');
  if(e.kind==='basic-hit'&&(!e.targetId||!e.triggerEventId||!optionalNumber(e.hitDamageBeforeEffect)||e.splashTargets!==undefined&&(!Array.isArray(e.splashTargets)||e.splashTargets.length>200||new Set(e.splashTargets.map((t:{id:string})=>t.id)).size!==e.splashTargets.length||e.splashTargets.some((t:{id:string;alive:boolean;confirmedEligible:boolean})=>!t.id||typeof t.alive!=='boolean'||typeof t.confirmedEligible!=='boolean'))))throw Error('Invalid splash operands');
  if(e.kind==='s6-form'&&typeof e.confirmedActive!=='boolean')throw Error('Invalid set window');
  if(e.kind==='fatal'&&(typeof e.fatalConfirmed!=='boolean'||!validHp(e.hpBefore,e.maxHp)||!optionalNumber(e.damageBeforeEffect)||!optionalBool(e.undyingReadyBefore)||e.s6FormEventId!==undefined&&!e.s6FormEventId))throw Error('Invalid fatal operands');
  if(e.kind==='lifesteal-hit'&&(!e.triggerEventId||!validHp(e.hpBefore,e.maxHp)||!optionalNumber(e.hitDamage)||!optionalNumber(e.appliedHealConfirmed)))throw Error('Invalid lifesteal operands');
  if(e.kind==='undying-expire'&&(!e.triggerEventId||!validHp(e.hpBefore,e.maxHp)||!optionalBool(e.fellConfirmed)))throw Error('Invalid expiry operands');
 }
}
const limitations=[
 'Project numeric registration and local descriptions only; not verified same-version Jerry runtime.',
 'No initial cooldown, target HP, mark/energy/charm state, anger count or eligible fatality invented.',
 'S10 marks only on confirmed explicit kill targets and distinct four-member set; S6 conditions on explicit observed/scenario form events, no duplicate set-wide scheduler/buff.',
 'Card 4590 sleep is nonboss; boss damage-amplification scope and simultaneous repeat/reset require evidence. Card 4674 no generated charm damage/AI.',
 'Shield amount and applied healing/death are independent observed/scenario fields; storage is not mitigation.',
 'All damage, control, state, shield, survival and lifesteal rows are independent reference traces; no aggregate DPS or V2 mutation.'
] as const;
export function replayFinalReactive(s:FinalReactiveScenario):FinalReactiveResult{
 validate(s);
 const cards:Resolved[]=[],unresolved:FinalReactiveResult['unresolved'][number][]=[],rows:FinalReactiveTrace[]=[],groups=new Map<number,FinalReactiveCardInput[]>(),selected=new Map<FinalReactiveId,Resolved>();
 for(const input of s.cards){const id=canonical(input.catalogId);groups.set(id,[...(groups.get(id)??[]),input]);}
 for(const [id,inputs] of groups){if(!IDS.includes(id))continue;for(const input of inputs){const c=resolve(input);if(!c){unresolved.push({card:input,reason:'Exact ordinary identity/rank not established; no hero/raid fallback.'});continue;}cards.push(c);
  if(inputs.length!==1){unresolved.push({card:input,reason:'Duplicate/mixed variant interaction unknown.'});continue;}selected.set(c.canonicalId,c);}}
 const emit=(c:Resolved,e:FinalReactiveEvent,status:Status,detail:Detail)=>rows.push({ordinal:rows.length+1,eventId:e.id,time:e.time,evidence:e.evidence,cardId:c.catalogId,slotId:c.slotId,catalogId:c.catalogId,registryId:c.registryId,canonicalId:c.canonicalId,level:c.level,status,detail,parameters:c.parameters,provenance:c.provenance});
 const note=(c:Resolved,e:FinalReactiveEvent,status:Status,mechanic:string,reason:string,operands?:Readonly<Record<string,number>>)=>emit(c,e,status,{kind:'eligibility',mechanic,reason,...(operands?{operands}:{})});
 const setInfo=(id:string)=>{
  const set=expansion.sets.find(x=>x.id===id)!;
  const exact=set.members.filter(mid=>groups.get(mid)?.length===1&&groups.get(mid)![0].catalogId===mid);
  return {set,exact:exact.length,mixed:set.members.some(mid=>groups.has(mid)&&!exact.includes(mid))};
 };
 const s10=setInfo('S10'),s6=setInfo('S6'),s2=setInfo('S2'),s4=setInfo('S4'),s1=setInfo('S1'),s11=setInfo('S11');
 const blessingPair=groups.has(4349),s4PairCount=s4.set.pairs?.filter(pair=>pair.every(id=>groups.get(id)?.length===1&&groups.get(id)![0].catalogId===id)).length??0;
 function mark(c:Resolved,e:FinalReactiveEvent,id:string,kind:Kind,before:MarkBefore|undefined,source:'card-hit'|'S10-kill'){
  const p=c.parameters;
  if(!before||!before.active&&before.stacks!==0||before.stacks>=p.stacks){note(c,e,'unknown','nightmare mark','Exact active pre-stack count/reset state required.');return;}
  const after=before.stacks+1;
  emit(c,e,'modeled',{kind:'count',mechanic:'nightmare mark',before:before.stacks,after,threshold:p.stacks,targetId:id,source,registeredDuration:p.secs});
  if(after===p.stacks){
   if(kind==='boss')note(c,e,'unknown','nightmare mark boss amp','Boss cannot be put to sleep; exact amplification eligibility for boss not separately established.',{amp:p.amp,ampSecs:p.ampSecs});
   else{
    emit(c,e,'modeled',{kind:'control',mechanic:'sleep',targetId:id,duration:p.sleep,until:e.time+p.sleep});
    emit(c,e,'modeled',{kind:'modifier',mechanic:'nightmare target damage taken',targetId:id,factor:1+p.amp,duration:p.ampSecs,until:e.time+p.ampSecs});
   }
   if(s11.exact>=2||s11.mixed)note(c,e,'unknown','S11 nightmare repeat','S11 damage-mechanism repeat scope for mark/control is not established; no extra stack or damage.');
  }
 }
 const windows:{anger:{triggerEventId:string;until:number}|null;undying:{triggerEventId:string;until:number}|null;form:{triggerEventId:string;until:number}|null;lastAnger:number|null;lastUndying:number|null}={anger:null,undying:null,form:null,lastAnger:null,lastUndying:null};
 for(const e of s.events){
  if(e.kind==='start')continue;
  if(s.mode!=='ordinary'){
   for(const c of selected.values())note(c,e,c.canonicalId===4674&&['pvp','battlefield','world-boss'].includes(s.mode)?'excluded':'unknown','scene restrictions',c.canonicalId===4674&&['pvp','battlefield','world-boss'].includes(s.mode)?'Charm explicitly disabled in this scene.':'Mode-specific behavior not independently established.');continue;
  }
  if(!e.eligible){for(const c of selected.values())note(c,e,'excluded','event eligibility','Caller excluded this event; no state advanced.');continue;}
  if(e.kind==='hit'){
   const nightmare=selected.get(4590),charm=selected.get(4674);
   if(nightmare){
    if(!e.targetAlive)note(nightmare,e,'excluded','nightmare mark','Target not alive.');
    else mark(nightmare,e,e.targetId,e.targetKind,e.nightmareBefore,'card-hit');
   }
   if(charm){
    const p=charm.parameters;
    if(!e.targetAlive||e.targetKind==='boss')note(charm,e,'excluded','charm','Dead target or boss not eligible.');
    else if(s2.exact>=3||s2.mixed)note(charm,e,'unknown','charm factory set','S2 cap interaction with charm not established.');
    else if(e.activeCharmIds===undefined)note(charm,e,'unknown','charm','Explicit currently charmed target IDs required; cannot infer capacity.');
    else if(e.activeCharmIds.includes(e.targetId))note(charm,e,'unknown','charm refresh','Target already charmed; refresh/replacement policy unknown.');
    else if(e.activeCharmIds.length>=p.maxN)note(charm,e,'excluded','charm','Supplied active charm count at cap; no replacement inferred.');
    else if(e.charmRoll===undefined)note(charm,e,'eligible','charm','Independent roll required.',{chance:p.chance});
    else if(e.charmRoll>=p.chance)note(charm,e,'excluded','charm','Supplied roll outside trigger chance.',{chance:p.chance});
    else emit(charm,e,'modeled',{kind:'control',mechanic:'charm',targetId:e.targetId,duration:p.secs,until:e.time+p.secs});
   }
   continue;
  }
  if(e.kind==='kill'){
   const nightmare=selected.get(4590);if(!nightmare)continue; // Standalone S10 set engine is not duplicated.
   if(s10.exact<4||s10.mixed){if(e.s10Targets!==undefined)note(nightmare,e,'unknown','S10 mark','Exact distinct four-member S10 requirement not established.');continue;}
   if(e.s10Targets===undefined){note(nightmare,e,'eligible','S10 mark','Explicit live target list/distance from actual killed enemy and current mark states required.');continue;}
   const radius=s10.set.params?.r;
   if(!finite(radius)){note(nightmare,e,'unknown','S10 mark','Registered radius unavailable.');continue;}
   const list=e.s10Targets.filter(t=>t.alive&&t.id!==e.targetId&&t.distance<=radius+EPS);
   if(!list.length)note(nightmare,e,'excluded','S10 mark','No eligible supplied target in radius.');
   for(const t of list)mark(nightmare,e,t.id,t.kind,t.before,'S10-kill');
   continue;
  }
  if(e.kind==='hurt'){
   const blessing=selected.get(4676),anger=selected.get(4690);
   if(blessing){
    const p=blessing.parameters;
    if(s2.exact>=3||s2.mixed)note(blessing,e,'unknown','blessing factory set','S2 area/counter effect interaction unresolved.');
    else if(e.maxHp===undefined||e.energyBefore===undefined||e.damageBasis===undefined)note(blessing,e,'unknown','blessing storage','Explicit max HP, pre-storage amount and incoming damage basis required.');
    else{
     const capacity=e.maxHp*p.cap;
     if(e.energyBefore>=capacity-EPS)note(blessing,e,'unknown','blessing storage','Prior energy at/above cap; previous shield/discharge/reset unresolved.',{capacity,before:e.energyBefore});
     else{
      const added=e.damageBasis.amount*p.absorb,candidate=Math.min(capacity,e.energyBefore+added);
      emit(blessing,e,'modeled',{kind:'energy',mechanic:'blessing storage (not mitigation)',before:e.energyBefore,damageBasis:e.damageBasis.amount,basisKind:e.damageBasis.kind,storedFraction:p.absorb,candidateAdded:added,capacity,candidateAfter:candidate,overflow:Math.max(0,e.energyBefore+added-capacity)});
      if(candidate>=capacity-EPS){
       if(e.shieldDischargeConfirmed!==true)note(blessing,e,'eligible','blessing full slot','Capacity reached; actual shield/discharge event must be explicitly confirmed.',{capacity});
       else{
        if(e.shieldAmountConfirmed===undefined)note(blessing,e,'eligible','blessing shield','Shield grant documented; actual shield amount/conversion/expiry not established.',{capacity});
        else emit(blessing,e,'modeled',{kind:'shield',mechanic:'caller-confirmed blessing shield',confirmedAmount:e.shieldAmountConfirmed,storedCapacity:capacity});
        if(blessingPair||s4PairCount>=3||s4.mixed)note(blessing,e,'unknown','S4 blessing damage','Bloodline pair/3-pair/5-pair damage composition or repeat not integrated; no duplicate set damage.');
        else if(!e.blessingArea)note(blessing,e,'unknown','blessing discharge','Actual effect center and live target distances required.');
        else{
         const targets=e.blessingArea.targets.filter(t=>t.alive&&t.distance<=p.r+EPS);
         if(!targets.length)note(blessing,e,'excluded','blessing discharge','No supplied live target in radius.');
         for(const t of targets)emit(blessing,e,'modeled',{kind:'damage',mechanic:'blessing discharge',targetId:t.id,amount:capacity*p.mult,base:capacity,baseKind:'confirmed full stored energy',multiplier:p.mult,radius:p.r,centerId:e.blessingArea.centerId});
        }
        if(s1.exact>=3||s1.mixed)note(blessing,e,'eligible','S1 experiment set','Separate random experiment skills/buff not duplicated.');
       }
      }else if(e.shieldDischargeConfirmed===true)note(blessing,e,'unknown','blessing discharge','Supplied discharge conflicts with candidate capacity.');
     }
    }
   }
   if(anger){
    const p=anger.parameters,before=e.angerCountBefore;
    if(before===undefined||before>=p.n)note(anger,e,'unknown','anger counter','Exact eligible pre-hit counter required; pending/reset behavior unresolved.');
    else{
     emit(anger,e,'modeled',{kind:'count',mechanic:'anger hurt count',before,after:before+1,threshold:p.n});
     if(before+1===p.n){
      if(e.angerReadyBefore!==true)note(anger,e,e.angerReadyBefore===false?'excluded':'unknown','anger cooldown','Exact readiness required; first phase and cooldown count carry not inferred.');
      else if(windows.lastAnger!==null&&e.time-windows.lastAnger<p.cd-EPS)note(anger,e,'unknown','anger cooldown','Supplied readiness conflicts with registered cooldown spacing.',{cd:p.cd});
      else{
       windows.lastAnger=e.time;windows.anger={triggerEventId:e.id,until:e.time+p.secs};
       emit(anger,e,'modeled',{kind:'state',mechanic:'anger window',duration:p.secs,until:windows.anger.until,triggerEventId:e.id});
       emit(anger,e,'modeled',{kind:'modifier',mechanic:'anger damage',factor:1+p.dmg,duration:p.secs,until:windows.anger.until});
       if(s6.exact>=2||s6.mixed)note(anger,e,'eligible','S6 anger interaction','S6 two-member stack speed applies to 4990 embodiment, not anger count; extra form/stack effects not duplicated.');
      }
     }
    }
   }
   continue;
  }
  if(e.kind==='basic-hit'){
   const c=selected.get(4690);if(!c)continue;const p=c.parameters,w=windows.anger;
   if(!w||w.triggerEventId!==e.triggerEventId||e.time>=w.until-EPS){note(c,e,'unknown','anger splash','Explicit matching active anger window required.');continue;}
   if(e.hitDamageBeforeEffect===undefined||e.splashTargets===undefined){note(c,e,'eligible','anger splash','Explicit basic-hit pre-effect basis and confirmed eligible splash targets required; no guessed radius.',{splash:p.splash});continue;}
   const targets=e.splashTargets.filter(t=>t.id!==e.targetId&&t.alive&&t.confirmedEligible);
   if(!targets.length)note(c,e,'excluded','anger splash','No supplied eligible other live targets.');
   for(const t of targets)emit(c,e,'modeled',{kind:'damage',mechanic:'anger basic splash',targetId:t.id,amount:e.hitDamageBeforeEffect*p.splash,base:e.hitDamageBeforeEffect,baseKind:'explicit basic hit',multiplier:p.splash,triggerEventId:e.triggerEventId});
   continue;
  }
  if(e.kind==='s6-form'){
   const c=selected.get(4692);if(!c)continue;
   if(s6.exact!==4||s6.mixed||!e.confirmedActive){note(c,e,'unknown','S6 demon form','Exact four-member set and explicit active form event required.');continue;}
   if(windows.form&&e.time<windows.form.until-EPS){note(c,e,'unknown','S6 demon form','Overlapping form event; priority not established.');continue;}
   windows.form={triggerEventId:e.id,until:e.time+10};
   note(c,e,'eligible','S6 demon form','Caller-confirmed form window recorded for fatal condition only; no duplicated set-wide buff, bolts, 90-second scheduler or skill odds.',{secs:10});
   continue;
  }
  const undying=selected.get(4692);if(!undying)continue;const p=undying.parameters;
  if(e.kind==='fatal'){
   if(!e.fatalConfirmed||e.hpBefore===0||e.hpBefore!==undefined&&e.damageBeforeEffect!==undefined&&e.damageBeforeEffect<e.hpBefore-EPS){note(undying,e,'excluded','fatal eligibility','Explicit fatal event not confirmed or HP/damage operands contradict fatality.');continue;}
   const linked=windows.form&&e.s6FormEventId===windows.form.triggerEventId&&e.time<windows.form.until-EPS;
   if(e.s6FormEventId!==undefined&&!linked){note(undying,e,'unknown','S6 fatal link','No matching confirmed active form event; no special trigger inferred.');continue;}
   if(linked)note(undying,e,'eligible','S6 fatal link','Actual fatal event inside confirmed S6 form; direct-trigger relationship registered, cooldown bypass/priority not established.');
   if(e.undyingReadyBefore!==true){note(undying,e,linked?'unknown':e.undyingReadyBefore===false?'excluded':'unknown','undying cooldown','Exact readiness required; no inferred first phase or S6 cooldown bypass.');continue;}
   if(windows.lastUndying!==null&&e.time-windows.lastUndying<p.cd-EPS){note(undying,e,'unknown','undying cooldown','Supplied readiness conflicts with registered cooldown spacing.',{cd:p.cd});continue;}
   windows.lastUndying=e.time;windows.undying={triggerEventId:e.id,until:e.time+p.secs};
   emit(undying,e,'modeled',{kind:'state',mechanic:'undying window',duration:p.secs,until:windows.undying.until,triggerEventId:e.id,lifestealRate:p.ls,hpThreshold:p.hp});
  }else if(e.kind==='lifesteal-hit'){
   const w=windows.undying;
   if(!w||w.triggerEventId!==e.triggerEventId||e.time>=w.until-EPS){note(undying,e,'unknown','undying lifesteal','Explicit matching active undying window required.');continue;}
   if(e.hitDamage===undefined){note(undying,e,'eligible','undying lifesteal','Explicit actual eligible damage basis required.',{rate:p.ls});continue;}
   const requested=e.hitDamage*p.ls,missing=e.hpBefore!==undefined&&e.maxHp!==undefined?e.maxHp-e.hpBefore:undefined;
   if(e.appliedHealConfirmed!==undefined&&(e.appliedHealConfirmed>requested+EPS||missing!==undefined&&e.appliedHealConfirmed>missing+EPS)){note(undying,e,'unknown','undying lifesteal','Supplied heal conflicts with candidate request or missing HP; effects/cap not inferred.',{requested});continue;}
   emit(undying,e,'modeled',{kind:'lifesteal',mechanic:'undying lifesteal request, not automatic HP change',damageBase:e.hitDamage,rate:p.ls,requestedHp:requested,...(missing===undefined?{}:{maxMissingHp:missing}),...(e.appliedHealConfirmed===undefined?{}:{appliedHpConfirmed:e.appliedHealConfirmed})});
  }else if(e.kind==='undying-expire'){
   const w=windows.undying;
   if(!w||w.triggerEventId!==e.triggerEventId||Math.abs(e.time-w.until)>EPS){note(undying,e,'unknown','undying expiry','Explicit expiry must match active window; death not generated.');continue;}
   windows.undying=null;
   if(e.hpBefore===undefined||e.maxHp===undefined){note(undying,e,'unknown','undying expiry','Exact HP and max HP at expiry required; no outcome inferred.');continue;}
   const ratio=e.hpBefore/e.maxHp,below=ratio<p.hp;
   if(e.fellConfirmed!==undefined&&e.fellConfirmed!==below){note(undying,e,'unknown','undying expiry','Supplied outcome conflicts with described threshold; external interactions unresolved.',{ratio,threshold:p.hp});continue;}
   emit(undying,e,'modeled',{kind:'survival',mechanic:'undying expiry',hp:e.hpBefore,maxHp:e.maxHp,hpRatio:ratio,threshold:p.hp,condition:below?'below-threshold':'threshold-met',...(e.fellConfirmed===undefined?{}:{fellConfirmed:e.fellConfirmed})});
  }
 }
 return {schema:EFFECT_FINAL_REACTIVE_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations};
}
