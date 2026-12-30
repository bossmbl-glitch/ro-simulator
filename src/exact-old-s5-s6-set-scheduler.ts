/** Historical exact 0.28.31 replay, based on caller's ordered contacts and main-hit receipts.
 * No current-server damage or automatic target inference. */
import {oldS5S8CardRank,OLD_CARD_RANK_SOURCE} from './old-client-s5-s8-card-ranks.ts';
export const OLD_S56_SOURCE={version:'0.28.31',mainSha:'67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b',soulSha:'111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c',serverVerified:false,scope:'ordered historical reference, not actual current game',offsets:{gcAll:4101041,petTraversal:4118000,petAdd:4102383,avatarHurt:4134631,avatarTick:4145738,avatarDodge:4148669,demonDescent:4127972,queen:4137905,membership:4266789,rank4990:4245207,proc:4097044,hit:4121504,every:4139810,logRaw:589775,dpsEff:3488591}} as const;
type Mode='ordinary'|'pvp-like';
type Membership={confirmed:true;rawCmCsIds:readonly number[];effective4990:{confirmed:true;kind:'native';index:number}|{confirmed:true;kind:'absent'}};
type Event={kind:'hit';id:string;time:number;damage:number;src?:string;part?:string}|{kind:'tick';id:string;time:number};
type Contact={targetId:string;alive:boolean;hpBefore?:number};
type Receipt={eventId:string;contacts:readonly Contact[]};
type Input={version:string;mainSha:string;mode:Mode;basicAttack:string;duration:number;membership:Membership;events:readonly Event[];receipts:readonly Receipt[];completeStream:boolean};
type Pet={id:string;born:number;expires:number;nextBite:number;enhanced:boolean};
type ProcKind='ant-bite'|'ant-expiry'|'shadow-bolt';
type Row={eventId:string;time:number;targetId:string|null;src:string;part:'蟻巢兵蟻'|'魔王形態';kind:ProcKind;nominalRaw:number;raw:number|null;effective:number|null;radius:number;status:'raw-hit'|'dead-target'|'no-contact'|'contact-unconfirmed'|'zero-basis'};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const id=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=256&&x.trim()===x;
const S5_IDS=[4680,4013,4087,4681,4682,4043,4198,4146],S6_IDS=[4990,4690,4691,4692];
export function exactOldS56Membership(m:Membership){
 if(!m||m.confirmed!==true||!Array.isArray(m.rawCmCsIds)||m.rawCmCsIds.length>1000||!m.rawCmCsIds.every(n=>Number.isSafeInteger(n)&&n>0)||m.rawCmCsIds.includes(4971)||!m.effective4990||m.effective4990.confirmed!==true||!['native','absent'].includes(m.effective4990.kind))return null;
 // Hero 4971 may supply x[4990] indirectly; don't assume its rank or actual effect.
 const ids=new Set(m.rawCmCsIds),n5=S5_IDS.filter(n=>ids.has(n)).length,n6=S6_IDS.filter(n=>ids.has(n)).length;
 const index=m.effective4990.kind==='native'?m.effective4990.index:1,active=m.effective4990.kind==='native';
 if(!Number.isInteger(index)||index<1||index>22||active&&!ids.has(4990))return null;
 const p=oldS5S8CardRank(4990,index-1,OLD_CARD_RANK_SOURCE.version,OLD_CARD_RANK_SOURCE.sourceSHA)?.values;if(!p)return null;
 return {S5:n5>=7&&ids.has(4146)?7:n5>=4?4:0,S6:n6>=4?4:n6>=2?2:0,n5,n6,hasActual4146:ids.has(4146),hasActual4990:ids.has(4990),hasActual4991:ids.has(4991),hasActualAvatarCard:active,rank4990:{source:active?'native-Q4990':'P4990[0] fallback',index,mult:p.mult,bounce:p.bounce,range:p.range,stacks:p.stacks,gap:p.gap}};
}
export function replayExactOldS5S6(i:Input){
 if(!i||i.version!==OLD_S56_SOURCE.version||i.mainSha!==OLD_S56_SOURCE.mainSha||!['ordinary','pvp-like'].includes(i.mode)||!id(i.basicAttack)||!fin(i.duration)||i.duration<=0||i.duration>86400||!Array.isArray(i.events)||i.events.length>100000||!Array.isArray(i.receipts)||i.receipts.length>100000||typeof i.completeStream!=='boolean')return null;
 const m=exactOldS56Membership(i.membership);if(!m)return null;const b=m.rank4990;
 const receipts=new Map<string,Receipt>(),used=new Set<string>(),events=new Set<string>(),ticks=new Set<number>();let contactCount=0;
 for(const r of i.receipts){
  if(!r||!id(r.eventId)||receipts.has(r.eventId)||!Array.isArray(r.contacts)||r.contacts.length>1000)return null;
  if((contactCount+=r.contacts.length)>100000)return null;const seen=new Set<string>();
  for(const c of r.contacts){if(!c||!id(c.targetId)||seen.has(c.targetId)||typeof c.alive!=='boolean'||c.hpBefore!==undefined&&(!fin(c.hpBefore)||c.alive!==(c.hpBefore>0)))return null;seen.add(c.targetId);}
  receipts.set(r.eventId,r);
 }
 const ledger:Row[]=[],pets:Pet[]=[],lifecycle:{petId:string;kind:'spawn'|'expiry';time:number;expires:number;enhanced:boolean}[]=[],forms:{start:number;end:number}[]=[];
 const k=i.mode==='pvp-like'?.5:1,enhanced=m.S5===7,life=enhanced?120:60,cap=enhanced?8:4;
 let avg=0,src=i.basicAttack,last=0,nextAnt:number|undefined,nextForm:number|undefined,nextBolt:number|undefined,formUntil=0;
 const emit=(eventId:string,t:number,kind:ProcKind,mult:number,radius:number,limit?:number)=>{
  const r=receipts.get(eventId),part=kind==='shadow-bolt'?'魔王形態' as const:'蟻巢兵蟻' as const;
  if(r){if(limit!==undefined&&r.contacts.length>limit)return false;used.add(eventId);}
  const nominalRaw=avg*mult;if(!fin(nominalRaw))return false;
  const row=(targetId:string|null,raw:number|null,effective:number|null,status:Row['status'])=>ledger.push({eventId,time:t,targetId,src,part,kind,nominalRaw,raw,effective,radius,status});
  if(nominalRaw===0){row(null,0,0,'zero-basis');return true;}
  if(!r){row(null,null,null,'contact-unconfirmed');return true;}
  if(!r.contacts.length){row(null,0,0,'no-contact');return true;}
  for(const c of r.contacts){if(!c.alive){row(c.targetId,0,0,'dead-target');continue;}
   const raw=Math.max(1,Math.round(nominalRaw));row(c.targetId,raw,c.hpBefore===undefined?null:Math.min(raw,c.hpBefore),'raw-hit');}
  return true;
 };
 for(const e of i.events){
  if(!e||!id(e.id)||events.has(e.id)||!fin(e.time)||e.time<last||e.time>i.duration||!['hit','tick'].includes(e.kind))return null;
  events.add(e.id);last=e.time;
  if(e.kind==='hit'){
   if(!fin(e.damage)||e.part!==undefined&&typeof e.part!=='string'||e.src!==undefined&&!id(e.src))return null;
   if(e.damage>0&&!e.part){avg=avg?avg*.97+e.damage*.03:e.damage;src=e.src||src;if(!fin(avg))return null;}continue;
  }
  if(ticks.has(e.time))return null;ticks.add(e.time);const t=e.time;
  // Spawn before pet traversal; a full cap still spends the opportunity.
  if(m.S5>=4){const next:number=nextAnt??t+15;nextAnt=next;if(t>=next){nextAnt=t+15;if(pets.length<cap){
   const pet={id:'ant:'+e.id,born:t,expires:t+life,nextBite:t+1,enhanced};pets.push(pet);lifecycle.push({petId:pet.id,kind:'spawn',time:t,expires:pet.expires,enhanced});}}}
  if(m.S6>=4){const next:number=nextForm??t+90;nextForm=next;if(t>=next){nextForm=t+90;formUntil=t+10;forms.push({start:t,end:formUntil});}
   if(formUntil>t){const bolt:number=nextBolt??t;nextBolt=bolt;if(t>=bolt){nextBolt=t+1;if(!emit('bolt:'+e.id,t,'shadow-bolt',b.mult*k,b.range,b.bounce))return null;}}}
  // Reverse traversal, expiry before bite; no catch-up after delayed ticks.
  for(let n=pets.length-1;n>=0;n--){const p=pets[n];if(!(p.expires>t)){pets.splice(n,1);lifecycle.push({petId:p.id,kind:'expiry',time:t,expires:p.expires,enhanced:p.enhanced});if(p.enhanced&&!emit('expire:'+p.id+':'+e.id,t,'ant-expiry',1.5*k,2))return null;continue;}
   if(t<p.nextBite)continue;p.nextBite=t+1;if(!emit('bite:'+p.id+':'+e.id,t,'ant-bite',.5*k,5,1))return null;}
 }
 if(used.size!==receipts.size)return null;
 const knownRaw=ledger.reduce((n,r)=>n+(r.raw??0),0),knownEffective=ledger.reduce((n,r)=>n+(r.effective??0),0);if(!fin(knownRaw)||!fin(knownEffective))return null;
 const rawUnknown=ledger.filter(r=>r.raw===null).length,effUnknown=ledger.filter(r=>r.effective===null).length;
 return {source:OLD_S56_SOURCE,scope:'historical explicit ordered receipts / raw vs effective',membership:m,mode:i.mode,average:avg,ledger,lifecycle,forms,aggregate:{knownRaw,knownEffective,unknownRaw:rawUnknown,unknownEffective:effUnknown,allRaw:!i.completeStream||rawUnknown?null:knownRaw,allEffective:!i.completeStream||effUnknown?null:knownEffective,actualGameDps:null as null}};
}
export function exactOldS56Factors(r:NonNullable<ReturnType<typeof replayExactOldS5S6>>,time:number){
 if(!fin(time))return null;const form=r.forms.some(w=>w.start<=time&&time<w.end),k=r.mode==='pvp-like'?.5:1;
 return {normalPipelineMultiplier:form?1+.25*k:1,avatarStackMultiplier:r.membership.S6>=2&&r.membership.hasActualAvatarCard?1.5:1,queenChanceReference:r.membership.S5===7&&r.membership.hasActual4146&&r.mode==='ordinary'?{coefficient:2,cap:.6,requiresActiveCardId:4146}:null,demonDescentChanceMultiplier:form&&r.membership.hasActual4991&&r.mode==='ordinary'?{coefficient:2,requiresActiveCardId:4991}:null,independentDemonDescentDamage:null as null,immortalityWindow:null as null};
}
type AvatarEvent={id:string;time:number;kind:'hurt'|'dodge'}|{id:string;time:number;kind:'tick';targetPresent?:boolean};
export function replayExactOldAvatarStack(membership:Membership,events:readonly AvatarEvent[]){
 const m=exactOldS56Membership(membership);if(!m||!m.hasActualAvatarCard||!Array.isArray(events)||events.length>100000)return null;
 const seen=new Set<string>(),rows:{id:string;time:number;kind:string;stacks:number;nextGate:number;release:boolean}[]=[];
 let stacks=0,nextGate=0,last=0;
 for(const e of events){
  if(!e||!id(e.id)||seen.has(e.id)||!fin(e.time)||e.time<last||!['hurt','dodge','tick'].includes(e.kind))return null;
  seen.add(e.id);last=e.time;let release=false;
  if(e.kind==='tick'){
   if(e.targetPresent!==undefined&&typeof e.targetPresent!=='boolean')return null;
   if(stacks>=m.rank4990.stacks){if(e.targetPresent===undefined)return {source:OLD_S56_SOURCE,membership:m,rows,unresolvedEvent:e.id,stacks:null as null,nextGate:null as null};if(e.targetPresent){stacks=0;release=true;}}
   else if(e.targetPresent===true)return null;
  }else if(!(nextGate>e.time)){nextGate=e.time+m.rank4990.gap;stacks=Math.min(m.rank4990.stacks,stacks+(m.S6>=2?1.5:1));}
  rows.push({id:e.id,time:e.time,kind:e.kind,stacks,nextGate,release});
 }
 return {source:OLD_S56_SOURCE,membership:m,rows,unresolvedEvent:null,stacks,nextGate};
}
