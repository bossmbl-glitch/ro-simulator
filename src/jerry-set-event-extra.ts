import type {SetMembership,SetMode} from './jerry-set-model.ts';
import {JERRY_SET_REFERENCE} from './jerry-set-model.ts';
import {immutableJson} from './version-core.ts';
import {chapterSets} from './card-abilities.ts';

/** Standalone documented-event contracts; no generated schedules or random rolls.
 * Every event, source card version, damage basis and target is explicit input. */
export const JERRY_SET_EXTRA_REFERENCE=JERRY_SET_REFERENCE;
type Family='S1'|'S2'|'S3'|'S4'|'S10'|'S11';
type Basis=Readonly<{amount:number;targetIds:readonly string[]}>;
type Source=Readonly<{eventId:string;cardKey:string;originalMechanism:boolean;damage?:Basis}>;
type Event=(
 | {setId:'S1';kind:'experiment-opportunity';lastOpportunityAt?:number;observedOpportunity?:boolean;selectedSkill?:string}
 | {setId:'S1';kind:'experiment-buff';completedAt?:number;allSixConfirmed?:boolean}
 | {setId:'S2';kind:'construct-cap';category?:'summon'|'turret'|'area'|'other';eligibleCardMechanism?:boolean;baseCap?:number}
 | {setId:'S2';kind:'overclock-opportunity';lastOpportunityAt?:number;observedOpportunity?:boolean}
 | {setId:'S2';kind:'overclock-mechanism';startedAt?:number;eligibleMiniBoss?:boolean;parameter:'cooldown'|'count';baseValue?:number;activeCooldown?:boolean}
 | {setId:'S3';kind:'quicksand-create';killId?:string;confirmedKill?:boolean;enemyKind?:'normal'|'elite'|'boss'}
 | {setId:'S3';kind:'storm-opportunity';lastOpportunityAt?:number;observedOpportunity?:boolean;zoneId?:string}
 | {setId:'S3';kind:'zone-tick';tickId?:string;zone?:{id:string;kind:'quicksand'|'storm';startedAt:number};lastTickAt?:number;basis?:Basis}
 | {setId:'S3';kind:'storm-buff';startedAt?:number;}
 | {setId:'S4';kind:'enhanced-damage'|'enhanced-repeat';source?:Source;roll?:number}
 | {setId:'S10';kind:'nightmare-kill';killId?:string;confirmedKill?:boolean;nearby?:readonly {id:string;distance:number;activeMarks:number}[];nightmareCardEquipped?:boolean;markStateConfirmed?:boolean}
 | {setId:'S11';kind:'king-repeat';source?:Source;roll?:number}
) & {time:number};
export type SetExtraInput=Readonly<Event>;
export type SetExtraOperation=
 | {kind:'experiment-eligibility';skills:readonly string[];selection:'one'|'sequence';intervalSeconds:number;selectedSkill?:string}
 | {kind:'damage-modifier';fraction:number;activeUntil:number}
 | {kind:'incoming-reduction';fraction:number;activeUntil:number}
 | {kind:'construct-cap';category:string;value:number}
 | {kind:'overclock-window';startedAt:number;endsAt:number}
 | {kind:'mechanism-parameter';parameter:'cooldown'|'count';value:number}
 | {kind:'zone-create';zone:'quicksand'|'storm';id:string;startedAt:number;endsAt:number;radius:number;intervalSeconds:number;center:'killed-enemy'|'self'}
 | {kind:'slow-eligibility';target:'non-boss';enabled:boolean}
 | {kind:'damage-event';mechanism:'quicksand'|'storm'|'enhanced-repeat'|'king-repeat'|'enhanced-damage';sourceEventId:string;basis:number;multiplier:number;damagePerTarget:number;targetIds:readonly string[];repeat:boolean}
 | {kind:'nightmare-mark';targetId:string;from:number;to:number}
 | {kind:'target-vulnerability';targetId:string;fraction:number;activeUntil:number};
