// Isolated preview derived from 0012ff0e34341e560e1e18b5536b858b1387c0d6.
// Ifrit refresh redistributes pending damage across six ticks. Game parity is unknown.
import {assertHurtBudget,captureDummyV2,captureDummyV2Run} from './dummy-v2-adapter.ts';
import {dummyV2Engine} from './dummy-v2-report.ts';
import {cardAbilities} from './card-combat-score.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import type {CardOption} from './card-loadout.ts';
import {cardAbilityLevel} from './raid-difficulties.ts';
import type {HistoricalConditionalOperandEvidence} from './historical-conditional-native-contacts.ts';
import type {HistoricalNativeBranchTrace} from './historical-native-critical-branch.ts';
import type {Frozen4985Binding} from './shared-current-card-source-binding.ts';
import {JERRY_REFERENCE_CHECKPOINT} from './jerry-reference-checkpoint.ts';
import {createDummyCardTriggers} from './dummy-v2-triggers.ts';

export const dummyCardIds = {
 ambush:4678,ifrit:4430,firework:4997,stomp:4462,volley:4675,
 scythe:4147,pharaoh:4148,thunder:4238,earthquake:4352,colossus:4679,burrow:4121,
 areaBurn:4330,pillar:4487,phantom:4359,energyLink:4374,
 meteor:4168,bomb:4243,sun:4236,servant:4488,overload:4365,
 burningKnight:4276,samurai:4263,highHp:4456,lowHp:4441,demonBlood:4989,execute:4985,
 curse:4601,frostBite:4992,solstice:4993,nightmare:4485,
 retribution:4386,reflect:4128,guardReflect:4673,tentacle:4534,avatar:4990,
 sandWolves:4677,beastPack:4689,hatch:4682,frozenDebt:4691,
} as const;
export type DummyEffect = keyof typeof dummyCardIds;
export type DummyBurnSource = 'ifrit'|'areaBurn'|'pillarBurn';
export type DummySource = DummyEffect|'direct'|'pillarBurn';
export type DummyAbility = {effect:DummyEffect;params:Record<string,number>;level:number;hero?:boolean};
export const dummySources:readonly DummySource[] = ['direct',...Object.keys(dummyCardIds) as DummyEffect[],'pillarBurn'];

const effectById = new Map<number,DummyEffect>(Object.entries(dummyCardIds).map(([effect,id])=>[id,effect as DummyEffect]));
export function dummyCardAbility(option:CardOption,cardStep:number):DummyAbility|undefined {
 const id=option.card.id%cardStep;
 const base=HERO_BASE_CARD[id]??id;
 const effect=effectById.get(base);
 const level=cardAbilityLevel(option.card.raidVariant?7:option.lap??6,option.card.raidDifficulty,option.plus,!!option.card.raidVariant);
 const params=cardAbilities[id]?.levels[level-1];
 return effect&&params?{effect,params,level,hero:id!==base}:undefined;
}

export type DummyScenario = {
 duration:number; gap:number; targetCount:number; targetsHit:number; radius:number;
 hurtGap:number; crit:number; critMultiplier:number; dotBonus:number; hpBonus:number; burnMultiplier:number;
 incomingDamage:number; playerHp:number; primaryHp:number; primaryBoss:boolean; rawGearCardFlee:number; playerMaxHp:number;
 catalogIds:readonly number[];
 direct:(target:number,critical:boolean)=>number; abilities:readonly DummyAbility[]; newer:boolean;
};

const EPSILON=1e-8;
type ReportLine = {damage:number;primary:number;activations:number;hits:number};

// Accounting metadata is captured at the producing event, never inferred from timing.
export type DamageCalculation={kind:'direct';critical:boolean}|
 {kind:'hit-multiplier'|'conditional-increment'|'ambush-splash';hit:number;multiplier:number}|
 {kind:'ambush-increment';before:number;multiplier:number}|
 {kind:'timed-average-multiplier';averageHit:number;multiplier:number}|
 {kind:'sand-wolves-recent-dps';recentDps:number;bite:number;dK:number;rawCrit:number;xK:number}|
 {kind:'frozen-current-4985-increment';hit:number;multiplier:number;op:Current4985NativeHit};
