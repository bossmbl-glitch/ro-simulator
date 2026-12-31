/** Owner-private historical HANS 0.28.31 native direct-only schedule. */
import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
const mainSha='67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b',soulSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const OLD_MELEE_SOURCE={version:'0.28.31',mainSha,soulSha,serverVerified:false,offsets:{power:3228033,cooldown:3232822,registry:3396822,melee:3242181,locked:3250029,pulse:3255288}};
type Definition={owner:string;base:number;cd:number;slots:number;gap:number;delay:number;area:boolean;contact:'single'|'area'|'anchored'|'blades';splash?:number;offset:number};
// Active registration normalizes constructor damage and replaces cooldown with registry baseline.
// First-rank rows below include the exact registry scale; Ce higher-rank rows have equal CD and scale 1.
const d:Record<string,Definition>={
 bash:{owner:'swordsman',base:300,cd:5,slots:1,gap:0,delay:0,area:false,contact:'single',offset:3398145},
 magnum:{owner:'swordsman',base:36.4*1.5,cd:10,slots:1,gap:0,delay:0,area:true,contact:'area',offset:3400499},
 sword_dance:{owner:'swordsman',base:14*Math.sqrt(3)*Math.sqrt(13/9),cd:13,slots:3,gap:.22,delay:0,area:true,contact:'area',offset:3400950},
 pierce:{owner:'knight',base:68,cd:4.5,slots:3,gap:.09,delay:0,area:false,contact:'single',offset:3538000},
 fan_of_knives:{owner:'thief',base:32*Math.sqrt(9/5),cd:9,slots:2,gap:.3,delay:0,area:true,contact:'area',offset:3435844},
 sonic_blow:{owner:'assassin',base:37,cd:7,slots:8,gap:.045,delay:0,area:false,contact:'single',offset:3896327},
 grimtooth:{owner:'assassin',base:80,cd:2.41,slots:1,gap:0,delay:0,area:true,contact:'area',offset:3896735},
 cross_ripper_slasher:{owner:'guillotine_cross',base:71,cd:7,slots:4,gap:0,delay:.18,area:true,contact:'blades',splash:.6,offset:3637648},
 cross_impact:{owner:'guillotine_cross',base:54,cd:9,slots:7,gap:.06,delay:0,area:false,contact:'single',offset:3638571},
 hundred_spear:{owner:'rune_knight',base:76,cd:7,slots:5,gap:.08,delay:0,area:false,contact:'anchored',splash:.5,offset:3748617},
 chain_combo:{owner:'monk',base:33,cd:1.81,slots:4,gap:.07,delay:0,area:false,contact:'single',offset:3887528}
};
const chains:Record<string,readonly string[]>={swordsman:['swordsman'],knight:['swordsman','knight'],crusader:['swordsman','crusader'],rune_knight:['swordsman','knight','rune_knight'],royal_guard:['swordsman','crusader','royal_guard'],thief:['thief'],assassin:['thief','assassin'],rogue:['thief','rogue'],guillotine_cross:['thief','assassin','guillotine_cross'],shadow_chaser:['thief','rogue','shadow_chaser'],monk:['acolyte','monk'],sura:['acolyte','monk','sura']};
type Target={id:string;category:'normal'|'elite'|'boss';undead:boolean;primary:boolean};
type Cast={cast:number;released:true;anchorId?:string;bladeAnchors?:readonly string[];rollingStacks?:number};
type Receipt={cast:number;slot:number;targetId:string;outcome:'hit'|'miss';conditionMultiplier:number;time?:number};
type Input={version:string;mainSha:string;soulSha:string;job:string;skill:string;level:1;mode:'expedition'|'raid';duration:number;timing:{hastePct:number;skillCooldownHastePct:number;buffHastePct:number;endlessMultiplier:number;firstReadySeconds:number};panel:Parameters<typeof estimateExactOldClientHit>[1];targets:readonly Target[];receipts:readonly Receipt[];casts:readonly Cast[];scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;includeOperands?:boolean};
const fin=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function exactOldMeleeDefinition(skill:string){return Object.hasOwn(d,skill)?{...d[skill]}:null;}
export function nominalOldMeleeReleaseTimes(skill:string,t:Input['timing'],duration:number){
 const q=exactOldMeleeDefinition(skill);
 if(!q||!t||!fin(duration)||duration<=0||duration>600||![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.endlessMultiplier,t.firstReadySeconds].every(fin)||t.endlessMultiplier<=0)return null;
 const cd=q.cd/(1+(t.hastePct+t.skillCooldownHastePct+t.buffHastePct)/100)*t.endlessMultiplier;
 if(!Number.isFinite(cd)||cd<=0)return null;
 const nominal:{cast:number;release:number}[]=[];
 for(let n=1,time=t.firstReadySeconds;time<=duration+1e-9;n++,time=t.firstReadySeconds+(n-1)*cd){if(n>2000)return null;nominal.push({cast:n,release:time});}
 return {cd,nominal};
}
export function scheduleExactOldMelee(i:Input){
 const q=exactOldMeleeDefinition(i.skill),chain=Object.hasOwn(chains,i.job)?chains[i.job]:null,t=i.timing;
 if(!q||!chain||!chain.includes(q.owner)||i.version!=='0.28.31'||i.mainSha!==mainSha||i.soulSha!==soulSha||i.level!==1||!['expedition','raid'].includes(i.mode)||i.scenario!=='unmodified-direct-midpoint'||!fin(i.duration)||i.duration<=0||i.duration>600||!fin(i.cb)||i.cb<1||i.cb>2.5||typeof i.advanced!=='boolean'||!t||![t.hastePct,t.skillCooldownHastePct,t.buffHastePct,t.endlessMultiplier,t.firstReadySeconds].every(fin)||t.endlessMultiplier<=0||!Array.isArray(i.targets)||!i.targets.length||i.targets.length>100||!Array.isArray(i.casts)||!Array.isArray(i.receipts)||i.receipts.length>20000)return null;
 const releaseTimes=nominalOldMeleeReleaseTimes(i.skill,t,i.duration);if(!releaseTimes)return null;const {cd,nominal}=releaseTimes;
 const targets=new Map<string,Target>();for(const x of i.targets){if(!x||typeof x.id!=='string'||!x.id.trim()||targets.has(x.id)||!['normal','elite','boss'].includes(x.category)||typeof x.undead!=='boolean'||typeof x.primary!=='boolean')return null;targets.set(x.id,x);}
 if(i.targets.filter(x=>x.primary).length!==1||cd<=0||!Number.isFinite(cd))return null;
 const casts=new Map<number,Cast>();
 for(const c of i.casts){if(!c||!Number.isSafeInteger(c.cast)||!nominal[c.cast-1]||c.released!==true||casts.has(c.cast))return null;
 if(q.contact==='blades'){if(!Array.isArray(c.bladeAnchors)||!c.bladeAnchors.length||c.bladeAnchors.length>4||new Set(c.bladeAnchors).size!==c.bladeAnchors.length||c.bladeAnchors.some((a:string)=>!targets.has(a))||!Number.isInteger(c.rollingStacks)||!fin(c.rollingStacks)||c.rollingStacks>5||c.anchorId!==undefined)return null;}
 else if(c.bladeAnchors!==undefined||c.rollingStacks!==undefined||((q.contact==='single'||q.contact==='anchored')&&(!c.anchorId||!targets.has(c.anchorId)))||q.contact==='area'&&c.anchorId!==undefined)return null;
 casts.set(c.cast,c);}
 const slotTime=(release:number,slot:number)=>release+q.delay+(slot-1)*q.gap;
 const receiptMap=new Map<string,Receipt>();
 for(const r of i.receipts){const c=r&&casts.get(r.cast),n=r&&nominal[r.cast-1];if(!r||!c||!n||!Number.isInteger(r.slot)||r.slot<1||r.slot>(q.contact==='blades'?c.bladeAnchors!.length:q.slots)||!targets.has(r.targetId)||!['hit','miss'].includes(r.outcome)||!fin(r.conditionMultiplier)||q.contact==='single'&&r.targetId!==c.anchorId)return null;
 const time=slotTime(n.release,r.slot),key=JSON.stringify([r.cast,r.slot,r.targetId]);if(time>i.duration+1e-7||r.time!==undefined&&(!fin(r.time)||Math.abs(r.time-time)>1e-7)||receiptMap.has(key))return null;receiptMap.set(key,r);}
 const ledger:{id:string;src:string;part:'direct'|'native-splash';cast:number;slot:number|null;time:number;target:string|null;damage:number|null;status:string;nativeMultiplier:number|null;operand?:ReturnType<typeof historicalNativeOperand>}[]=[];
 for(const n of nominal){const c=casts.get(n.cast);
 if(!c){ledger.push({id:'melee:'+String(ledger.length+1),src:i.skill,part:'direct',cast:n.cast,slot:null,time:n.release,target:null,damage:null,status:'unconfirmed-cast',nativeMultiplier:null});continue;}
 const slots=q.contact==='blades'?c.bladeAnchors!.length:q.slots;
 for(let slot=1;slot<=slots;slot++){const time=slotTime(n.release,slot);if(time>i.duration+1e-7)continue;
 const anchor=q.contact==='blades'?c.bladeAnchors![slot-1]:c.anchorId;
 for(const id of q.contact==='single'?[anchor!]:targets.keys()){
 const r=receiptMap.get(JSON.stringify([n.cast,slot,id])),target=targets.get(id)!,splash=q.splash!==undefined&&id!==anchor;
 const native=(splash?q.splash!:1)*(q.contact==='blades'?1+.12*c.rollingStacks!:1);
 let damage:number|null=null,status='unknown',operand:ReturnType<typeof historicalNativeOperand>|undefined;
 if(r?.outcome==='miss'){damage=0;status='explicit-miss';}
 else if(r){const hit=estimateExactOldClientHit({version:'0.28.31',soulSha,skill:i.skill,owner:q.owner,prePowerComponent:q.base,powerSelection:'melee',area:q.area},i.panel,{version:'0.28.31',mainSha,job:i.job,rank:chain.length as 1|2|3,mode:i.mode,target:target.category,undead:target.undead,scenario:i.scenario,cb:i.cb,advanced:i.advanced,skillConditionMultiplier:native*r.conditionMultiplier},true);
 if(hit){damage=hit.normal;status='hit-estimate';if(i.includeOperands)operand=historicalNativeOperand(hit);}}
 ledger.push({id:'melee:'+String(ledger.length+1),src:i.skill,part:splash?'native-splash':'direct',cast:n.cast,slot,time,target:id,damage,status,nativeMultiplier:native,...(operand?{operand}:{})});}}}
 ledger.sort((a,b)=>a.time-b.time||a.cast-b.cast);
 const knownDamage=ledger.reduce((sum,e)=>sum+(e.damage??0),0),unknownEvents=ledger.filter(e=>e.damage===null).length;
 const primary=ledger.filter(e=>e.target===null||targets.get(e.target)?.primary),primaryKnown=primary.reduce((sum,e)=>sum+(e.damage??0),0),primaryUnknown=primary.some(e=>e.damage===null);
 return {source:OLD_MELEE_SOURCE,definition:q,timing:{initial:t.firstReadySeconds,cd,cycle:cd},nominalCasts:nominal,ledger,stackTransitions:q.contact==='blades'?[...casts.values()].map(c=>({cast:c.cast,stacksBefore:c.rollingStacks,consumed:c.rollingStacks,stacksAfter:0})):[],aggregate:{knownDamage,unknownEvents,allDamage:unknownEvents?null:knownDamage,primaryDamage:primaryUnknown?null:primaryKnown,nominalAllDps:unknownEvents?null:knownDamage/i.duration,nominalPrimaryDps:primaryUnknown?null:primaryKnown/i.duration,actualGameDps:null as null}};
}
