/** Private historical 0.28.31 nominal direct-hit schedule. Not JERRY live.
 * All contacts are explicit receipts; no crit/echo/DoT/talent/card hooks. */
import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import layers from './old-client-job-factors.json' with {type:'json'};
const soulSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const OLD_RANGED_SOURCE={version:'0.28.31',mainSha:layers.sourceSHA,soulSha,serverVerified:false,
 offsets:{registry:3396822,cooldowns:3389160,power:3228033,release:3233550,projectile:3238794,cone:3244842,quickVolley:3246475,retreat:3249700,impact:3252158,ground:3253742,archer:3409995,hunter:3582723,ranger:3702749,alignment:3600573}};
type Owner='archer'|'hunter'|'ranger';
type Job=Owner|'bard'|'minstrel';
type Skill='double_strafe'|'arrow_shower'|'arrow_rain'|'arrow_repel'|'retreat'|'arcane_shot'|'fire_arrow'|'blitz_beat'|'claymore_trap'|'beast_strafing'|'phantasmic_arrow'|'arrow_storm'|'cluster_bomb'|'aimed_bolt';
type Definition={owner:Owner;base:number;cd:number;cast:number;slots:number;delay:number;gap:number;contact:'single'|'area'|'anchored'|'dynamic';window?:number;power:'ranged'|'hybrid';area:boolean;splash?:number;offset:number};
const definitions:Record<Skill,Definition>={
 double_strafe:{owner:'archer',base:56,cd:3,cast:0,slots:2,delay:.13,gap:.05,contact:'single',power:'ranged',area:false,offset:3409995},
 arrow_shower:{owner:'archer',base:33,cd:10,cast:0,slots:2,delay:0,gap:.16,contact:'area',power:'ranged',area:true,offset:3410692},
 arrow_rain:{owner:'archer',base:18.75,cd:10,cast:0,slots:12,delay:.55,gap:.06,contact:'area',power:'ranged',area:true,offset:3411254},
 arrow_repel:{owner:'archer',base:90,cd:8,cast:2,slots:1,delay:0,gap:0,contact:'dynamic',window:1.2,power:'ranged',area:false,offset:3415328},
 retreat:{owner:'archer',base:30,cd:9,cast:0,slots:1,delay:.2,gap:0,contact:'dynamic',window:9*60/2600,power:'ranged',area:false,offset:3411950},
 arcane_shot:{owner:'archer',base:29.7,cd:6,cast:0,slots:1,delay:.18,gap:0,contact:'anchored',power:'hybrid',area:false,splash:.6,offset:3412783},
 fire_arrow:{owner:'archer',base:18.15,cd:8,cast:0,slots:1,delay:.38,gap:0,contact:'anchored',power:'hybrid',area:true,splash:1,offset:3414382},
 blitz_beat:{owner:'hunter',base:33,cd:2.69,cast:0,slots:3,delay:.15,gap:.14,contact:'anchored',power:'ranged',area:false,splash:.7,offset:3582723},
 claymore_trap:{owner:'hunter',base:69,cd:10,cast:0,slots:2,delay:.2,gap:0,contact:'dynamic',window:11.8,power:'ranged',area:true,offset:3584281},
 beast_strafing:{owner:'hunter',base:75,cd:5,cast:0,slots:2,delay:0,gap:.1,contact:'dynamic',window:1.2,power:'ranged',area:false,offset:3586359},
 phantasmic_arrow:{owner:'hunter',base:102,cd:9,cast:0,slots:1,delay:0,gap:0,contact:'dynamic',window:1.3,power:'ranged',area:false,offset:3586804},
 arrow_storm:{owner:'ranger',base:23,cd:8,cast:0,slots:3,delay:.45,gap:.22,contact:'area',power:'ranged',area:true,offset:3702749},
 cluster_bomb:{owner:'ranger',base:92,cd:10,cast:0,slots:1,delay:.55,gap:0,contact:'anchored',power:'ranged',area:true,splash:.8,offset:3703406},
 aimed_bolt:{owner:'ranger',base:184,cd:6,cast:0,slots:1,delay:0,gap:0,contact:'dynamic',window:1.1,power:'ranged',area:false,offset:3705488}
};
type Timing={hastePct:number;skillCooldownHastePct:number;buffHastePct:number;dex:number;castHasteRatio:number;skillCastHasteRatio:number;buffCastHasteRatio:number;endlessMultiplier:number;firstReadySeconds?:number;projectileSpeedMultiplier:number;skillProjectileSpeedRatio:number};
type Target={id:string;category:'normal'|'elite'|'boss';undead:boolean;primary:boolean};
type Receipt={cast:number;slot:number;targetId:string;outcome:'hit'|'miss';conditionMultiplier:number;time?:number;anchorId?:string;stunned?:boolean};
type CastReceipt={cast:number;released:true;contactsComplete?:boolean};
type Input={version:string;mainSha:string;soulSha:string;job:Job;skill:Skill;level:1;mode:'expedition'|'raid';duration:number;timing:Timing;panel:Parameters<typeof estimateExactOldClientHit>[1];targets:readonly Target[];receipts:readonly Receipt[];casts:readonly CastReceipt[];scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;includeOperands?:boolean};
const fin=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const approx=(a:number,b:number)=>Math.abs(a-b)<=1e-7;
const rank=(j:Job)=>j==='archer'?1:j==='hunter'||j==='bard'?2:3;
const permitted=(j:Job,o:Owner)=>o==='archer'||o==='hunter'&&['hunter','ranger'].includes(j)||o==='ranger'&&j==='ranger';
export function exactOldRangedDefinition(skill:string){return Object.hasOwn(definitions,skill)?{...definitions[skill as Skill]}:null;}
export function scheduleExactOldRanged(i:Input){
 if(i.version!=='0.28.31'||i.mainSha!==layers.sourceSHA||i.soulSha!==soulSha||i.level!==1||!['archer','hunter','ranger','bard','minstrel'].includes(i.job)||!Object.hasOwn(definitions,i.skill)||i.scenario!=='unmodified-direct-midpoint'||!['expedition','raid'].includes(i.mode)||!fin(i.duration)||i.duration<=0||i.duration>600||!fin(i.cb)||i.cb<1||i.cb>2.5||typeof i.advanced!=='boolean'||!Array.isArray(i.targets)||!i.targets.length||i.targets.length>100||!Array.isArray(i.receipts)||i.receipts.length>20000||!Array.isArray(i.casts))return null;
 const q=definitions[i.skill],t=i.timing;
 if(!permitted(i.job,q.owner)||![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.dex,t.castHasteRatio,t.skillCastHasteRatio,t.buffCastHasteRatio,t.endlessMultiplier,t.firstReadySeconds??.4,t.projectileSpeedMultiplier,t.skillProjectileSpeedRatio].every(fin)||t.endlessMultiplier<=0||t.projectileSpeedMultiplier<=0)return null;
 const initial=t.firstReadySeconds??.4,cd=q.cd/(1+(t.hastePct+t.skillCooldownHastePct+t.buffHastePct)/100)*t.endlessMultiplier,castTime=q.cast*Math.max(0,1-t.dex/100)/(1+t.castHasteRatio+t.skillCastHasteRatio+t.buffCastHasteRatio);
 const cycle=cd+castTime;if(cycle<=0)return null;
 const slotTime=(release:number,slot:number)=>release+(i.skill==='double_strafe'?q.delay/(t.projectileSpeedMultiplier*(1+t.skillProjectileSpeedRatio)):q.delay)+(slot-1)*q.gap;
 const targets=new Map<string,Target>();
 for(const x of i.targets){if(!x||typeof x.id!=='string'||!x.id.trim()||targets.has(x.id)||!['normal','elite','boss'].includes(x.category)||typeof x.undead!=='boolean'||typeof x.primary!=='boolean')return null;targets.set(x.id,x);}
 if(i.targets.filter(x=>x.primary).length!==1)return null;
 const nominal:{cast:number;begin:number;release:number}[]=[];
 for(let begin=initial,n=1;begin+castTime<=i.duration+1e-9;begin+=cycle,n++){if(n>2000)return null;nominal.push({cast:n,begin,release:begin+castTime});}
 const casts=new Map<number,CastReceipt>();
 for(const c of i.casts){if(!c||!Number.isInteger(c.cast)||!nominal[c.cast-1]||c.released!==true||casts.has(c.cast)||c.contactsComplete!==undefined&&typeof c.contactsComplete!=='boolean')return null;casts.set(c.cast,c);}
 const seen=new Set<string>(),bySlot=new Map<string,Receipt[]>(),anchorByCast=new Map<number,string>();
 for(const r of i.receipts){
  const c=r?nominal[r.cast-1]:undefined;if(!r||!c||!casts.has(r.cast)||!Number.isInteger(r.slot)||r.slot<1||r.slot>q.slots||!targets.has(r.targetId)||!['hit','miss'].includes(r.outcome)||!fin(r.conditionMultiplier))return null;
  const key=JSON.stringify([r.cast,r.slot,r.targetId]);if(seen.has(key))return null;seen.add(key);
  const expected=slotTime(c.release,r.slot);
  if(q.contact==='dynamic'){
   // Trap slots are two separately armed objects, not staggered.
   const lower=i.skill==='claymore_trap'?c.release+.2:expected;
   if(!fin(r.time)||r.time<lower-1e-7||r.time>Math.min(i.duration,lower+q.window!)+1e-7)return null;
   if(i.skill==='claymore_trap'&&!approx((r.time-c.release)/.2,Math.round((r.time-c.release)/.2)))return null;
  }else if(expected>i.duration+1e-7||r.time!==undefined&&(!fin(r.time)||!approx(r.time,expected)))return null;
  if(q.contact==='anchored'||q.contact==='single'){
   const anchor=q.contact==='single'?r.targetId:r.anchorId;
   if(typeof anchor!=='string'||!targets.has(anchor))return null;
   if(anchorByCast.has(r.cast)&&anchorByCast.get(r.cast)!==anchor)return null;anchorByCast.set(r.cast,anchor);
  }
  if(i.skill==='aimed_bolt'&&r.outcome==='hit'&&typeof r.stunned!=='boolean')return null;
  const sk=JSON.stringify([r.cast,r.slot]),slot=bySlot.get(sk)??[];
  if(q.contact==='single'&&slot.length||i.skill==='claymore_trap'&&slot.length&&!approx(slot[0].time!,r.time!))return null;
  slot.push(r);bySlot.set(sk,slot);
 }
 const ledger:{id:string;src:Skill;part:string;time:number;target:string|null;cast:number;slot:number|null;damage:number|null;status:string;operand?:ReturnType<typeof historicalNativeOperand>}[]=[];
 const add=(c:number,slot:number|null,time:number,id:string|null,r?:Receipt)=>{
  let damage:number|null=null,status='unknown',operand:ReturnType<typeof historicalNativeOperand>|undefined;
  if(r?.outcome==='miss'){damage=0;status='explicit-miss';}
  else if(r&&id!==null){
   const target=targets.get(id)!;
   const native=(q.contact==='anchored'&&id!==r.anchorId?q.splash!:1)*(i.skill==='beast_strafing'&&target.category!=='normal'?1.5:1)*(i.skill==='aimed_bolt'&&r.stunned?2:1);
   const result=estimateExactOldClientHit({version:'0.28.31',soulSha,skill:i.skill,owner:q.owner,prePowerComponent:q.base,powerSelection:q.power,area:q.area},i.panel,{version:'0.28.31',mainSha:i.mainSha,job:i.job,rank:rank(i.job),mode:i.mode,target:target.category,undead:target.undead,scenario:i.scenario,cb:i.cb,advanced:i.advanced,skillConditionMultiplier:r.conditionMultiplier*native},true);
   if(result){damage=result.normal;status='hit-estimate';if(i.includeOperands)operand=historicalNativeOperand(result);}
  }
  ledger.push({id:'ranged:'+String(ledger.length+1),src:i.skill,part:'direct',time,target:id,cast:c,slot,damage,status,...(operand?{operand}:{})});
 };
 for(const c of nominal){
  for(let s=1;s<=q.slots;s++){
   const time=slotTime(c.release,s);if(time>i.duration+1e-7)continue;
   const rs=bySlot.get(JSON.stringify([c.cast,s]))??[];
   if(q.contact==='dynamic'){
    for(const r of rs)add(c.cast,s,r.time!,r.targetId,r);
    if(!casts.get(c.cast)?.contactsComplete)add(c.cast,s,time,null);
   }else if(q.contact==='single'){const r=rs[0];add(c.cast,s,time,r?.targetId??null,r);}
   else for(const target of i.targets){const r=rs.find(r=>r.targetId===target.id);add(c.cast,s,time,target.id,r);}
  }
 }
 ledger.sort((a,b)=>a.time-b.time||a.cast-b.cast);
 const known=ledger.reduce((n,e)=>n+(e.damage??0),0),unknown=ledger.filter(e=>e.damage===null).length;
 const primary=ledger.filter(e=>e.target&&targets.get(e.target)?.primary),primaryKnown=primary.reduce((n,e)=>n+(e.damage??0),0),primaryUnknown=primary.some(e=>e.damage===null)||ledger.some(e=>e.target===null&&e.damage===null);
 return {source:OLD_RANGED_SOURCE,definition:{...q},timing:{initial,cd,castTime,cycle},nominalCasts:nominal,ledger,aggregate:{knownDamage:known,unknownEvents:unknown,allDamage:unknown?null:known,primaryDamage:primaryUnknown?null:primaryKnown,nominalAllDps:unknown?null:known/i.duration,nominalPrimaryDps:primaryUnknown?null:primaryKnown/i.duration,actualGameDps:null as null}};
}
