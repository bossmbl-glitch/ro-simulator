import type {SetMembership,SetMode} from './jerry-set-model.ts';
import {JERRY_SET_REFERENCE} from './jerry-set-model.ts';
import {immutableJson} from './version-core.ts';

/** Event-level model of documented set rules. All opportunity/state/target inputs
 * are caller-supplied observations, not generated timing or simulated game proof.
 * This module never replays frozen V2, adds damage totals, or writes state. */
export const JERRY_SET_EVENT_REFERENCE=JERRY_SET_REFERENCE;
type Family='S5'|'S6'|'S7'|'S8';
type DamageBasis=Readonly<{amount:number;targetIds:readonly string[]}>;
type Ant=Readonly<{id:string;bornAt:number}>;
type Timed=Readonly<{time:number}>;
type Input=(
 | {setId:'S5';kind:'ant-spawn';lastSpawnAt?:number;liveAnts?:number;antId?:string}
 | {setId:'S5';kind:'ant-bite';ant?:Ant;lastBiteAt?:number;basis?:DamageBasis}
 | {setId:'S5';kind:'ant-expiry';ant?:Ant;basis?:DamageBasis}
 | {setId:'S5';kind:'queen-chance';probability?:number}
 | {setId:'S6';kind:'avatar-accumulation'}
 | {setId:'S6';kind:'form-opportunity';lastFormAt?:number;observedOpportunity?:boolean}
 | {setId:'S6';kind:'form-state';startedAt?:number;demonDescentProbability?:number}
 | {setId:'S6';kind:'shadow-chain'|'lethal-injury';startedAt?:number}
 | {setId:'S7';kind:'stack-trigger';mechanism?:'stomp'|'earthquake'|'retaliation'|'other';preStacks?:number;activeStateConfirmed?:boolean;sameTimeResolved?:boolean;lastAftershockAt?:number|null;basis?:DamageBasis;radius?:number}
 | {setId:'S7';kind:'stack-state';activeStacks?:number;activeStateConfirmed?:boolean}
 | {setId:'S8';kind:'penalty';penalty?:{kind:'hp-cost'|'damage-reduction'|'move-reduction'|'duration'|'other';amount:number;confirmedMadnessCard:boolean}}
 | {setId:'S8';kind:'rage-opportunity';rage?:number;observedThresholdCrossing?:boolean}
 | {setId:'S8';kind:'rage-state';startedAt?:number;probability?:number;mechanismCount?:number}
) & Timed;
export type SetEventInput=Readonly<Input>;
export type SetEventOperation=
 | {kind:'spawn-ant';ant:Ant;lifeSeconds:number;maxLive:number;intervalSeconds:number}
 | {kind:'damage-event';mechanism:'ant-bite'|'ant-expiry'|'aftershock';basis:number;multiplier:number;damagePerTarget:number;targetIds:readonly string[];radius?:number}
 | {kind:'probability';mechanism:'queen'|'demon-descent'|'madness';probability:number}
 | {kind:'form-window';startedAt:number;endsAt:number;damageIncrease:number}
 | {kind:'damage-modifier';fraction:number;activeUntil:number}
 | {kind:'move-modifier';fraction:number;activeUntil:number}
 | {kind:'stack-change';from:number;to:number;documentedDurationSeconds:number;expiresAt:null}
 | {kind:'incoming-reduction';fraction:number}
 | {kind:'regen-hp-per-second';amount:number}
 | {kind:'penalty-change';amount:number;penaltyKind:string}
 | {kind:'max-hp-modifier';fraction:number}
 | {kind:'rage-window';startedAt:number;endsAt:number;weaknessEndsAt:number}
 | {kind:'mechanism-count';amount:number};
export type SetEventResult=Readonly<{
 setId:Family;tier:number|null;status:'active'|'inactive'|'unknown'|'rule-only';reason:string;operation:SetEventOperation|null
}>;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const nonnegative=(x:unknown):x is number=>finite(x)&&x>=0;
const count=(x:unknown,max=Number.MAX_SAFE_INTEGER):x is number=>nonnegative(x)&&Number.isInteger(x)&&x<=max;
const prob=(x:unknown):x is number=>nonnegative(x)&&x<=1;
const before=(x:unknown,time:number):x is number=>nonnegative(x)&&x<=time;
const validAnt=(ant:Ant|undefined,time:number):ant is Ant=>!!ant&&typeof ant.id==='string'&&!!ant.id&&before(ant.bornAt,time);
const validBasis=(basis:DamageBasis|undefined):basis is DamageBasis=>!!basis&&nonnegative(basis.amount)&&basis.targetIds.length>0&&basis.targetIds.every(id=>typeof id==='string'&&!!id)&&new Set(basis.targetIds).size===basis.targetIds.length;

