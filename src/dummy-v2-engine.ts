// Isolated preview derived from 0012ff0e34341e560e1e18b5536b858b1387c0d6.
// Ifrit refresh redistributes pending damage across six ticks. Game parity is unknown.
import {assertHurtBudget,captureDummyV2,captureDummyV2Run} from './dummy-v2-adapter.ts';
import {dummyV2Engine} from './dummy-v2-report.ts';
import {cardAbilities} from './card-combat-score.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import type {CardOption} from './card-loadout.ts';
import {cardAbilityLevel} from './raid-difficulties.ts';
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
 {kind:'ambush-increment';before:number;multiplier:number};
export type DamageObservation={ordinal:number;parentOrdinal?:number;calculation?:DamageCalculation};
export type DamageObserver=(source:DummySource,target:number,amount:number,time:number,observation:DamageObservation)=>void;
export function simulateTrainingDummy(s:DummyScenario,observe?:DamageObserver) {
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
 function deal(source:DummySource,target:number,damage:number,time=eventTime,metadata?:Omit<DamageObservation,'ordinal'>):number|undefined {
  if(!Number.isFinite(damage))throw new Error(`Invalid damage: ${source}`);
  if(damage<=0)return;
  const line=report[source];
  line.damage+=damage;
  if(target===0)line.primary+=damage;
  line.hits++;
  if(observe){
   const ordinal=eventOrdinal++;
   observe(source,target,damage,time,{ordinal,...metadata});
   return ordinal;
  }
 }
 const burns=points.map(()=>({damage:new Map<DummyBurnSource,number>(),ticks:0,next:Infinity}));
 const burnMultiplier=strongest.has('burningKnight')?Math.max(s.burnMultiplier,1+Math.min(1,Math.max(0,s.crit/100))*(s.critMultiplier-1)):s.burnMultiplier;
 function tickBurns(time:number) {
  burns.forEach((burn,target)=>{
   while(burn.ticks>0&&burn.next<=time+EPSILON) {
    for(const [source,pending] of burn.damage) {
     const amount=pending/burn.ticks;
     deal(source,target,amount*burnMultiplier,burn.next);
     burn.damage.set(source,pending-amount);
    }
    burn.ticks--;
    burn.next+=.5;
   }
   if(!burn.ticks){burn.damage.clear();burn.next=Infinity;}
  });
 }
 function ignite(source:DummyBurnSource,target:number,time:number,base:number) {
  const burn=burns[target];
  if(!burn.ticks)burn.next=time+.5;
  burn.damage.set(source,(burn.damage.get(source)??0)+base*(1+s.dotBonus/100));
  burn.ticks=6;
  report[source].activations++;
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
  onTimer:observe?time=>{eventTime=time;}:undefined,
  activate:source=>{report[source].activations++;},
  burning:(target)=>burns[target].ticks>0,
 });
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
   const ordinary=s.direct(target,critical);
   let hit=ordinary;
   hits++;
   report.direct.activations++;
   const triggerOrdinal=deal('direct',target,ordinary,eventTime,{calculation:{kind:'direct',critical}});
   hit=extras.modify(target,time,hit,triggerOrdinal);
   if(ambush&&time-Math.max(previousAmbush,lastHurt)>=ambush.still-EPSILON) {
    previousAmbush=time;
    const before=hit;
    hit*=ambush.mult;
    report.ambush.activations++;
    deal('ambush',target,hit-before,eventTime,{parentOrdinal:triggerOrdinal,calculation:{kind:'ambush-increment',before,multiplier:ambush.mult}});
    for(const other of nearby(target,ambush.r))if(other!==target)
     deal('ambush',other,hit*ambush.splash,eventTime,{parentOrdinal:triggerOrdinal,calculation:{kind:'ambush-splash',hit,multiplier:ambush.splash}});
   }
   average=hits===1?hit:average*.97+hit*.03;
   extras.hit(target,time,hit,hits,triggerOrdinal);
   if(stomp&&hits%stomp.n===0) {
    report.stomp.activations++;
    for(const other of nearby(target,stomp.r))deal('stomp',other,average*stomp.mult*(1+s.hpBonus/100*stomp.hpMul));
   }
   if(volley&&hits%volley.n===0) {
    report.volley.activations++;
    const factor=s.newer?Math.max(1+rawCrit*(volley.xK??0),1+actualCrit*(s.critMultiplier-1)):1+actualCrit*(s.critMultiplier-1);
    for(const other of [target,...chain(target,volley.range,volley.bounce-1)])deal('volley',other,average*volley.mult*factor);
   }
   if(!critical)continue;
   if(ifrit) {
    const boost=s.newer?1+rawCrit*ifrit.xK:1;
    const base=strongest.get('pillar')?.params.setSoul??ifrit.pct;
    ignite('ifrit',target,time,hit*base*boost);
   }
   extras.critical(target,time,hit);
   if(!firework)continue;
   const neighbors=chain(target,firework.range,firework.bounce);
   const boost=s.newer?1+rawCrit*firework.xK:1;
   if(neighbors.length) {
    // Catalog specifies separate bounce and solo cooldowns. Retain the two
    // existing queue types in v2; concurrent accumulation semantics remain unverified.
    if(time<splashQueue.ready-EPSILON) {
     if(s.newer)reserve(splashQueue,time,hit);
     continue;
    }
    const damage=fireBoost(splashQueue,time,hit,boost)*firework.mult;
    splashQueue.ready=time+firework.cd;
    splashQueue.value=0;
    report.firework.activations++;
    for(const other of neighbors)deal('firework',other,damage);
    const maxNeighbors=Math.min(firework.soloN,firework.bounce);
    if(s.newer&&neighbors.length<maxNeighbors)deal('firework',target,damage*firework.solo*(maxNeighbors-neighbors.length)/maxNeighbors);
   } else if(s.newer) {
    if(time<soloQueue.ready-EPSILON)reserve(soloQueue,time,hit);
    else {
     report.firework.activations++;
     deal('firework',target,fireBoost(soloQueue,time,hit,boost)*firework.mult*firework.solo);
     soloQueue.ready=time+firework.cd;
     soloQueue.value=0;
    }
   }
  }
 }
 extras.advance(s.duration-2*EPSILON);
 tickBurns(s.duration);
 return report;
}

export const previewEngine=Object.freeze({engine:dummyV2Engine,dummySources:Object.freeze(dummySources),simulateTrainingDummy});
export function previewDummyV2(scene:Parameters<typeof captureDummyV2>[1],controls:Parameters<typeof captureDummyV2>[2]){
 return captureDummyV2(previewEngine,scene,controls);
}
export function previewDummyV2Run(scene:Parameters<typeof captureDummyV2Run>[1],controls:Parameters<typeof captureDummyV2Run>[2],model:Parameters<typeof captureDummyV2Run>[3]){
 return captureDummyV2Run(previewEngine,scene,controls,model);
}
