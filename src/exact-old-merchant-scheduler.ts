/** Owner-private exact 0.28.31 merchant-family direct event schedule.
 * Historical nominal timings, explicit contacts, no JERRY live or full DPS. */
import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import layers from './old-client-job-factors.json' with {type:'json'};
const soulSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const OLD_MERCHANT_SOURCE={version:'0.28.31',soulSha,mainSha:layers.sourceSHA,serverVerified:false,offsets:{registry:3396822,power:3228033,initial:3227318,cooldown:3232822,at:3252158,zone:3526240,aura:3255700,projectile:3238794,returnProjectileMain:673863,zenyMarkMain:644926,markMain:658006,merchant:3437974,blacksmith:3916500,alchemist:3926120,genetic:3621541,mechanic:3670950,alignment:3600573}};
type Job='merchant'|'blacksmith'|'alchemist'|'genetic'|'mechanic';
type Skill='mammonite'|'cart_revolution'|'zeny_rain'|'cart_rush'|'vending'|'axe_tornado'|'axe_boomerang'|'rush_quake'|'greed'|'ore_discovery'|'acid_terror'|'demonstration'|'cart_cannon'|'cart_tornado'|'spore_explosion'|'acid_demonstration'|'mandragora_howl'|'arms_cannon'|'flame_launcher'|'vulcan_arm'|'cold_slower';
type Def={owner:Job;base:number;cd:number;delay:number;gap:number;slots:number;contact:'single'|'area'|'anchored'|'dynamic'|'return';power:'melee'|'max-melee-ranged';area:boolean;window?:number;splash?:number;extraCd?:number;offset:number};
const defs:Record<Skill,Def>={
 mammonite:{owner:'merchant',base:186,cd:4.5,delay:0,gap:0,slots:1,contact:'single',power:'melee',area:false,offset:3437974},
 cart_revolution:{owner:'merchant',base:81,cd:11,delay:.4,gap:0,slots:1,contact:'anchored',power:'melee',area:true,splash:1,offset:3438537},
 zeny_rain:{owner:'merchant',base:8,cd:9,delay:.3,gap:.55,slots:3,contact:'area',power:'melee',area:true,offset:3441528},
 cart_rush:{owner:'merchant',base:30,cd:9,delay:0,gap:0,slots:1,contact:'dynamic',power:'melee',area:true,window:.26,offset:3442379},
 vending:{owner:'merchant',base:85,cd:18,delay:2,gap:0,slots:1,contact:'area',power:'melee',area:true,extraCd:2,offset:3444144},
 axe_tornado:{owner:'blacksmith',base:17,cd:8,delay:0,gap:.25,slots:3,contact:'area',power:'melee',area:true,offset:3916240},
 axe_boomerang:{owner:'blacksmith',base:51,cd:7,delay:0,gap:.6,slots:2,contact:'return',power:'melee',area:false,window:3,offset:3916855},
 rush_quake:{owner:'blacksmith',base:120,cd:12,delay:0,gap:0,slots:1,contact:'area',power:'melee',area:true,offset:3917800},
 greed:{owner:'blacksmith',base:76,cd:16,delay:0,gap:0,slots:1,contact:'area',power:'melee',area:true,offset:3918440},
 ore_discovery:{owner:'blacksmith',base:55,cd:11,delay:0,gap:.12,slots:6,contact:'area',power:'melee',area:true,offset:3919020},
 acid_terror:{owner:'alchemist',base:85,cd:2.55,delay:0,gap:0,slots:1,contact:'dynamic',power:'melee',area:false,window:1.1,offset:3926120},
 demonstration:{owner:'alchemist',base:17,cd:12,delay:.95,gap:.5,slots:12,contact:'area',power:'max-melee-ranged',area:true,offset:3926647},
 cart_cannon:{owner:'genetic',base:79,cd:8,delay:.38,gap:0,slots:1,contact:'anchored',power:'melee',area:true,splash:.8,offset:3621541},
 cart_tornado:{owner:'genetic',base:17,cd:7,delay:0,gap:.25,slots:3,contact:'area',power:'melee',area:true,offset:3622258},
 spore_explosion:{owner:'genetic',base:121,cd:9,delay:1,gap:0,slots:1,contact:'anchored',power:'melee',area:true,splash:.7,offset:3622924},
 acid_demonstration:{owner:'genetic',base:61,cd:8,delay:.45,gap:.15,slots:5,contact:'single',power:'melee',area:false,offset:3623741},
 mandragora_howl:{owner:'genetic',base:8,cd:16,delay:0,gap:0,slots:1,contact:'area',power:'melee',area:true,offset:3625963},
 arms_cannon:{owner:'mechanic',base:81,cd:7,delay:.35,gap:0,slots:1,contact:'anchored',power:'melee',area:true,splash:1,offset:3670950},
 flame_launcher:{owner:'mechanic',base:54,cd:8,delay:0,gap:.2,slots:3,contact:'area',power:'melee',area:true,offset:3671772},
 vulcan_arm:{owner:'mechanic',base:19,cd:2.51,delay:0,gap:.06,slots:5,contact:'dynamic',power:'melee',area:false,window:1.1,offset:3673380},
 cold_slower:{owner:'mechanic',base:10,cd:13,delay:0,gap:0,slots:1,contact:'area',power:'melee',area:true,offset:3675862}
};
type Target={id:string;category:'normal'|'elite'|'boss';undead:boolean;primary:boolean};
type Receipt={cast:number;slot:number;targetId:string;outcome:'hit'|'miss';time?:number;anchorId?:string;/** exact incoming target mark before this event, excluding unknown poison */markPct:number;zenyMarked:boolean;conditionMultiplier:number};
type Cast={cast:number;released:true;contactsComplete?:boolean};
type Input={version:string;mainSha:string;soulSha:string;skill:Skill;job:Job;level:1;duration:number;mode:'raid'|'expedition';timing:{hastePct:number;skillCooldownHastePct:number;buffHastePct:number;endlessMultiplier:number;firstReadySeconds?:number};panel:Parameters<typeof estimateExactOldClientHit>[1];targets:readonly Target[];casts:readonly Cast[];receipts:readonly Receipt[];scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;includeOperands?:boolean};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const approx=(a:number,b:number)=>Math.abs(a-b)<=1e-7;
const rank=(j:Job)=>j==='merchant'?1:j==='blacksmith'||j==='alchemist'?2:3;
const allowed=(job:Job,o:Job)=>o==='merchant'||job===o||o==='blacksmith'&&job==='mechanic'||o==='alchemist'&&job==='genetic';
export function exactOldMerchantDefinition(s:string){return Object.hasOwn(defs,s)?{...defs[s as Skill]}:null;}
export function scheduleExactOldMerchant(i:Input){
 if(i.version!=='0.28.31'||i.mainSha!==layers.sourceSHA||i.soulSha!==soulSha||i.level!==1||!Object.hasOwn(defs,i.skill)||!['merchant','blacksmith','alchemist','genetic','mechanic'].includes(i.job)||!allowed(i.job,defs[i.skill].owner)||!['raid','expedition'].includes(i.mode)||i.scenario!=='unmodified-direct-midpoint'||!fin(i.duration)||i.duration<=0||i.duration>600||!fin(i.cb)||i.cb<1||i.cb>2.5||typeof i.advanced!=='boolean'||!Array.isArray(i.targets)||!i.targets.length||i.targets.length>100||!Array.isArray(i.casts)||!Array.isArray(i.receipts)||i.receipts.length>30000)return null;
 const q=defs[i.skill],t=i.timing;
 if(![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.endlessMultiplier,t.firstReadySeconds??.4].every(fin)||t.endlessMultiplier<=0)return null;
 const cd=q.cd/(1+(t.hastePct+t.skillCooldownHastePct+t.buffHastePct)/100)*t.endlessMultiplier+(q.extraCd??0);if(cd<=0)return null;
 const nominal:{cast:number;release:number}[]=[];
 for(let time=t.firstReadySeconds??.4,n=1;time<=i.duration+1e-9;time+=cd,n++){if(n>2000)return null;nominal.push({cast:n,release:time});}
 const targets=new Map<string,Target>();
 for(const x of i.targets){if(!x||typeof x.id!=='string'||!x.id.trim()||targets.has(x.id)||!['normal','elite','boss'].includes(x.category)||typeof x.undead!=='boolean'||typeof x.primary!=='boolean')return null;targets.set(x.id,x);}
 if(i.targets.filter(x=>x.primary).length!==1)return null;
 const casts=new Map<number,Cast>();for(const x of i.casts){if(!x||!Number.isInteger(x.cast)||!nominal[x.cast-1]||x.released!==true||casts.has(x.cast)||x.contactsComplete!==undefined&&typeof x.contactsComplete!=='boolean')return null;casts.set(x.cast,x);}
 const seen=new Set<string>(),bySlot=new Map<string,Receipt[]>(),anchor=new Map<number,string>();
 for(const r of i.receipts){
  const c=r?nominal[r.cast-1]:undefined;if(!r||!c||!casts.has(r.cast)||!Number.isInteger(r.slot)||r.slot<1||r.slot>q.slots||!targets.has(r.targetId)||!['hit','miss'].includes(r.outcome)||!fin(r.markPct)||typeof r.zenyMarked!=='boolean'||!fin(r.conditionMultiplier))return null;
  const key=JSON.stringify([r.cast,r.slot,r.targetId]);if(seen.has(key))return null;seen.add(key);
  const expected=c.release+q.delay+(r.slot-1)*q.gap;
  if(q.contact==='dynamic'||q.contact==='return'){
   const upper=q.contact==='return'?c.release+(r.slot===1?.6:q.window!):expected+q.window!;
   if(!fin(r.time)||r.time<expected-1e-7||r.time>Math.min(i.duration,upper)+1e-7)return null;
  }else if(expected>i.duration+1e-7||r.time!==undefined&&(!fin(r.time)||!approx(r.time,expected)))return null;
  if(q.contact==='anchored'){if(!r.anchorId||!targets.has(r.anchorId)||anchor.has(r.cast)&&anchor.get(r.cast)!==r.anchorId)return null;anchor.set(r.cast,r.anchorId);}
  const sk=JSON.stringify([r.cast,r.slot]),slot=bySlot.get(sk)??[];
  if(q.contact==='single'&&slot.length)return null;slot.push(r);bySlot.set(sk,slot);
 }
 const ledger:{id:string;src:Skill;part:string;time:number;target:string|null;cast:number;slot:number;damage:number|null;status:string;postHitStatus:string|null;operand?:ReturnType<typeof historicalNativeOperand>}[]=[];
 const add=(cast:number,slot:number,time:number,targetId:string|null,r?:Receipt)=>{
  let damage:number|null=null,status='unknown-contact',postHitStatus:string|null=null,operand:ReturnType<typeof historicalNativeOperand>|undefined;
  if(r?.outcome==='miss'){damage=0;status='explicit-miss';}
  else if(r&&targetId!==null){const target=targets.get(targetId)!;
   // Prior marks are an explicit receipt: not automatically inferred from
   // earlier skill events, since other target status refreshes can occur.
   const mark=1+r.markPct/100,zeny=r.zenyMarked?(target.category==='boss'?1.3:i.skill==='mammonite'?1.5:1):1;
   const splash=q.contact==='anchored'&&targetId!==r.anchorId?q.splash!:1;
   const val=estimateExactOldClientHit({version:'0.28.31',soulSha,skill:i.skill,owner:q.owner,prePowerComponent:q.base,powerSelection:q.power,area:q.area},i.panel,{version:'0.28.31',mainSha:i.mainSha,job:i.job,rank:rank(i.job),mode:i.mode,target:target.category,undead:target.undead,scenario:i.scenario,cb:i.cb,advanced:i.advanced,skillConditionMultiplier:r.conditionMultiplier*mark*zeny*splash},true);
   if(val){damage=val.normal;status='hit-estimate';if(i.includeOperands)operand=historicalNativeOperand(val);}
   postHitStatus=i.skill==='zeny_rain'?'zeny mark 10s; non-boss stun 1.2s':i.skill==='acid_terror'?'incoming mark 15% 5s':i.skill==='acid_demonstration'?'incoming mark 10% 3s':i.skill==='cold_slower'?'slow 3s; non-boss freeze 50% 1.5s':i.skill==='mandragora_howl'?'non-boss stun 1.5s; weaken 20% 5s':null;
  }
  ledger.push({id:'merchant:'+String(ledger.length+1),src:i.skill,part:q.contact==='return'?(slot===1?'outbound':'return'):'direct',time,target:targetId,cast,slot,damage,status,postHitStatus,...(operand?{operand}:{})});
 };
 for(const c of nominal)for(let slot=1;slot<=q.slots;slot++){
  const time=c.release+q.delay+(slot-1)*q.gap;if(time>i.duration+1e-7)continue;
  const rs=bySlot.get(JSON.stringify([c.cast,slot]))??[];
  if(q.contact==='dynamic'||q.contact==='return'){for(const r of rs)add(c.cast,slot,r.time!,r.targetId,r);if(!casts.get(c.cast)?.contactsComplete)add(c.cast,slot,time,null);}
  else if(q.contact==='single'){const r=rs[0];add(c.cast,slot,time,r?.targetId??null,r);}
  else for(const x of i.targets){const r=rs.find(r=>r.targetId===x.id);add(c.cast,slot,time,x.id,r);}
 }
 ledger.sort((a,b)=>a.time-b.time||a.cast-b.cast||a.slot-b.slot);
 const known=ledger.reduce((n,e)=>n+(e.damage??0),0),unknownEvents=ledger.filter(e=>e.damage===null).length;
 const primary=ledger.filter(e=>e.target&&targets.get(e.target)?.primary),p=primary.reduce((n,e)=>n+(e.damage??0),0),pu=primary.some(e=>e.damage===null)||ledger.some(e=>e.target===null&&e.damage===null);
 return {source:OLD_MERCHANT_SOURCE,definition:{...q},timing:{cooldown:cd},nominalCasts:nominal,ledger,aggregate:{knownDamage:known,unknownEvents,allDamage:unknownEvents?null:known,primaryDamage:pu?null:p,nominalAllDps:unknownEvents?null:known/i.duration,nominalPrimaryDps:pu?null:p/i.duration,actualGameDps:null as null}};
}
