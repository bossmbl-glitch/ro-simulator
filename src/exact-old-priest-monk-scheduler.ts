import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import layers from './old-client-job-factors.json' with {type:'json'};
export const PRIEST_MONK_SOURCE={version:'0.28.31',soulSha:'111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c',mainSha:layers.sourceSHA,serverVerified:false};
type Definition={owner:string;base:number;cd:number;cast:number;threshold:number;delay:number;gap:number;slots:number;kind:'single'|'splash'|'area';side:number;undead:number;mark:number;power:'magic'|'melee';area:boolean;offset:number};
const definitions:Record<string,Definition>={
 holy_light:{owner:'acolyte',base:285,cd:6,cast:2,threshold:100,delay:.1,gap:0,slots:1,kind:'splash',side:.6,undead:2,mark:0,power:'magic',area:false,offset:3419716},
 holy_smite:{owner:'acolyte',base:340,cd:5,cast:0,threshold:100,delay:0,gap:0,slots:1,kind:'single',side:0,undead:1,mark:0,power:'melee',area:false,offset:3426921},
 benedictio:{owner:'priest',base:161,cd:8,cast:2,threshold:100,delay:0,gap:0,slots:1,kind:'area',side:1,undead:2,mark:5,power:'magic',area:true,offset:3879898},
 magnus_exorcismus:{owner:'priest',base:70,cd:16,cast:5,threshold:150,delay:0,gap:.42,slots:6,kind:'area',side:1,undead:2,mark:0,power:'magic',area:true,offset:3880364},
 chain_combo:{owner:'monk',base:33,cd:1.81,cast:0,threshold:100,delay:0,gap:.07,slots:4,kind:'single',side:0,undead:1,mark:0,power:'melee',area:false,offset:3890263},
 combo_finish:{owner:'monk',base:146,cd:9,cast:0,threshold:100,delay:0,gap:0,slots:1,kind:'splash',side:1,undead:1,mark:0,power:'melee',area:true,offset:3890619},
 highness_heal:{owner:'arch_bishop',base:30,cd:14,cast:0,threshold:100,delay:0,gap:0,slots:1,kind:'area',side:1,undead:2,mark:0,power:'magic',area:true,offset:3611104},
 oratio:{owner:'arch_bishop',base:10,cd:12,cast:0,threshold:100,delay:0,gap:0,slots:1,kind:'area',side:1,undead:2,mark:6,power:'magic',area:true,offset:3609966}
};
const ancestry:Record<string,string[]>={acolyte:['acolyte'],priest:['acolyte','priest'],arch_bishop:['acolyte','priest','arch_bishop'],monk:['acolyte','monk'],sura:['acolyte','monk','sura']};
type Target={id:string;category:'normal'|'elite'|'boss';undead:boolean;primary:boolean};
type Receipt={cast:number;slot:number;targetId:string;outcome:'hit'|'miss';conditionMultiplier:number;time?:number};
type Input={version:string;mainSha:string;soulSha:string;skill:string;job:string;level:1;mode:'raid'|'expedition';duration:number;timing:{hastePct:number;skillCooldownHastePct:number;buffHastePct:number;dex:number;castHasteRatio:number;skillCastHasteRatio:number;buffCastHasteRatio:number;endlessMultiplier:number;firstReadySeconds?:number};panel:Parameters<typeof estimateExactOldClientHit>[1];targets:readonly Target[];receipts:readonly Receipt[];casts:readonly {cast:number;released:true}[];contactMode:'explicit-receipts'|'hypothetical-single-static-dummy';scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;includeOperands?:boolean;weaponEligible?:boolean};
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const named=(x:unknown):x is string=>typeof x==='string'&&!!x.trim();
const eps=1e-7;
export function exactOldPriestMonkDefinition(skill:string){return Object.hasOwn(definitions,skill)?{...definitions[skill]}:null}
export function canSchedulePriestMonk(job:string,skill:string){const q=exactOldPriestMonkDefinition(skill);return !!q&&Object.hasOwn(ancestry,job)&&ancestry[job].includes(q.owner)}
export function scheduleExactOldPriestMonk(i:Input){
 if(!i||i.version!=='0.28.31'||i.soulSha!==PRIEST_MONK_SOURCE.soulSha||i.mainSha!==PRIEST_MONK_SOURCE.mainSha||i.level!==1||!canSchedulePriestMonk(i.job,i.skill)||!['raid','expedition'].includes(i.mode)||i.scenario!=='unmodified-direct-midpoint'||!['explicit-receipts','hypothetical-single-static-dummy'].includes(i.contactMode)||!finite(i.duration)||i.duration<=0||i.duration>120||!finite(i.cb)||i.cb<1||i.cb>2.5||typeof i.advanced!=='boolean')return null;
 const d=definitions[i.skill],path=ancestry[i.job],t=i.timing,hyp=i.contactMode==='hypothetical-single-static-dummy';
 if(i.skill==='holy_smite'&&i.weaponEligible!==true||!t||!i.panel||![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.dex,t.castHasteRatio,t.skillCastHasteRatio,t.buffCastHasteRatio,t.endlessMultiplier,t.firstReadySeconds??.4].every(finite)||t.endlessMultiplier<=0||!Array.isArray(i.targets)||i.targets.length<1||i.targets.length>100||!Array.isArray(i.casts)||!Array.isArray(i.receipts)||i.receipts.length>30000||hyp&&(i.targets.length!==1||i.receipts.length||i.casts.length))return null;
 const cast=d.cast*Math.max(0,1-t.dex/d.threshold)/(1+t.castHasteRatio+t.skillCastHasteRatio+t.buffCastHasteRatio);
 const cd=d.cd/(1+(t.hastePct+t.skillCooldownHastePct+t.buffHastePct)/100)*t.endlessMultiplier,cycle=cast+cd;
 if(!finite(cycle)||cycle<.05||hyp&&d.mark>cycle+1e-7)return null;
 const targets=new Map<string,Target>();
 for(const x of i.targets){if(!x||!named(x.id)||targets.has(x.id)||!['normal','elite','boss'].includes(x.category)||typeof x.undead!=='boolean'||typeof x.primary!=='boolean')return null;targets.set(x.id,x);}
 if([...targets.values()].filter(x=>x.primary).length!==1||d.kind==='single'&&targets.size!==1)return null;
 const releases:number[]=[];
 for(let time=(t.firstReadySeconds??.4)+cast;time<i.duration-eps;time+=cycle)releases.push(time);
 if(releases.length*d.slots*targets.size>30000)return null;
 const casts=new Set<number>();
 for(const x of i.casts){if(!x||!Number.isInteger(x.cast)||x.cast<1||x.cast>releases.length||casts.has(x.cast)||x.released!==true)return null;casts.add(x.cast);}
 const expected=new Map<string,{cast:number;slot:number;time:number;target:Target}>();
 for(let c=1;c<=releases.length;c++)for(let slot=1;slot<=d.slots;slot++){
  const time=releases[c-1]+d.delay+(slot-1)*d.gap;if(time>=i.duration-eps)continue;
  for(const target of targets.values())expected.set(JSON.stringify([c,slot,target.id]),{cast:c,slot,time,target});
 }
 const receipts=new Map<string,Receipt>();
 for(const x of i.receipts){const key=JSON.stringify([x?.cast,x?.slot,x?.targetId]),e=expected.get(key);
  if(!e||!casts.has(x.cast)||receipts.has(key)||!['hit','miss'].includes(x.outcome)||!finite(x.conditionMultiplier)||x.time!==undefined&&(!finite(x.time)||Math.abs(x.time-e.time)>eps))return null;receipts.set(key,x);}
 const ledger:{id:string;src:string;cast:number;slot:number;time:number;target:string;damage:number|null;status:string;operand?:ReturnType<typeof historicalNativeOperand>}[]=[];
 for(const [key,e] of expected){
  const receipt=hyp?{outcome:'hit',conditionMultiplier:1}:receipts.get(key),target=e.target, common={id:'priest:'+String(ledger.length+1),src:i.skill,cast:e.cast,slot:e.slot,time:e.time,target:target.id};
  if(!receipt){ledger.push({...common,damage:null,status:'unknown'});continue;}
  if(receipt.outcome==='miss'){ledger.push({...common,damage:0,status:'explicit-miss'});continue;}
  const side=!target.primary&&d.kind==='splash'?d.side:1;
  const hit=estimateExactOldClientHit({version:'0.28.31',soulSha:PRIEST_MONK_SOURCE.soulSha,skill:i.skill,owner:d.owner,prePowerComponent:d.base,powerSelection:d.power,area:d.area},i.panel,{version:'0.28.31',mainSha:PRIEST_MONK_SOURCE.mainSha,job:i.job,rank:path.length as 1|2|3,mode:i.mode,target:target.category,undead:target.undead,scenario:i.scenario,cb:i.cb,advanced:i.advanced,skillConditionMultiplier:receipt.conditionMultiplier*side*(target.undead?d.undead:1)},true);
  ledger.push({...common,damage:hit?.normal??null,status:hit?'hit-estimate':'unknown',...(i.includeOperands&&hit?{operand:historicalNativeOperand(hit)}:{})});
 }
 const complete=(hyp||casts.size===releases.length)&&ledger.every(x=>x.damage!==null);
 const knownDamage=ledger.reduce((n,x)=>n+(x.damage??0),0),primary=ledger.filter(e=>targets.get(e.target)?.primary),primaryUnknown=primary.some(x=>x.damage===null);
 return {source:PRIEST_MONK_SOURCE,definition:d,timing:{cast,cd,cycle},nominalCasts:releases.map((release,index)=>({cast:index+1,release})),ledger,aggregate:{knownDamage,unknownEvents:ledger.filter(x=>x.damage===null).length,allDamage:complete?knownDamage:null,primaryDamage:complete&&!primaryUnknown?primary.reduce((n,x)=>n+(x.damage??0),0):null,nominalAllDps:complete?knownDamage/i.duration:null,actualGameDps:null as null}};
}
