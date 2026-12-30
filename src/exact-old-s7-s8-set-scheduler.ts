/** SHA-pinned historical 0.28.31 set callbacks; explicit event receipts only.
 * Raw proc amounts are not HP-capped effective damage or current-game DPS. */
export const OLD_S7_S8_SOURCE={version:'0.28.31',mainSha:'67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b',serverVerified:false,offsets:{membership:4266842,bst:4104213,bstCount:4107245,bstReflect:4110286,bstStomp:4130483,kill:4113530,damage:4106203,hurt:4109311,heal:4117809,penalty:4102220,chance:4102582,count:4102375,maxHp:4119384}};
const s7Ids=[4462,4352,4679,4242] as const,s8Ids=[4683,4684,4685,4686,4687,4688,4689] as const;
const fin=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function exactOldS7S8Tiers(ids:readonly number[]){
 if(!Array.isArray(ids)||!ids.every(n=>Number.isSafeInteger(n)&&n>0))return null;
 const unique=new Set(ids),s7=s7Ids.filter(n=>unique.has(n)).length,s8=s8Ids.filter(n=>unique.has(n)).length;
 return {s7:s7===4?4:s7>=3?3:0,s8:s8===7?7:s8>=5?5:s8>=3?3:0,unique};
}
type Event={kind:'bst';id:string;time:number;cardId:number;/** amount already passed into native bst (incl. parent factors) */parentAmount:number;radius:number}|{kind:'kill';id:string;time:number;origin:'main'|'proc'|'other'}|{kind:'tick';id:string;time:number;dt:number};
type Contact={target:string;alive:boolean;hpBefore?:number};
type Receipt={eventId:string;contacts:readonly Contact[]};
type Input={version:string;mainSha:string;ids:readonly number[];mode:'ordinary'|'pvp-like';duration:number;events:readonly Event[];receipts:readonly Receipt[];completeStream:boolean};
type Aftershock={eventId:string;time:number;sourceId:number;radius:number;target:string|null;raw:number|null;effective:number|null};
type State={time:number;stacks:number;stackUntil:number;mad:number;rageUntil:number;weakUntil:number;aftershockUntil:number};
export function replayExactOldS7S8(i:Input){
 const tiers=exactOldS7S8Tiers(i.ids);
 if(!tiers||i.version!==OLD_S7_S8_SOURCE.version||i.mainSha!==OLD_S7_S8_SOURCE.mainSha||!['ordinary','pvp-like'].includes(i.mode)||!fin(i.duration)||i.duration>86400||!Array.isArray(i.events)||i.events.length>100000||!Array.isArray(i.receipts)||typeof i.completeStream!=='boolean')return null;
 const k=i.mode==='pvp-like'?.5:1;
 const receiptMap=new Map<string,Receipt>();
 for(const r of i.receipts){
  if(!r||typeof r.eventId!=='string'||!r.eventId||receiptMap.has(r.eventId)||!Array.isArray(r.contacts)||r.contacts.length>10000)return null;
  const unique=new Set<string>();
  for(const x of r.contacts){if(!x||typeof x.target!=='string'||!x.target||unique.has(x.target)||typeof x.alive!=='boolean'||x.hpBefore!==undefined&&(!fin(x.hpBefore)||x.alive&&x.hpBefore===0))return null;unique.add(x.target);}
  receiptMap.set(r.eventId,r);
 }
 let last=0,stackUntil=0,stack=0,aftershockUntil=0,mad=0,rageUntil=0,weakUntil=0,nominalHeal=0;
 const seen=new Set<string>(),used=new Set<string>(),ledger:Aftershock[]=[],states:State[]=[],rageWindows:{start:number;end:number;weakEnd:number}[]=[];
 const sample=(time:number):State=>({time,stacks:stackUntil>time?stack:0,stackUntil,mad,rageUntil,weakUntil,aftershockUntil});
 for(const e of i.events){
  if(!e||typeof e.id!=='string'||!e.id||seen.has(e.id)||!fin(e.time)||e.time<last||e.time>i.duration)return null;
  seen.add(e.id);last=e.time;
  if(e.kind==='bst'){
   if(!s7Ids.includes(e.cardId as typeof s7Ids[number])||!tiers.unique.has(e.cardId)||!fin(e.parentAmount)||!fin(e.radius))return null;
   if(tiers.s7>=3){
    const before=stackUntil>e.time?stack:0;
    if(tiers.s7>=4&&before>=10&&aftershockUntil<=e.time){
     aftershockUntil=e.time+8;
     const radius=e.radius+2,amount=e.parentAmount*.5*k;
     if(!Number.isFinite(radius)||!Number.isFinite(amount))return null;
     const raw=amount>0?Math.max(1,Math.round(amount)):0;
     const r=receiptMap.get(e.id);
     if(r)used.add(e.id);
     if(!r)ledger.push({eventId:e.id,time:e.time,sourceId:e.cardId,radius,target:null,raw:raw===0?0:null,effective:raw===0?0:null});
     else if(!r.contacts.length)ledger.push({eventId:e.id,time:e.time,sourceId:e.cardId,radius,target:null,raw:0,effective:0});
     else for(const c of r.contacts)ledger.push({eventId:e.id,time:e.time,sourceId:e.cardId,radius,target:c.target,raw:c.alive?raw:0,effective:!c.alive||raw===0?0:c.hpBefore===undefined?null:Math.min(c.hpBefore,raw)});
    }
    stack=Math.min(10,before+1);stackUntil=e.time+8;
   }
  }else if(e.kind==='kill'){
   if(!['main','proc','other'].includes(e.origin))return null;
   // Only actual native dKill hook receipts count. No inferred kills from damage rows.
   if(tiers.s8>=7&&weakUntil<=e.time){mad++;if(mad>=100){mad=0;rageUntil=e.time+8;weakUntil=e.time+11;rageWindows.push({start:e.time,end:rageUntil,weakEnd:weakUntil});}}
  }else if(e.kind==='tick'){
   if(!fin(e.dt)||e.dt>i.duration)return null;
   if(tiers.s7>=3&&stackUntil>e.time)nominalHeal+=.3*stack*e.dt;
  }else return null;
  states.push(sample(e.time));
 }
 if(used.size!==receiptMap.size||!Number.isFinite(nominalHeal))return null;
 const raw=ledger.reduce((n,x)=>n+(x.raw??0),0),effective=ledger.reduce((n,x)=>n+(x.effective??0),0);
 if(!Number.isFinite(raw)||!Number.isFinite(effective))return null;
 return {source:OLD_S7_S8_SOURCE,scope:'historical explicit callbacks; not current-game DPS',mode:i.mode,tiers:{s7:tiers.s7,s8:tiers.s8},states,final:sample(i.duration),rageWindows,ledger,nominalHeal,
  aggregate:{knownRaw:raw,allRaw:i.completeStream&&ledger.every(x=>x.raw!==null)?raw:null,knownEffective:effective,allEffective:i.completeStream&&ledger.every(x=>x.effective!==null)?effective:null,actualGameDps:null as null}};
}
/** Separate normal damage / incoming damage, never multiply the S7 proc row again. */
export function oldS7S8Factors(state:State,mode:Input['mode'],tiers:{s7:number;s8:number},time:number){
 if(!state||!fin(time)||time<state.time||!['ordinary','pvp-like'].includes(mode)||![0,3,4].includes(tiers.s7)||![0,3,5,7].includes(tiers.s8))return null;
 const stacks=tiers.s7>=3&&state.stackUntil>time?state.stacks:0;
 const rage=tiers.s8===7&&state.rageUntil>time,weak=tiers.s8===7&&!rage&&state.weakUntil>time,k=mode==='pvp-like'?.5:1;
 return {stacks,normalDamageMultiplier:rage?1+.5*k:weak?.7:1,incomingDamageMultiplier:1-.015*stacks,nominalHealPerSecond:.3*stacks,weakSlow:weak?.3:0,penaltyScale:tiers.s8>=5?0:tiers.s8>=3?.5:1,rage,weak};
}
const penaltyCards={cDmg:4684,cStill:4687,cHurt:4683,cSelf:4685,cSpd:4684,cCd:4686,cHp:4689,cRegen:4688} as const;
export function oldMadPenaltyScale(key:keyof typeof penaltyCards,cardId:number,s8:number,value:number){
 if(!Object.hasOwn(penaltyCards,key)||penaltyCards[key]!==cardId||![0,3,5,7].includes(s8)||!fin(value))return null;
 return value*(s8>=5?0:s8>=3?.5:1);
}
export function oldMadMaxHp(base:number,s8:number,card4689Penalty:number){
 if(!fin(base)||base<=0||![0,3,5,7].includes(s8)||!fin(card4689Penalty)||card4689Penalty>1)return null;
 const hp=(1-card4689Penalty*(s8>=5?0:s8>=3?.5:1))*(s8>=5?.85:1);
 return hp<1?Math.max(30,Math.round(base*hp)):base;
}
/** Native chM always caps even when rage is inactive; only mad-flagged callsites double. */
export function oldMadChance(base:number,cardId:number,rage:boolean,mode:Input['mode']){
 if(!fin(base)||base>1||typeof rage!=='boolean'||!['ordinary','pvp-like'].includes(mode)||![4685,4686].includes(cardId))return null;
 return Math.min(.5,base*(rage&&mode==='ordinary'?2:1));
}
/** S8 count reduction only 4684/4688 callsites; S2 overlapping OR, not quartered. */
export function oldMadCount(base:number,cardId:number,rage:boolean,s2Overclock:boolean,mode:Input['mode']){
 if(!Number.isSafeInteger(base)||base<=0||![4684,4688].includes(cardId)||typeof rage!=='boolean'||typeof s2Overclock!=='boolean'||!['ordinary','pvp-like'].includes(mode))return null;
 return mode==='ordinary'&&(rage||s2Overclock)?Math.max(2,Math.floor(base/2)):base;
}
