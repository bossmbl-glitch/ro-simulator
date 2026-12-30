import {oldS5S8CardRank,OLD_CARD_RANK_SOURCE} from './old-client-s5-s8-card-ranks.ts';
export const OLD_4692_SOURCE={version:'0.28.31',mainSha:OLD_CARD_RANK_SOURCE.sourceSHA,serverVerified:false,offsets:{damage:4111327,doomBypass:4108980,heal:4106488,tick:4115504,rank:4228361}};
type Event={id:string;kind:'hurt';time:number;hpBefore:number;/** post reduction + shield, before native 4692 guard */incoming:number;formActive:boolean}|{id:string;kind:'main-hit';time:number;damage:number}|{id:string;kind:'tick';time:number;hp:number;maxHp:number;/** actual callback receipt; null/undefined means outcome unknown */deathAttemptResult?:'alive'|'dead'};
type I={version:string;mainSha:string;actual4692Index:number|null;events:readonly Event[];completeStream:boolean};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export function replayExactOld4692(i:I){
 if(!i||i.version!==OLD_4692_SOURCE.version||i.mainSha!==OLD_4692_SOURCE.mainSha||i.actual4692Index!==null&&!Number.isInteger(i.actual4692Index)||!Array.isArray(i.events)||i.events.length>100000||typeof i.completeStream!=='boolean')return null;
 const fallback=oldS5S8CardRank(4692,0,i.version,i.mainSha)?.values;
 const actual=i.actual4692Index===null?null:oldS5S8CardRank(4692,i.actual4692Index,i.version,i.mainSha)?.values;
 if(!fallback||i.actual4692Index!==null&&!actual)return null;
 let last=0,until=0,cooldownUntil=0,pendingUntil=0,pendingHp=0,active:typeof fallback|null=null;
 const seen=new Set<string>(),rows:{id:string;time:number;kind:string;triggered:boolean;protectedIncoming:number|null;nominalHeal:number|null;doomRequested:number|null;doomResult:'alive'|'dead'|null;until:number;cooldownUntil:number;pendingUntil:number}[]=[];
 for(const e of i.events){
  if(!e||typeof e.id!=='string'||!e.id||seen.has(e.id)||!fin(e.time)||e.time<last)return null;seen.add(e.id);last=e.time;
  let triggered=false,protectedIncoming:number|null=null,nominalHeal:number|null=null,doomRequested:number|null=null,doomResult:'alive'|'dead'|null=null;
  if(e.kind==='hurt'){
   if(!fin(e.hpBefore)||!fin(e.incoming)||typeof e.formActive!=='boolean')return null;
   if((actual||e.formActive)&&e.hpBefore-e.incoming<=0&&e.hpBefore>1&&!(until>e.time)&&(e.formActive||!(cooldownUntil>e.time))){
    const p=actual??fallback;active=p;until=e.time+p.secs;if(!e.formActive)cooldownUntil=e.time+p.cd;triggered=true;
   }
   protectedIncoming=until>e.time?Math.min(e.incoming,Math.max(0,Math.floor(e.hpBefore-1))):e.incoming;
  }else if(e.kind==='main-hit'){
   if(!fin(e.damage))return null;nominalHeal=active&&until>e.time?e.damage*active.ls:0;
  }else if(e.kind==='tick'){
   if(!fin(e.hp)||!fin(e.maxHp)||e.maxHp<=0||e.hp>e.maxHp||e.deathAttemptResult!==undefined&&!['alive','dead'].includes(e.deathAttemptResult))return null;
   if(active&&!(until>e.time)){const p=active;active=null;if(e.hp>0&&e.hp<e.maxHp*p.hp){pendingUntil=e.time+10;pendingHp=p.hp;}}
   if(pendingUntil){
    if(!(pendingUntil>e.time)||!(e.hp>0)||e.hp>=e.maxHp*pendingHp)pendingUntil=0;
    else {doomRequested=Math.ceil(e.hp)+1;doomResult=e.deathAttemptResult??null;if(doomResult==='dead')pendingUntil=0;}
   }
   if(e.deathAttemptResult!==undefined&&doomRequested===null)return null;
  }else return null;
  if(nominalHeal!==null&&!Number.isFinite(nominalHeal))return null;
  rows.push({id:e.id,time:e.time,kind:e.kind,triggered,protectedIncoming,nominalHeal,doomRequested,doomResult,until,cooldownUntil,pendingUntil});
 }
 return {source:OLD_4692_SOURCE,scope:'historic post-shield damage guard and explicit heal/death callbacks only; final HP not inferred',rows,actualGameHp:null as null,completeStream:i.completeStream};
}