export function evaluateJerrySetEvent(memberships:readonly SetMembership[],mode:SetMode,input:SetEventInput):readonly SetEventResult[]{
 if(!nonnegative(input.time))throw Error('Invalid explicit set event time');
 const m=memberships.find(x=>x.kind==='group'&&x.setId===input.setId);
 const tiers=m?.activatedTiers??[];
 const top=tiers.length?Math.max(...tiers):null;
 const row=(status:SetEventResult['status'],reason:string,operation:SetEventOperation|null=null):SetEventResult=>({setId:input.setId,tier:top,status,reason,operation});
 const active=(reason:string,op:SetEventOperation)=>row('active',reason,op);
 const unknown=(reason:string)=>row('unknown',reason);
 const inactive=(reason:string)=>row('inactive',reason);
 const rule=(reason:string)=>row('rule-only',reason);
 const restricted=['pvp','battlefield','world-boss'].includes(mode);
 if(!top)return immutableJson([inactive('Documented membership threshold not reached')]);
 if(!restricted&&mode!=='expedition'&&mode!=='raid')return immutableJson([unknown('Mode-specific rule not documented')]);
 const time=input.time;
 const damage=(mechanism:'ant-bite'|'ant-expiry'|'aftershock',basis:DamageBasis|undefined,mult:number,radius?:number)=>{
  if(!validBasis(basis))return unknown('Missing explicit damage basis or unique target identities');
  const multiplier=mult*(restricted?.5:1);
  if(!finite(basis.amount*multiplier))return unknown('Damage result not finite');
  return active('Documented coefficient on explicitly supplied basis and targets',{kind:'damage-event',mechanism,basis:basis.amount,multiplier,damagePerTarget:basis.amount*multiplier,targetIds:[...basis.targetIds],...(radius===undefined?{}:{radius})});
 };
 const results: SetEventResult[]=[];
 switch(input.setId){
  case 'S5':{
   const enhanced=tiers.includes(7),life=enhanced?120:60,cap=enhanced?8:4;
   if(input.kind==='ant-spawn'){
    if(!before(input.lastSpawnAt,time)||!count(input.liveAnts)||!input.antId)results.push(unknown('First spawn timing, live count or new ant identity not confirmed'));
    else if(time-input.lastSpawnAt<15||input.liveAnts>=cap)results.push(inactive('15-second opportunity or summon cap not met'));
    else results.push(active('Explicit spawn opportunity',{kind:'spawn-ant',ant:{id:input.antId,bornAt:time},lifeSeconds:life,maxLive:cap,intervalSeconds:15}));
   }else if(input.kind==='queen-chance'){
    if(!enhanced||restricted)results.push(inactive('Seven-piece queen chance doubling unavailable'));
    else if(!prob(input.probability))results.push(unknown('Missing exact queen card base chance'));
    else results.push(active('Documented queen chance doubled, capped at 60%',{kind:'probability',mechanism:'queen',probability:Math.min(input.probability*2,.6)}));
   }else if(!validAnt(input.ant,time))results.push(unknown('Missing confirmed ant lifetime'));
   else if(input.kind==='ant-bite'){
    if(time-input.ant.bornAt>=life)results.push(inactive('Ant expired; boundary event ordering not inferred'));
    else if(!before(input.lastBiteAt,time)||input.lastBiteAt<input.ant.bornAt)results.push(unknown('First bite timing not observed'));
    else if(time-input.lastBiteAt<1)results.push(inactive('One-second bite interval not reached'));
    else results.push(damage('ant-bite',input.basis,.5));
   }else if(!enhanced)results.push(inactive('Expiry explosion requires seven pieces and queen'));
   else if(time-input.ant.bornAt!==life)results.push(inactive('Not the explicit natural expiry time'));
   else results.push(damage('ant-expiry',input.basis,1.5));
   break;
  }
  case 'S6':{
   if(input.kind==='avatar-accumulation'){results.push(rule('Avatar accumulation speed +50%; rounding/stack event semantics unknown'));break;}
   if(!tiers.includes(4)){results.push(inactive('Four pieces required'));break;}
   const increase=restricted?.125:.25;
   if(input.kind==='form-opportunity'){
    if(input.observedOpportunity!==true||!before(input.lastFormAt,time))results.push(unknown('First form opportunity or previous start not confirmed'));
    else if(time-input.lastFormAt<90)results.push(inactive('90-second form interval not reached'));
    else results.push(active('Explicit form opportunity',{kind:'form-window',startedAt:time,endsAt:time+10,damageIncrease:increase}));
   }else if(!before(input.startedAt,time))results.push(unknown('Missing confirmed form start'));
   else if(time>=input.startedAt+10)results.push(inactive('Outside confirmed form window'));
   else if(input.kind==='form-state'){
    results.push(active('Confirmed form window',{kind:'damage-modifier',fraction:increase,activeUntil:input.startedAt+10}));
    if(m?.matchedBaseIds.includes(4990)&&!restricted){
     if(!prob(input.demonDescentProbability))results.push(unknown('Double chance documented; exact base probability or cap needs evidence'));
     else if(input.demonDescentProbability*2>1)results.push(unknown('Probability exceeds one; no undocumented cap assumed'));
     else results.push(active('Documented demon descent doubling',{kind:'probability',mechanism:'demon-descent',probability:input.demonDescentProbability*2}));
    }
   }else results.push(unknown(input.kind==='shadow-chain'?'One-second shadow chain documented; exact coefficient/targets unresolved':'Fatal damage immorality trigger documented; duration/priority unresolved'));
   break;
  }
  case 'S7':{
   if(input.kind==='stack-state'){
    if(input.activeStateConfirmed!==true||!count(input.activeStacks,10)){results.push(unknown('Active stacks/expiration not confirmed'));break;}
    results.push(active('Documented per-stack incoming reduction',{kind:'incoming-reduction',fraction:input.activeStacks*.015}),active('Documented flat regeneration, not %HP',{kind:'regen-hp-per-second',amount:input.activeStacks*.3}));
   }else{
    if(input.mechanism==='other'){results.push(inactive('Not a documented trigger'));break;}
    if(!input.mechanism||!['stomp','earthquake','retaliation'].includes(input.mechanism)||input.activeStateConfirmed!==true||input.sameTimeResolved!==true||!count(input.preStacks,10)){results.push(unknown('Trigger, active stacks or same-time ordering not confirmed'));break;}
    results.push(active('One stack per confirmed eligible event; duration documented but refresh/consumption unresolved',{kind:'stack-change',from:input.preStacks,to:Math.min(10,input.preStacks+1),documentedDurationSeconds:8,expiresAt:null}));
    if(tiers.includes(4)&&input.mechanism==='stomp'){
     if(input.preStacks<10)results.push(inactive('Requires the next stomp with ten already-active stacks'));
     else if(input.lastAftershockAt===undefined||input.lastAftershockAt!==null&&!before(input.lastAftershockAt,time))results.push(unknown('Previous aftershock timing unknown'));
     else if(input.lastAftershockAt!==null&&time-input.lastAftershockAt<8)results.push(inactive('Eight-second aftershock interval not reached'));
     else if(!nonnegative(input.radius))results.push(unknown('Missing exact base stomp radius'));
     else results.push(damage('aftershock',input.basis,.5,input.radius+2));
    }
   }
   break;
  }
  case 'S8':{
   if(input.kind==='penalty'){
    if(!input.penalty?.confirmedMadnessCard||!nonnegative(input.penalty.amount)){results.push(unknown('Missing confirmed madness-card penalty'));break;}
    if(tiers.includes(5)){
     results.push(active('Five-piece replaces madness-card penalties',{kind:'penalty-change',amount:0,penaltyKind:input.penalty.kind}),active('Single static replacement modifier; not added per card',{kind:'max-hp-modifier',fraction:-.15}));
    }else if(input.penalty.kind==='duration'||input.penalty.kind==='other')results.push(unknown('Three-piece time/other penalty halving semantics unclear'));
    else results.push(active('Three-piece explicit numeric penalty halved',{kind:'penalty-change',amount:input.penalty.amount*.5,penaltyKind:input.penalty.kind}));
   }else if(!tiers.includes(7))results.push(inactive('Seven pieces required'));
   else if(input.kind==='rage-opportunity'){
    if(!nonnegative(input.rage)||input.observedThresholdCrossing!==true)results.push(unknown('Rage threshold crossing not confirmed; no inferred kill increments'));
    else if(input.rage!==100)results.push(input.rage<100?inactive('Rage below 100'):unknown('Above-threshold handling not documented'));
    else results.push(active('Explicit rage threshold crossing',{kind:'rage-window',startedAt:time,endsAt:time+8,weaknessEndsAt:time+11}));
   }else if(!before(input.startedAt,time))results.push(unknown('Missing confirmed rage window start'));
   else if(time<input.startedAt+8){
    results.push(active('Confirmed rage damage modifier',{kind:'damage-modifier',fraction:restricted?.25:.5,activeUntil:input.startedAt+8}));
    if(!restricted){
     if(!prob(input.probability)||input.probability*2>1)results.push(unknown('Exact madness doubled chance/cap not confirmed'));
     else results.push(active('Documented madness mechanism probability doubling',{kind:'probability',mechanism:'madness',probability:input.probability*2}));
     if(!count(input.mechanismCount)||(input.mechanismCount%2)!==0||input.mechanismCount<2)results.push(unknown('Mechanism count rounding or minimum unresolved'));
     else results.push(active('Documented even mechanism count halved',{kind:'mechanism-count',amount:input.mechanismCount/2}));
    }
   }else if(time<input.startedAt+11){
    results.push(active('Confirmed weakness window',{kind:'damage-modifier',fraction:-.3,activeUntil:input.startedAt+11}),active('Confirmed weakness window',{kind:'move-modifier',fraction:-.3,activeUntil:input.startedAt+11}));
   }else results.push(inactive('Outside rage and weakness windows'));
   break;
  }
 }
 return immutableJson(results);
}
