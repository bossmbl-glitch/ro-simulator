/** Private SHA-pinned 0.28.31 S1–S3 event-only replay, not a game server. */
export const OLD_SET_SOURCE={version:'0.28.31',mainSha:'67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b',soulSha:'111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c',serverVerified:false,offsets:{config:4264800,tier:4099958,avg:4121504,proc:656736,kill:663972,s1:4103500,s2:4101261,s3:4112214,setTick:4115393,areaTick:4117515,timer:4139810,normalMultiplier:4104071,hurt:4107903}};
const members={S1:[4346,4347,4348,4349,4350,4351,4352,4675,4676],S2:[4392,4354,4669,4242,4342,4352,4672,4673,4674,4675,4676,4358,4360,4361],S3:[4690,4691,4692,4248,4205,4685,4686,4677,4678,4679,4681,4682,4198,4138,4203]};
const alias:Record<number,number>={4352:4346,4675:4351,4676:4349};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export function oldSetTiers(ids:readonly number[]){
 if(!Array.isArray(ids)||!ids.every(Number.isSafeInteger))return null;
 const set=new Set(ids),count=(k:keyof typeof members)=>new Set(members[k].filter(x=>set.has(x)).map(x=>k==='S1'?alias[x]??x:x)).size;
 const n1=count('S1'),n2=count('S2'),n3=count('S3');
 return {S1:n1>=6?6:n1>=3?3:0,S2:n2>=5?5:n2>=3?3:0,S3:n3>=5?5:n3>=3?3:0,n1,n2,n3};
}
type Hit={kind:'hit';time:number;damage:number;src?:string;part?:string};
type Kill={kind:'kill';time:number;id:string;target:'normal'|'elite'|'boss';/** actual kill hook receipt, even proc kill */origin:'main'|'proc'|'other'};
type Tick={kind:'tick';time:number;s1Choice?:0|1|2|3|4|5;maxHp:number;shieldBefore:number};
type Event=Hit|Kill|Tick;
type Contact={target:string;boss:boolean;alive:boolean};
type Receipt={eventId:string;/** explicit selection/contact; empty means no target */contacts:readonly Contact[];zoneSelected?:boolean};
type Input={version:string;mainSha:string;ids:readonly number[];mode:'pvp-like'|'ordinary';basicAttack:string;events:readonly Event[];receipts:readonly Receipt[];duration:number;/** all game ticks / all main hits and kill hooks in observation window captured */completeStream:boolean};
type Zone={id:string;kind:'blizzard'|'quicksand'|'sandstorm';u:number;nx:number;tk:number;mult:number;radius:number};
type Row={id:string;time:number;src:string;part:string;kind:string;target:string|null;damage:number|null;nominalAmount:number|null;radius:number|null;status:string};
export function replayExactOldS1S3(i:Input){
 const tiers=oldSetTiers(i.ids);
 if(!tiers||i.version!=='0.28.31'||i.mainSha!==OLD_SET_SOURCE.mainSha||!['pvp-like','ordinary'].includes(i.mode)||typeof i.basicAttack!=='string'||!i.basicAttack||!fin(i.duration)||i.duration<=0||!Array.isArray(i.events)||!Array.isArray(i.receipts)||typeof i.completeStream!=='boolean'||i.events.length>100000)return null;
 const receiptMap=new Map<string,Receipt>();for(const r of i.receipts){if(!r||!r.eventId||receiptMap.has(r.eventId)||!Array.isArray(r.contacts)||r.zoneSelected!==undefined&&typeof r.zoneSelected!=='boolean')return null;const seen=new Set<string>();for(const c of r.contacts){if(!c||!c.target||seen.has(c.target)||typeof c.alive!=='boolean'||typeof c.boss!=='boolean')return null;seen.add(c.target);}receiptMap.set(r.eventId,r);}
 const killIds=new Set<string>(),tickTimes=new Set(i.events.filter(e=>e?.kind==='tick').map(e=>e.time));
 const used=new Set<string>(),ledger:Row[]=[],windows:{set:string;start:number;end:number}[]=[],zones:Zone[]=[];
 const k=i.mode==='pvp-like'?.5:1;let avg=0,src=i.basicAttack,seq=0,zseq=0,last=0,s1Next:number|undefined,s2Next:number|undefined,s3Next:number|undefined,q:number[]=[],qNext=0,orderUnresolved=false;
 const emit=(time:number,part:string,kind:string,mult:number,radius:number|null,limit?:number,slow=false)=>{
  const id='e'+ ++seq,r=receiptMap.get(id),amount=avg*mult*k;
  if(!Number.isFinite(amount))return false;
  if(r){if(limit!==undefined&&r.contacts.length>limit||r.zoneSelected!==undefined)return false;used.add(id);}
  if(amount===0){ledger.push({id,time,src,part,kind,target:null,damage:0,nominalAmount:0,radius,status:'zero-running-average'});return true;}
  if(!r){ledger.push({id,time,src,part,kind,target:null,damage:null,nominalAmount:amount,radius,status:'contact-unknown'});return true;}
  if(!r.contacts.length)ledger.push({id,time,src,part,kind,target:null,damage:0,nominalAmount:amount,radius,status:'explicit-no-contact'});
  for(const c of r.contacts)ledger.push({id,time,src,part,kind,target:c.target,damage:c.alive?Math.max(1,Math.round(amount)):0,nominalAmount:amount,radius,status:c.alive?(slow&&k===1&&!c.boss?'direct-proc; slow 1s':'direct-proc'):'target-not-alive'});
  return true;
 };
 const addZone=(kind:Zone['kind'],t:number,sec:number,tick:number,mult:number,radius:number,cap:number)=>{
  if(zones.filter(z=>z.kind===kind).length>=cap){const p=zones.findIndex(z=>z.kind===kind);zones.splice(p,1);}
  zones.push({id:'z'+ ++zseq,kind,u:t+sec,nx:t+tick,tk:tick,mult,radius});
 };
 const status=(t:number,part:string,kind:string,radius:number|null,info:string)=>{
  const id='e'+ ++seq;ledger.push({id,time:t,src,part,kind,target:null,damage:0,nominalAmount:null,radius,status:info});return id;
 };
 const s1=(n:number,t:Tick)=>{
  if(n===0)return emit(t.time,'S1','slash',3,3);
  if(n===2)return emit(t.time,'S1','cart',3,2.5);
  if(n===5)return emit(t.time,'S1','arrow-chain',1.5,4,5);
  if(n===4){status(t.time,'S1','shield',null,'shield added '+Math.max(0,Math.min(t.maxHp*.2,t.shieldBefore+t.maxHp*.08*k)-t.shieldBefore));return true;}
  const id='e'+ ++seq,r=receiptMap.get(id);
  if(r)used.add(id);
  if(n===1){
   if(r?.zoneSelected!==undefined)return false;
   if(!r){ledger.push({id,time:t.time,src,part:'S1',kind:'armor-break',target:null,damage:null,nominalAmount:null,radius:4,status:'target-unknown'});return true;}
   for(const c of r.contacts)if(c.alive)ledger.push({id,time:t.time,src,part:'S1',kind:'armor-break',target:c.target,damage:0,nominalAmount:null,radius:4,status:'5 stacks / 6s; incoming damage +'+10*k+'%'});
   if(!r.contacts.length)ledger.push({id,time:t.time,src,part:'S1',kind:'armor-break',target:null,damage:0,nominalAmount:null,radius:4,status:'explicit-no-contact'});return true;
  }
  if(r&&(!r.contacts.length&&typeof r.zoneSelected==='boolean')){if(r.zoneSelected)addZone('blizzard',t.time,4,.5,.5,3,2);}
  else if(r)return false;
  ledger.push({id,time:t.time,src,part:'S1',kind:'blizzard-spawn',target:null,damage:r?0:null,nominalAmount:null,radius:3,status:r?(r.zoneSelected?'zone selected':'no center selected'):'center unknown; future ticks not inferred'});return true;
 };
 for(const e of i.events){
  if(!e||!fin(e.time)||e.time<last||e.time>i.duration)return null;last=e.time;
  if(e.kind==='hit'){if(!fin(e.damage)||e.src!==undefined&&typeof e.src!=='string'||e.part!==undefined&&typeof e.part!=='string')return null;if(e.damage>0&&!e.part){avg=avg?avg*.97+e.damage*.03:e.damage;src=e.src||src;}continue;}
  if(e.kind==='kill'){
   if(typeof e.id!=='string'||!e.id||killIds.has(e.id)||!['normal','elite','boss'].includes(e.target)||!['main','proc','other'].includes(e.origin))return null;
   killIds.add(e.id);
   if(tiers.S3>=3&&e.target!=='normal'){
    // A proc kill callback may run inside reverse traversal of the area
    // array. If a 6-zone eviction occurs, external replay lacks the exact
    // in-tick index mutation ordering. Do not advertise complete aggregate.
    if(e.origin!=='main'&&tickTimes.has(e.time)||e.origin==='proc'&&zones.filter(z=>z.kind==='quicksand').length>=6)orderUnresolved=true;
    addZone('quicksand',e.time,4,.5,.5,2,6);
   }continue;
  }
  if(e.kind!=='tick'||!fin(e.maxHp)||e.maxHp<=0||!fin(e.shieldBefore)||e.shieldBefore>e.maxHp*.2+1e-7)return null;
  const t=e.time;
  if(tiers.S1>=3){
   const nextS1=s1Next??t+20;s1Next=nextS1;
   if(t>=nextS1){s1Next=t+20;if(tiers.S1>=6){q=[0,1,2,3,4,5];qNext=t;}else {if(!Number.isInteger(e.s1Choice)||e.s1Choice!<0||e.s1Choice!>5)return null;if(!s1(e.s1Choice!,e))return null;}}
   if(q.length&&t>=qNext){if(!s1(q.shift()!,e))return null;qNext=t+.3;if(!q.length)windows.push({set:'S1',start:t,end:t+10});}
  }
  if(tiers.S2>=5){const nextS2=s2Next??t+60;s2Next=nextS2;if(t>=nextS2){s2Next=t+60;windows.push({set:'S2',start:t,end:t+10});}}
  if(tiers.S3>=5){const nextS3=s3Next??t+45;s3Next=nextS3;if(t>=nextS3){s3Next=t+45;windows.push({set:'S3',start:t,end:t+8});addZone('sandstorm',t,8,.5,1,4,1);}}
  // Exact reverse traversal, exclusive expiry and no catch-up multiple ticks.
  for(let n=zones.length-1;n>=0;n--){const z=zones[n];if(!(z.u>t)){zones.splice(n,1);continue;}if(t<z.nx)continue;z.nx=t+z.tk;if(!emit(t,z.kind==='blizzard'?'S1':'S3',z.kind,z.mult,z.radius,undefined,true))return null;}
 }
 if(used.size!==receiptMap.size)return null;
 const known=ledger.reduce((n,r)=>n+(r.damage??0),0),unknown=ledger.filter(r=>r.damage===null).length;
 if(!Number.isFinite(known)||!Number.isFinite(avg))return null;
 return {source:OLD_SET_SOURCE,scope:'explicit ordered observations / historical raw proc damage (not HP-capped effective damage)',mode:i.mode,tiers,ledger,windows,average:avg,orderUnresolved,aggregate:{knownProcDamage:known,unknownEvents:unknown,allProcDamage:unknown||!i.completeStream||orderUnresolved?null:known,effectiveProcDamage:null as null,actualGameDps:null as null}};
}
const capacityCalls=new Set([4674,4669,4681,4685,4392,4687,4677,4689]);
const countCalls=new Set([4354,4352,4679,4675,4688,4242,4690,4682,4684]);
const cooldownCalls=new Set([4354,4690,4672]);
/** Callers must supply the exact historical card callsite for each distinct S2 modifier. */
export function oldSetFactors(replay:NonNullable<ReturnType<typeof replayExactOldS1S3>>,time:number,mode:'ordinary'|'pvp-like',input:{baseCapacity:number;baseCd:number;baseCount:number;armorBreakActive:boolean;capacityCardId?:number;countCardId?:number;cooldownCardId?:number}){
 if(!fin(time)||!['ordinary','pvp-like'].includes(mode)||mode!==replay.mode||!fin(input.baseCapacity)||input.baseCapacity>2147483647||!fin(input.baseCd)||!fin(input.baseCount)||typeof input.armorBreakActive!=='boolean')return null;
 const active=(set:string)=>replay.windows.some(w=>w.set===set&&w.start<=time&&time<w.end),k=mode==='pvp-like'?.5:1,overclock=active('S2')&&k===1;
 return {capacity:(input.baseCapacity|0)+(replay.tiers.S2>=3&&capacityCalls.has(input.capacityCardId??-1)?1:0),effectiveCooldown:input.baseCd*(overclock&&cooldownCalls.has(input.cooldownCardId??-1)?.5:1),effectiveCount:overclock&&countCalls.has(input.countCardId??-1)?Math.max(2,Math.floor(input.baseCount/2)):input.baseCount,normalDamageMultiplier:(active('S1')?1+.2*k:1)*(active('S3')?1+.15*k:1)*(input.armorBreakActive?1+.1*k:1),incomingDamageMultiplier:active('S1')?1-.15*k:1,procDamageMultiplier:k,overclock};
}