export type DamageObservation={ordinal:number;parentOrdinal?:number;calculation?:DamageCalculation};
export type DamageObserver=(source:DummySource,target:number,amount:number,time:number,observation:DamageObservation)=>void;
export type NativePreCardOperand=Readonly<{sourceVersion:string;sourceSha:string;baseComponent:number;factors:Readonly<Record<string,number>>;unrounded:number;rounding:'nearest-min-one';branch?:HistoricalNativeBranchTrace;component?:HistoricalConditionalOperandEvidence}>;
export type SharedNativeV2Event=
 | Readonly<{kind:'cast';id:string;skillId:string;time:number}>
 | Readonly<{kind:'contact';id:string;castId:string;skillId:string;time:number;target:number;preCardDamage:number;critical:boolean;operand?:NativePreCardOperand;cardHitHookEligibility?:'native-contact'|'unknown'}>;
/** Internal source-bound conditional context. No HP progression is inferred;
 * source-validated wrapper supplies only confirmed individual contacts. */
export type Current4985NativeHit=Readonly<{
 nativeEventId:string;receiptId:string;reference:string;binding:Frozen4985Binding;
 hpAtCheck:number;maxTargetHp:number;targetKind:'normal'|'elite'|'boss';
}>;
/** Explicit pre-card-model native events only: no inferred casts/contacts and
 * never feed an already-settled game combat report into V2 damage modifiers. */