export type SetExtraResult=Readonly<{setId:Family;tier:number|null;status:'active'|'inactive'|'unknown'|'rule-only';reason:string;operation:SetExtraOperation|null}>;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const nn=(x:unknown):x is number=>finite(x)&&x>=0;
const before=(x:unknown,t:number):x is number=>nn(x)&&x<=t;
const integer=(x:unknown):x is number=>nn(x)&&Number.isSafeInteger(x);
const rollValid=(x:unknown):x is number=>nn(x)&&x<1;
const basisValid=(x:Basis|undefined):x is Basis=>!!x&&nn(x.amount)&&x.targetIds.length>0&&x.targetIds.every(id=>typeof id==='string'&&!!id)&&new Set(x.targetIds).size===x.targetIds.length;
const skills=['劍士斬擊波','盜賊碎甲','商人推車爆炸','法師暴風雪','服事護盾','弓手彈跳'] as const;
const enhancedIds=Object.freeze((chapterSets.find(s=>s.id==='S4') as unknown as {pairs:number[][]}).pairs.map(p=>p[1]));

export function evaluateJerrySetExtra(memberships:readonly SetMembership[],mode:SetMode,input:SetExtraInput):readonly SetExtraResult[]{
 if(!nn(input.time))throw Error('Invalid explicit set event time');
 const m=memberships.find(s=>s.kind==='group'&&s.setId===input.setId);
 const tiers=m?.activatedTiers??[],top=tiers.length?Math.max(...tiers):null;
 const out=(status:SetExtraResult['status'],reason:string,operation:SetExtraOperation|null=null):SetExtraResult=>({setId:input.setId,tier:top,status,reason,operation});
 const yes=(reason:string,op:SetExtraOperation)=>out('active',reason,op);
 const no=(reason:string)=>out('inactive',reason);
 const unknown=(reason:string)=>out('unknown',reason);
 const rule=(reason:string)=>out('rule-only',reason);
 const t=input.time,restricted=['pvp','world-boss','battlefield'].includes(mode);
 if(!top)return immutableJson([no('Membership threshold not reached')]);
 if(!restricted&&mode!=='expedition'&&mode!=='raid')return immutableJson([unknown('Mode-specific rule not documented')]);
 const rows:SetExtraResult[]=[];
 const opportunity=(last:number|undefined,observed:boolean|undefined,seconds:number)=>observed!==true||!before(last,t)?unknown('First/previous opportunity not confirmed'):t-last<seconds?no('Opportunity interval not reached'):null;
 const damage=(mechanism:Extract<SetExtraOperation,{kind:'damage-event'}>['mechanism'],sourceEventId:string,basis:Basis|undefined,multiplier:number,repeat=false):SetExtraResult=>{
  if(!sourceEventId||!basisValid(basis)||!finite(basis.amount*multiplier))return unknown('Missing exact event, damage basis or unique target identity');
  return yes('Documented coefficient on supplied per-target basis',{kind:'damage-event',mechanism,sourceEventId,basis:basis.amount,multiplier,damagePerTarget:basis.amount*multiplier,targetIds:[...basis.targetIds],repeat});
 };
 switch(input.setId){
  case 'S1':{
   if(input.kind==='experiment-opportunity'){
    const fail=opportunity(input.lastOpportunityAt,input.observedOpportunity,20);
    if(fail)rows.push(fail);
    else if(input.selectedSkill!==undefined&&!skills.some(s=>s===input.selectedSkill))rows.push(unknown('Unknown experiment skill identity'));
    else rows.push(yes('Eligibility only; no inferred experiment skill damage, order, or CC amount',{kind:'experiment-eligibility',skills:[...skills],selection:tiers.includes(6)?'sequence':'one',intervalSeconds:20,...(!tiers.includes(6)&&input.selectedSkill?{selectedSkill:input.selectedSkill}:{})}),rule('Individual experiment skill coefficients and confirmed targets unresolved'));
   }else if(!tiers.includes(6))rows.push(no('Six pieces required'));
   else if(input.allSixConfirmed!==true||!before(input.completedAt,t))rows.push(unknown('All six sequential skills and finish time must be confirmed'));
   else if(t>=input.completedAt+10)rows.push(no('Post-sequence window ended'));
   else rows.push(yes('Confirmed post-sequence outgoing modifier',{kind:'damage-modifier',fraction:restricted?.1:.2,activeUntil:input.completedAt+10}),yes('Confirmed post-sequence incoming reduction',{kind:'incoming-reduction',fraction:.15,activeUntil:input.completedAt+10}));
   break;
  }
  case 'S2':{
   if(input.kind==='construct-cap'){
    if(input.category==='other'||input.eligibleCardMechanism===false)rows.push(no('Not an eligible card construct'));
    else if(!input.category||!['summon','turret','area'].includes(input.category)||input.eligibleCardMechanism!==true||!integer(input.baseCap)||input.baseCap>=Number.MAX_SAFE_INTEGER)rows.push(unknown('Exact eligible construct and base cap not confirmed'));
    else rows.push(yes('Documented construct cap +1',{kind:'construct-cap',category:input.category,value:input.baseCap+1}));
   }else if(!tiers.includes(5)||restricted)rows.push(no('Five-piece overclock unavailable'));
   else if(input.kind==='overclock-opportunity'){
    const fail=opportunity(input.lastOpportunityAt,input.observedOpportunity,60);
    rows.push(fail??yes('Confirmed overclock opportunity',{kind:'overclock-window',startedAt:t,endsAt:t+10}));
   }else if(input.eligibleMiniBoss===false)rows.push(no('Not eligible mini-boss mechanism'));
   else if(!before(input.startedAt,t)||input.eligibleMiniBoss!==true||!nn(input.baseValue))rows.push(unknown('Confirmed overclock and exact eligible base parameter required'));
   else if(t>=input.startedAt+10)rows.push(no('Overclock ended'));
   else if(input.parameter==='cooldown'){
    if(input.activeCooldown!==false)rows.push(unknown('Active cooldown adjustment semantics unknown'));
    else rows.push(yes('New eligible cooldown halved',{kind:'mechanism-parameter',parameter:'cooldown',value:input.baseValue*.5}));
   }else if(!integer(input.baseValue)||input.baseValue>4&&input.baseValue%2!==0)rows.push(unknown('Odd count rounding unresolved'));
   else rows.push(yes('Documented eligible count half, minimum two',{kind:'mechanism-parameter',parameter:'count',value:Math.max(2,input.baseValue*.5)}));
   break;
  }
  case 'S3':{
   if(input.kind==='quicksand-create'){
    if(input.enemyKind==='normal'||input.confirmedKill===false)rows.push(no('Not confirmed elite/boss death'));
    else if(!input.killId||input.confirmedKill!==true||!input.enemyKind)rows.push(unknown('Exact elite/boss kill missing'));
    else rows.push(yes('Confirmed elite/boss death zone',{kind:'zone-create',zone:'quicksand',id:input.killId,startedAt:t,endsAt:t+4,radius:2,intervalSeconds:.5,center:'killed-enemy'}));
   }else if(input.kind==='storm-opportunity'){
    if(!tiers.includes(5))rows.push(no('Five pieces required'));
    else{
     const fail=opportunity(input.lastOpportunityAt,input.observedOpportunity,45);
     rows.push(fail??(input.zoneId?yes('Confirmed sandstorm zone',{kind:'zone-create',zone:'storm',id:input.zoneId,startedAt:t,endsAt:t+8,radius:4,intervalSeconds:.5,center:'self'}):unknown('Exact zone identity missing')));
    }
   }else if(input.kind==='storm-buff'){
    if(!tiers.includes(5))rows.push(no('Five pieces required'));
    else if(!before(input.startedAt,t))rows.push(unknown('Confirmed storm start missing'));
    else if(t>=input.startedAt+8)rows.push(no('Storm ended'));
    else rows.push(yes('Confirmed sandstorm damage window',{kind:'damage-modifier',fraction:restricted?.075:.15,activeUntil:input.startedAt+8}));
   }else{
    const z=input.zone;
    if(!z||!z.id||!before(z.startedAt,t)||!['quicksand','storm'].includes(z.kind))rows.push(unknown('Confirmed zone identity/start missing'));
    else if(z.kind==='storm'&&!tiers.includes(5))rows.push(no('Five pieces required'));
    else {
     const age=t-z.startedAt,life=z.kind==='storm'?8:4;
     if(age>life)rows.push(no('Zone expired'));
     else if(age===life||!before(input.lastTickAt,t)||input.lastTickAt<z.startedAt)rows.push(unknown('First or exact-expiry tick ordering unresolved'));
     else if(t-input.lastTickAt<.5)rows.push(no('Half-second tick interval not reached'));
     else rows.push(damage(z.kind,input.tickId??'',input.basis,(z.kind==='storm'?1:.5)*(restricted?.5:1)),yes('Non-boss slow eligibility; exact magnitude not documented',{kind:'slow-eligibility',target:'non-boss',enabled:!restricted}));
    }
   }
   break;
  }
  case 'S4':case 'S11':{
   const s=input.source;
   if(!s||!s.eventId||typeof s.originalMechanism!=='boolean'){rows.push(unknown('Exact original event provenance missing'));break;}
   if(!s.originalMechanism){rows.push(no('Repeated event is not an original mechanism; recursion not inferred'));break;}
   const card=m?.exactCards.find(c=>c.key===s.cardKey);
   if(!card){rows.push(no('Exact equipped source identity outside set'));break;}
   if(input.setId==='S4'){
    if(!enhancedIds.includes(card.baseId)){rows.push(no('Source is not an exact enhanced card'));break;}
    const paired=!!m?.matchedPairs.some(pair=>pair[1]===card.baseId);
    if(input.kind==='enhanced-damage'){
     if(paired&&tiers.includes(3))rows.push(unknown('One-pair and three-pair damage multiplier stacking/replacement unresolved'));
     else if(!paired&&!tiers.includes(3))rows.push(no('Enhanced source pair not complete'));
     else rows.push(damage('enhanced-damage',s.eventId,s.damage,1+(paired?.2:.3)*(restricted?.5:1)));
    }else if(!tiers.includes(5))rows.push(no('Five pairs required'));
    else if(restricted)rows.push(unknown('Restricted repeat eligibility ambiguous; no inferred trigger'));
    else if(!rollValid(input.roll))rows.push(unknown('Exact recorded synthetic/observed roll missing'));
    else if(input.roll>=.2)rows.push(no('Roll outside documented 20%'));
    else rows.push(damage('enhanced-repeat',s.eventId,s.damage,1,true));
   }else{
    if(restricted&&tiers.includes(3))rows.push(unknown('Three-piece doubled repeat chance disabled; remaining chance not specified'));
    else if(!rollValid(input.roll))rows.push(unknown('Exact recorded roll missing'));
    else if(input.roll>=(tiers.includes(3)?.5:.25))rows.push(no('Roll outside documented repeat chance'));
    else rows.push(damage('king-repeat',s.eventId,s.damage,.6*(restricted?.5:1),true));
   }
   break;
  }
  case 'S10':{
   if(input.confirmedKill===false){rows.push(no('Not a confirmed kill'));break;}
   if(input.confirmedKill!==true||!input.killId||!input.nearby||input.markStateConfirmed!==true||typeof input.nightmareCardEquipped!=='boolean'){
    rows.push(unknown('Exact confirmed kill, target distances, mark state and nightmare-card presence required'));break;
   }
   const inputTargets=input.nearby;
   if(inputTargets.some(x=>!x.id||!nn(x.distance)||!integer(x.activeMarks)||x.activeMarks>6)||new Set(inputTargets.map(x=>x.id)).size!==inputTargets.length){rows.push(unknown('Invalid or duplicate target state'));break;}
   for(const x of inputTargets){
    if(x.distance>3)continue;
    if(x.activeMarks===6){rows.push(unknown('Full-stack refresh/consumption unresolved'));continue;}
    rows.push(yes('Confirmed target within three metres receives one mark',{kind:'nightmare-mark',targetId:x.id,from:x.activeMarks,to:x.activeMarks+1}));
    if(x.activeMarks===5){
     if(input.nightmareCardEquipped)rows.push(unknown('Existing nightmare card overrides default effect; exact card operand required'));
     else if(restricted)rows.push(unknown('Restricted target vulnerability scaling not specified'));
     else rows.push(yes('Confirmed sixth mark, default five-second damage vulnerability',{kind:'target-vulnerability',targetId:x.id,fraction:.1,activeUntil:t+5}));
    }
   }
   if(!rows.length)rows.push(no('No supplied target within three metres'));
   break;
  }
 }
 return immutableJson(rows);
}
