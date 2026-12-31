/** Private exact-source 0.28.31 summon baseline. Nominal elapsed clock, not
 * frame-exact server or JERRY live. Explicit receipts or separately selected
 * hypothetical always-in-range static dummy. No automatic crit/cards/echo. */
import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import layers from './old-client-job-factors.json' with {type:'json'};
const soulSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const OLD_SUMMON_SOURCE={version:'0.28.31',mainSha:layers.sourceSHA,soulSha,serverVerified:false,offsets:{summon:3526504,callHomunculus:3927428,flora:3928179,silverSniper:3674148,shadowWarrior:3660029,wargStrike:3704152,hellsPlant:3624464,power:3228033,cooldown:3232822,initial:3227318}};
type Skill='call_homunculus'|'summon_flora'|'silver_sniper'|'shadow_warrior'|'warg_strike'|'hells_plant';
type Job='alchemist'|'genetic'|'mechanic'|'kagerou_rank3'|'ranger';
const defs={
 call_homunculus:{owner:'alchemist',base:48,cd:26,life:18,every:1,delay:.12,power:'melee',area:false,snapshot:'impact'},
 summon_flora:{owner:'alchemist',base:34,cd:16,life:14,every:.9,delay:.2,power:'max-melee-ranged',area:true,snapshot:'impact'},
 silver_sniper:{owner:'mechanic',base:40,cd:16,life:10,every:.8,delay:.2,power:'melee',area:false,snapshot:'cast'},
 shadow_warrior:{owner:'kagerou_rank3',base:65,cd:9,life:0,every:.16,delay:.12,power:'ranged',area:false,snapshot:'cast'},
 hells_plant:{owner:'genetic',base:40,cd:18,life:12,every:.8,delay:.2,power:'melee',area:true,snapshot:'cast'},
 warg_strike:{owner:'ranger',base:168,cd:9,life:1.35,every:.5,delay:.12,power:'ranged',area:false,snapshot:'cast'}
} as const;
type Target={id:string;category:'normal'|'elite'|'boss';undead:boolean;primary:boolean};
type Check={cast:number;unit:number;check:number;selection:'target'|'no-target';targetId?:string;aliveAtImpact?:boolean;conditionMultiplier?:number;splash?:readonly {targetId:string;hit:boolean;conditionMultiplier:number}[]};
type Cast={cast:number;released:true};
type Input={version:string;mainSha:string;soulSha:string;skill:Skill;job:Job;level:1;mode:'raid'|'expedition';duration:number;timing:{hastePct:number;skillCooldownHastePct:number;buffHastePct:number;endlessMultiplier:number;firstReadySeconds?:number};modifiers:{countBonus:number;durationRatio:number;homunHasteRatio:number};panel:Parameters<typeof estimateExactOldClientHit>[1];targets:readonly Target[];casts:readonly Cast[];checks:readonly Check[];contactMode:'explicit-receipts'|'hypothetical-single-static-dummy';scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;includeOperands?:boolean};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const rank=(j:Job)=>j==='alchemist'?2:3;
function allowed(s:Skill,j:Job){return (s==='call_homunculus'||s==='summon_flora')?j==='alchemist'||j==='genetic':defs[s].owner===j;}
export function scheduleExactOldMerchantSummon(i:Input){
 if(i.version!=='0.28.31'||i.mainSha!==layers.sourceSHA||i.soulSha!==soulSha||i.level!==1||!Object.hasOwn(defs,i.skill)||!allowed(i.skill,i.job)||!['raid','expedition'].includes(i.mode)||!['explicit-receipts','hypothetical-single-static-dummy'].includes(i.contactMode)||i.scenario!=='unmodified-direct-midpoint'||!fin(i.duration)||i.duration<=0||i.duration>600||!fin(i.cb)||i.cb<1||i.cb>2.5||typeof i.advanced!=='boolean'||!Array.isArray(i.targets)||i.targets.length<1||i.targets.length>100||!Array.isArray(i.casts)||!Array.isArray(i.checks)||i.checks.length>30000)return null;
 const d=defs[i.skill],t=i.timing,m=i.modifiers,shadow=i.skill==='shadow_warrior',warg=i.skill==='warg_strike',splashing=warg||i.skill==='hells_plant',hyp=i.contactMode==='hypothetical-single-static-dummy';
 if(![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.endlessMultiplier,t.firstReadySeconds??.4,m.countBonus,m.durationRatio,m.homunHasteRatio].every(fin)||t.endlessMultiplier<=0||m.countBonus>20||m.durationRatio>10||warg&&m.durationRatio!==0||m.homunHasteRatio>10||i.skill!=='call_homunculus'&&m.homunHasteRatio!==0||hyp&&(i.targets.length!==1||i.checks.length||i.casts.length))return null;
 // Warg fixed lifetime, no duration modifier aspect. Shadow duration changes
 // buff only; its scheduled slashes use independent count modifier.
 const unitCount=shadow?1:Math.floor(m.countBonus)+1,shadowHits=Math.ceil(3*(1+m.countBonus));
 const life=warg?d.life:d.life*(1+m.durationRatio),every=i.skill==='call_homunculus'?d.every/(1+m.homunHasteRatio):d.every;
 const cd=d.cd/(1+(t.hastePct+t.skillCooldownHastePct+t.buffHastePct)/100)*t.endlessMultiplier;
 if(cd<=0)return null;
 const targets=new Map<string,Target>();
 for(const x of i.targets){if(!x||typeof x.id!=='string'||!x.id.trim()||targets.has(x.id)||!['normal','elite','boss'].includes(x.category)||typeof x.undead!=='boolean'||typeof x.primary!=='boolean')return null;targets.set(x.id,x);}
 if(i.targets.filter(x=>x.primary).length!==1)return null;
 const primary=i.targets.find(x=>x.primary)!;
 const nominal:{cast:number;release:number}[]=[];
 for(let time=t.firstReadySeconds??.4,n=1;time<=i.duration+1e-9;time+=cd,n++){if(n>2000)return null;nominal.push({cast:n,release:time});}
 const castSet=new Set<number>();
 for(const c of i.casts){if(!c||!Number.isInteger(c.cast)||!nominal[c.cast-1]||c.released!==true||castSet.has(c.cast))return null;castSet.add(c.cast);}
 const checks=new Map<string,Check>();
 for(const r of i.checks){if(!r||!Number.isInteger(r.cast)||!castSet.has(r.cast)||!Number.isInteger(r.unit)||r.unit<1||r.unit>unitCount||!Number.isInteger(r.check)||r.check<1||!['target','no-target'].includes(r.selection))return null;
  if(r.selection==='target'&&(!r.targetId||!targets.has(r.targetId)||r.aliveAtImpact!==undefined&&typeof r.aliveAtImpact!=='boolean'||r.aliveAtImpact===true&&!fin(r.conditionMultiplier)))return null;
  if(r.selection==='no-target'&&(r.targetId!==undefined||r.aliveAtImpact!==undefined||r.conditionMultiplier!==undefined||r.splash!==undefined))return null;
  if(r.splash!==undefined&&(!splashing||r.aliveAtImpact!==true||!Array.isArray(r.splash)))return null;
  const seen=new Set<string>();
  for(const x of r.splash??[]){if(!x||!targets.has(x.targetId)||x.targetId===r.targetId||seen.has(x.targetId)||typeof x.hit!=='boolean'||!fin(x.conditionMultiplier))return null;seen.add(x.targetId);}
  const k=JSON.stringify([r.cast,r.unit,r.check]);if(checks.has(k))return null;checks.set(k,r);
 }
 const rows:{id:string;src:Skill;part:'direct'|'splash'|'check';time:number;cast:number;unit:number;check:number;target:string|null;status:string;damage:number|null;hypothetical:boolean;operand?:ReturnType<typeof historicalNativeOperand>}[]=[];
 const used=new Set<string>();
 let ordinal=0;
 const add=(cast:number,unit:number,check:number,time:number,target:string|null,part:'direct'|'splash'|'check',status:string,damage:number|null,operand?:ReturnType<typeof historicalNativeOperand>)=>{rows.push({id:'summon:'+ ++ordinal,src:i.skill,part,time,cast,unit,check,target,status,damage,hypothetical:hyp,...(operand?{operand}:{})});};
 const hit=(target:string,mult:number)=>{
  const x=targets.get(target)!;
  return estimateExactOldClientHit({version:'0.28.31',soulSha,skill:i.skill,owner:d.owner,prePowerComponent:d.base,powerSelection:d.power,area:d.area},i.panel,{version:'0.28.31',mainSha:i.mainSha,job:i.job,rank:rank(i.job),mode:i.mode,target:x.category,undead:x.undead,scenario:i.scenario,cb:i.cb,advanced:i.advanced,skillConditionMultiplier:mult},true);
 };
 for(const c of nominal){
  if(!hyp&&!castSet.has(c.cast)){add(c.cast,0,0,c.release,null,'check','release-unconfirmed',null);continue;}
  for(let unit=1;unit<=unitCount;unit++){
   // A shadow's scheduled impact chooses live target only at the hit time;
   // a summon checks availability at .4 then every attack interval/retry.
   for(let at=shadow?d.delay:.4,n=1;shadow?n<=shadowHits:at<=life+1e-9;n++){
    if(n>4000||rows.length>200000)return null;
    const checkTime=c.release+at,impact=checkTime+(shadow?0:d.delay);
    if(checkTime>i.duration+1e-9)break;
    const key=JSON.stringify([c.cast,unit,n]),r:Check|undefined=hyp?{cast:c.cast,unit,check:n,selection:'target',targetId:primary.id,aliveAtImpact:true,conditionMultiplier:1}:checks.get(key);
    if(!r){add(c.cast,unit,n,checkTime,null,'check','selection-unconfirmed',null);break;}
    used.add(key);
    if(r.selection==='no-target'){
     add(c.cast,unit,n,checkTime,null,'check','explicit-no-target',0);at+=shadow?d.every:.2;continue;
    }
    if(impact<=i.duration+1e-9){
     const direct=r.aliveAtImpact===true?hit(r.targetId!,r.conditionMultiplier!):null;
     const val=r.aliveAtImpact===false?0:direct?.normal??null;
     add(c.cast,unit,n,impact,r.targetId!,'direct',val===null?'impact-unconfirmed':r.aliveAtImpact?'hit-estimate':'target-dead',val,i.includeOperands&&direct?historicalNativeOperand(direct):undefined);
     if(splashing&&r.aliveAtImpact===true)for(const target of i.targets){
      if(target.id===r.targetId)continue;
      const x=r.splash?.find(y=>y.targetId===target.id),splash=x?.hit===true?hit(target.id,x.conditionMultiplier*.5):null,v=x?.hit===false?0:splash?.normal??null;
      add(c.cast,unit,n,impact,target.id,'splash',v===null?'splash-unconfirmed':x?.hit?'hit-estimate':'explicit-miss',v,i.includeOperands&&splash?historicalNativeOperand(splash):undefined);
     }
    }
    at+=every;
   }
  }
 }
 if(!hyp&&checks.size!==used.size)return null;
 rows.sort((a,b)=>a.time-b.time||a.cast-b.cast||a.unit-b.unit);
 const known=rows.reduce((n,r)=>n+(r.damage??0),0),unknown=rows.filter(r=>r.damage===null).length;
 const knownPrimary=rows.filter(r=>r.target===primary.id).reduce((n,r)=>n+(r.damage??0),0),primaryUnknown=rows.some(r=>r.damage===null&&(r.target===primary.id||r.target===null));
 return {source:OLD_SUMMON_SOURCE,scope:hyp?'hypothetical-static-always-in-range-hits-not-observed':'explicit-contact-receipts-historical-baseline',nominalCasts:nominal,ledger:rows,definition:{...d,life,every,cd,unitCount,shadowHits:shadow?shadowHits:null},shadowCritBuff:shadow?{chancePct:10,duration:8*(1+m.durationRatio),appliedAtRelease:true,includedInNormalMidpoint:false}:null,
 aggregate:{knownDamage:known,unknownEvents:unknown,allDamage:unknown?null:known,primaryDamage:primaryUnknown?null:knownPrimary,nominalAllDps:unknown?null:known/i.duration,nominalPrimaryDps:primaryUnknown?null:knownPrimary/i.duration,actualGameDps:null as null}};
}