export type SharedNativeV2Scene=Omit<DummyScenario,'gap'|'targetsHit'|'direct'|'newer'> & {
 basis:'pre-card-model';modelVersion:string;events:readonly SharedNativeV2Event[];
};
type BurnContributor={skillId:string;nativeEventId?:string;parentOrdinal?:number;activationId?:string;amount:number};
export type SharedDamageObservation=DamageObservation & {
 skillId:string;nativeEventId?:string;activationId?:string;contributors?:readonly BurnContributor[];burnFormula?:Readonly<{pending:number;ticks:number;burnMultiplier:number}>;
};
export type SharedNativeV2DamageEvent=Readonly<{source:DummySource;target:number;amount:number;time:number;observation:SharedDamageObservation}>;
function validateSharedNativeEvents(s:SharedNativeV2Scene){
 if(s.basis!=='pre-card-model'||typeof s.modelVersion!=='string'||!s.modelVersion.trim()||!Array.isArray(s.events)||s.events.length>20000)throw Error('Invalid shared native timeline');
 const ids=new Set<string>(),casts=new Map<string,Extract<SharedNativeV2Event,{kind:'cast'}>>();
 let last=-1;
 for(const event of s.events){
  if(!event||!['cast','contact'].includes(event.kind)||typeof event.id!=='string'||!event.id.trim()||ids.has(event.id)||typeof event.skillId!=='string'||!event.skillId.trim()||!Number.isFinite(event.time)||event.time<0||event.time>=s.duration||event.time<last)throw Error('Invalid native event order or identity');
  last=event.time;ids.add(event.id);
  if(event.kind==='cast'){casts.set(event.id,event);continue;}
  const parent=casts.get(event.castId);
  if(!parent||parent.skillId!==event.skillId||parent.time>event.time||!Number.isInteger(event.target)||event.target<0||event.target>=s.targetCount||!Number.isFinite(event.preCardDamage)||event.preCardDamage<=0||typeof event.critical!=='boolean'||event.cardHitHookEligibility!==undefined&&!['native-contact','unknown'].includes(event.cardHitHookEligibility))throw Error('Invalid native contact or cast parent');
 }
}
export function simulateSharedV2NativeTimeline(input:SharedNativeV2Scene,current4985Hits:readonly Current4985NativeHit[]=[]){
 validateSharedNativeEvents(input);
 const explicit4985=new Map<string,Current4985NativeHit>(),nativeById=new Map(input.events.map(e=>[e.id,e]));
 for(const op of current4985Hits){
  const n=nativeById.get(op.nativeEventId),b=op.binding,p=b.params,checkpoint=JERRY_REFERENCE_CHECKPOINT;
  if(!n||n.kind!=='contact'||n.cardHitHookEligibility==='unknown'||explicit4985.has(n.id)||!op.reference?.trim()||!op.receiptId?.trim()||
   input.catalogIds.filter(id=>id===4985).length!==1||input.abilities.some(a=>a.effect==='execute')||![15,16,17].includes(b.rank)||
   b.source.version!==checkpoint.version||b.source.mechanicsSha!==checkpoint.mechanicsSha||b.source.terminologyCommit!==checkpoint.terminologyCommit||
   !Number.isFinite(op.hpAtCheck)||!Number.isFinite(op.maxTargetHp)||op.hpAtCheck<0||op.maxTargetHp<=0||op.hpAtCheck>op.maxTargetHp||
   !['normal','elite','boss'].includes(op.targetKind)||n.target===0&&(op.targetKind==='boss')!==input.primaryBoss||
   ![p.boss,p.mult,p.hp].every(Number.isFinite)||p.boss<1||p.mult<1||p.hp<0||p.hp>1)throw Error('Invalid explicit current 4985 native contact');
  explicit4985.set(n.id,op);
 }
 const events:SharedNativeV2DamageEvent[]=[];
 const {events:nativeEvents,basis,modelVersion,...s}=input;
 const report=simulateV2Runtime({...s,gap:1,targetsHit:1,direct:()=>0,newer:false},(source,target,amount,time,observation)=>{
  if(events.length>=200000)throw Error('Shared damage event limit exceeded');
  const o=observation as SharedDamageObservation;
  const plain=Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined)) as SharedDamageObservation;
  if(plain.contributors)plain.contributors=plain.contributors.map(c=>Object.fromEntries(Object.entries(c).filter(([,v])=>v!==undefined)) as BurnContributor);
  events.push({source,target,amount,time,observation:plain});
 },nativeEvents,explicit4985);
 return {basis,modelVersion,runtime:'legacy-v2-shared-native-model' as const,serverVerified:false as const,report,events,unresolvedCardHookEventIds:nativeEvents.filter(e=>e.kind==='contact'&&e.cardHitHookEligibility==='unknown').map(e=>e.id)};
}
export function simulateTrainingDummy(s:DummyScenario,observe?:DamageObserver) {
 return simulateV2Runtime(s,observe);
}
function simulateV2Runtime(s:DummyScenario,observe?:DamageObserver,nativeEvents?:readonly SharedNativeV2Event[],explicit4985?:ReadonlyMap<string,Current4985NativeHit>) {
 if(!(s.duration>=1&&s.duration<=120&&s.gap>=.1&&s.gap<=120&&Number.isInteger(s.targetCount)&&s.targetCount>=1&&s.targetCount<=12&&
  s.hurtGap>=0&&s.hurtGap<=120&&s.incomingDamage>=0&&s.incomingDamage<=1e30&&s.playerHp>=0&&s.playerHp<=100&&s.primaryHp>=0&&s.primaryHp<=100&&
  typeof s.primaryBoss==='boolean'&&Number.isFinite(s.rawGearCardFlee)&&Number.isFinite(s.playerMaxHp)&&Array.isArray(s.catalogIds)))
  throw Error('Incomplete v2 scenario');
 assertHurtBudget(s);
 const report=Object.fromEntries(dummySources.map(key=>[key,{damage:0,primary:0,activations:0,hits:0}])) as Record<DummySource,ReportLine>;
 const strongest=new Map<DummyEffect,DummyAbility>();
 for(const ability of s.abilities) {
  const previous=strongest.get(ability.effect);
  if(!previous||Number(!!ability.hero)>Number(!!previous.hero)||!!ability.hero===!!previous.hero&&ability.level>previous.level)strongest.set(ability.effect,ability);
 }
 const ambush=strongest.get('ambush')?.params, ifrit=strongest.get('ifrit')?.params;
 const firework=strongest.get('firework')?.params, stomp=strongest.get('stomp')?.params, volley=strongest.get('volley')?.params;
 const points=Array.from({length:s.targetCount},(_,index)=>{
  if(index===0)return [0,0];
  const angle=2*Math.PI*(index-1)/(s.targetCount-1);
  return [s.radius*Math.cos(angle),s.radius*Math.sin(angle)];
 });
 const distance=points.map(a=>points.map(b=>Math.hypot(a[0]-b[0],a[1]-b[1])));
 const nearby=(start:number,radius:number)=>points.map((_,index)=>index).filter(index=>distance[start][index]<=radius+EPSILON);
 function chain(start:number,range:number,count:number) {
  const result:number[]=[];
  const used=new Set([start]);
  let current=start;
  for(let step=0;step<count;step++) {
   const next=nearby(current,range).filter(index=>!used.has(index)).sort((a,b)=>distance[current][a]-distance[current][b]||a-b)[0];
   if(next===undefined)break;
   used.add(next);
   result.push(next);
   current=next;
  }
  return result;
 }
 // Timers may drain between waves. Burns have their own per-target scheduled time.
 let eventTime=0,eventOrdinal=0;
 let sharedContext:{skillId:string;nativeEventId?:string;parentOrdinal?:number;activationId?:string}={skillId:'role:timed-card'};
 const shared=!!nativeEvents;
 let activationOrdinal=0;
 const activeActivation=new Map<DummySource,string>();
 function activate(source:DummySource){
  report[source].activations++;
  if(shared)activeActivation.set(source,'card-activation:'+source+':'+activationOrdinal++);
  return activeActivation.get(source);
 }
 function deal(source:DummySource,target:number,damage:number,time=eventTime,metadata?:Omit<DamageObservation,'ordinal'>,burnContributors?:readonly BurnContributor[],burnFormula?:SharedDamageObservation['burnFormula']):number|undefined {
  if(!Number.isFinite(damage))throw new Error(`Invalid damage: ${source}`);
  if(damage<=0)return;
  const line=report[source];
  line.damage+=damage;
  if(target===0)line.primary+=damage;
  line.hits++;
  if(observe){
   const ordinal=eventOrdinal++;
   const context=shared?burnContributors?.length?{
    skillId:burnContributors.every(c=>c.skillId===burnContributors[0].skillId)?burnContributors[0].skillId:'role:shared-burn',
    ...(burnContributors.length===1?{nativeEventId:burnContributors[0].nativeEventId,parentOrdinal:burnContributors[0].parentOrdinal,activationId:burnContributors[0].activationId}:{}),
    contributors:burnContributors,...(burnFormula?{burnFormula}:{}),
   }:source==='direct'?sharedContext:{...sharedContext,activationId:activeActivation.get(source)}:{};
   observe(source,target,damage,time,{ordinal,...context,...metadata});
   return ordinal;
  }
 }
 const burns=points.map(()=>({damage:new Map<DummyBurnSource,number>(),contributors:new Map<DummyBurnSource,Map<string,BurnContributor>>(),ticks:0,next:Infinity}));
 const burnMultiplier=strongest.has('burningKnight')?Math.max(s.burnMultiplier,1+Math.min(1,Math.max(0,s.crit/100))*(s.critMultiplier-1)):s.burnMultiplier;
 function tickBurns(time:number) {
  burns.forEach((burn,target)=>{
   while(burn.ticks>0&&burn.next<=time+EPSILON) {
    for(const [source,pending] of burn.damage) {
     const amount=pending/burn.ticks;
     const contributions=shared?burn.contributors.get(source):undefined;
     const breakdown=contributions?[...contributions.values()].map(c=>({...c,amount:c.amount/burn.ticks*burnMultiplier})):undefined;
     if(contributions)for(const c of contributions.values())c.amount-=c.amount/burn.ticks;
     deal(source,target,amount*burnMultiplier,burn.next,undefined,breakdown,shared?{pending,ticks:burn.ticks,burnMultiplier}:undefined);
     burn.damage.set(source,pending-amount);
    }
    burn.ticks--;
    burn.next+=.5;
   }
   if(!burn.ticks){burn.damage.clear();burn.contributors.clear();burn.next=Infinity;}
  });
 }
 function ignite(source:DummyBurnSource,target:number,time:number,base:number) {
  const burn=burns[target];
  if(!burn.ticks)burn.next=time+.5;
  const addition=base*(1+s.dotBonus/100);
  burn.damage.set(source,(burn.damage.get(source)??0)+addition);
  if(shared){
   const contributions=burn.contributors.get(source)??new Map<string,BurnContributor>();
   const activationId=activate(source),origin={...sharedContext,activationId};
   const k=JSON.stringify(origin),current=contributions.get(k);
   if(current)current.amount+=addition;else contributions.set(k,{...origin,amount:addition});
   burn.contributors.set(source,contributions);
  }
  burn.ticks=6;
  if(!shared)activate(source);
 }
 const splashQueue={ready:0,since:-Infinity,value:0}, soloQueue={ready:0,since:-Infinity,value:0};
 function reserve(queue:typeof splashQueue,time:number,hit:number) {
  if(!queue.value||time-queue.since>2) {
   queue.since=time;
   queue.value=0;
  }
  queue.value+=hit;
 }
 function fireBoost(queue:typeof splashQueue,time:number,hit:number,factor:number) {
  const carry=time-queue.since<=2?queue.value:0;
  return (hit+Math.min(1,firework?.ov??0)*carry)*factor;
 }
 const actualCrit=Math.min(1,Math.max(0,s.crit/100)), rawCrit=Math.min(20,Math.max(0,s.crit/100));
 const critCarry=points.map((_,target)=>target/s.targetCount);
 let hits=0,average=0,previousAmbush=-Infinity;
 const extras=createDummyCardTriggers(s,strongest,{
  points,nearby,chain,deal:(source,target,amount,metadata)=>deal(source,target,amount,eventTime,metadata),ignite,rawCrit,average:()=>average,
  onTimer:observe?time=>{eventTime=time;if(shared)sharedContext={skillId:'role:timed-card'};}:undefined,
  activate:source=>{activate(source);},
  burning:(target)=>burns[target].ticks>0,
 });
 function contact(target:number,time:number,critical:boolean,ordinary:number,lastHurt:number,current4985?:Current4985NativeHit) {
   let hit=ordinary;
   hits++;
   report.direct.activations++;
   const triggerOrdinal=deal('direct',target,ordinary,eventTime,{calculation:{kind:'direct',critical}});
   if(shared)sharedContext={...sharedContext,parentOrdinal:triggerOrdinal};
   hit=extras.modify(target,time,hit,triggerOrdinal,current4985);
   if(ambush&&time-Math.max(previousAmbush,lastHurt)>=ambush.still-EPSILON) {
    previousAmbush=time;
    const before=hit;
    hit*=ambush.mult;
    activate('ambush');
    deal('ambush',target,hit-before,eventTime,{parentOrdinal:triggerOrdinal,calculation:{kind:'ambush-increment',before,multiplier:ambush.mult}});
    for(const other of nearby(target,ambush.r))if(other!==target)
     deal('ambush',other,hit*ambush.splash,eventTime,{parentOrdinal:triggerOrdinal,calculation:{kind:'ambush-splash',hit,multiplier:ambush.splash}});
   }
   average=hits===1?hit:average*.97+hit*.03;
   extras.hit(target,time,hit,hits,triggerOrdinal);
   if(stomp&&hits%stomp.n===0) {
    activate('stomp');
    for(const other of nearby(target,stomp.r))deal('stomp',other,average*stomp.mult*(1+s.hpBonus/100*stomp.hpMul));
   }
   if(volley&&hits%volley.n===0) {
    activate('volley');
    const factor=s.newer?Math.max(1+rawCrit*(volley.xK??0),1+actualCrit*(s.critMultiplier-1)):1+actualCrit*(s.critMultiplier-1);
    for(const other of [target,...chain(target,volley.range,volley.bounce-1)])deal('volley',other,average*volley.mult*factor);
   }
   if(!critical)return;
   if(ifrit) {
    const boost=s.newer?1+rawCrit*ifrit.xK:1;
    const base=strongest.get('pillar')?.params.setSoul??ifrit.pct;
    ignite('ifrit',target,time,hit*base*boost);
   }
   extras.critical(target,time,hit);
   if(!firework)return;
   const neighbors=chain(target,firework.range,firework.bounce);
   const boost=s.newer?1+rawCrit*firework.xK:1;
   if(neighbors.length) {
    // Catalog specifies separate bounce and solo cooldowns. Retain the two
    // existing queue types in v2; concurrent accumulation semantics remain unverified.
    if(time<splashQueue.ready-EPSILON) {
     if(s.newer)reserve(splashQueue,time,hit);
     return;
    }
    const damage=fireBoost(splashQueue,time,hit,boost)*firework.mult;
    splashQueue.ready=time+firework.cd;
    splashQueue.value=0;
    activate('firework');
    for(const other of neighbors)deal('firework',other,damage);
    const maxNeighbors=Math.min(firework.soloN,firework.bounce);
    if(s.newer&&neighbors.length<maxNeighbors)deal('firework',target,damage*firework.solo*(maxNeighbors-neighbors.length)/maxNeighbors);
   } else if(s.newer) {
    if(time<soloQueue.ready-EPSILON)reserve(soloQueue,time,hit);
    else {
     activate('firework');
     deal('firework',target,fireBoost(soloQueue,time,hit,boost)*firework.mult*firework.solo);
     soloQueue.ready=time+firework.cd;
     soloQueue.value=0;
    }
   }
 }
 if(!nativeEvents){
  // Preserve the old wave scheduler, output order and numerical results.
  for(let wave=0;wave*s.gap<s.duration-EPSILON;wave++) {
   const time=wave*s.gap;
   tickBurns(time);
   const lastHurt=extras.advance(time);
   eventTime=time;
   extras.cast(time);
   for(let target=0;target<Math.min(s.targetsHit,s.targetCount);target++) {
    critCarry[target]+=actualCrit;
    const critical=critCarry[target]>=1-EPSILON;
    if(critical)critCarry[target]-=1;
    contact(target,time,critical,s.direct(target,critical),lastHurt);
   }
  }
  extras.advance(s.duration-2*EPSILON);
  tickBurns(s.duration);
 }else{
  // New explicit timeline: drain the earliest timer/burn globally so a timer
  // never observes future native contacts. At equal time, V2 tick/timer precede
  // the explicitly ordered native events. No live server-order claim.
  let lastHurt=-Infinity;
  function drain(until:number,includeEndTimer=true){
   let iterations=0;
   for(;;){
    const nextBurn=Math.min(...burns.map(b=>b.next)),nextTimer=extras.nextTimerTime();
    const due=Math.min(nextBurn,nextTimer);
    if(!Number.isFinite(due)||due>until+EPSILON||(!includeEndTimer&&due>=until-EPSILON&&nextTimer<nextBurn-EPSILON))break;
    if(++iterations>200000)throw Error('Shared timer iteration budget exceeded');
    sharedContext={skillId:'role:timed-card'};
    if(nextBurn<=due+EPSILON)tickBurns(Math.min(until,due));
    if(nextTimer<=due+EPSILON&&(includeEndTimer||due<until-EPSILON))lastHurt=extras.advance(due);
    if(!includeEndTimer&&due>=until-EPSILON)break;
   }
  }
  for(const event of nativeEvents){
   drain(event.time);
   eventTime=event.time;
   sharedContext={skillId:event.skillId,nativeEventId:event.id,activationId:'cast:'+(event.kind==='cast'?event.id:event.castId)};
   if(event.kind==='cast')extras.cast(event.time);
   else if(event.cardHitHookEligibility==='unknown'){
    // Direct amount is a native model reference, but not a verified card
    // trigger input. Do not advance hit counters, average, ICD or crit hooks.
    report.direct.activations++;
    deal('direct',event.target,event.preCardDamage,event.time,{calculation:{kind:'direct',critical:event.critical}});
   }else contact(event.target,event.time,event.critical,event.preCardDamage,lastHurt,explicit4985?.get(event.id));
  }
  drain(s.duration,false);
 }
 return report;
}

export const previewEngine=Object.freeze({engine:dummyV2Engine,dummySources:Object.freeze(dummySources),simulateTrainingDummy});
export function previewDummyV2(scene:Parameters<typeof captureDummyV2>[1],controls:Parameters<typeof captureDummyV2>[2]){
 return captureDummyV2(previewEngine,scene,controls);
}
export function previewDummyV2Run(scene:Parameters<typeof captureDummyV2Run>[1],controls:Parameters<typeof captureDummyV2Run>[2],model:Parameters<typeof captureDummyV2Run>[3]){
 return captureDummyV2Run(previewEngine,scene,controls,model);
}
