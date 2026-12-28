import {cardAbilities} from './card-combat-score.ts';
import type {CardOption} from './card-loadout.ts';
import {cardAbilityLevel} from './raid-difficulties.ts';

export const dummyCardIds = {ambush:4678,ifrit:4430,firework:4997,stomp:4462,volley:4675} as const;
export type DummyEffect = keyof typeof dummyCardIds;
export type DummySource = DummyEffect|'direct';
export type DummyAbility = {effect:DummyEffect;params:Record<string,number>;level:number};
export const dummySources = ['direct','ambush','ifrit','firework','stomp','volley'] as const;

const effectById = new Map<number,DummyEffect>(Object.entries(dummyCardIds).map(([effect,id])=>[id,effect as DummyEffect]));
export function dummyCardAbility(option:CardOption,cardStep:number):DummyAbility|undefined {
 const id=option.card.id%cardStep;
 const effect=effectById.get(id);
 const level=cardAbilityLevel(option.card.raidVariant?7:option.lap??6,option.card.raidDifficulty,option.plus,!!option.card.raidVariant);
 const params=cardAbilities[id]?.levels[level-1];
 return effect&&params?{effect,params,level}:undefined;
}

export type DummyScenario = {
 duration:number; gap:number; targetCount:number; targetsHit:number; radius:number;
 hurtGap:number; crit:number; critMultiplier:number; dotBonus:number; hpBonus:number; burnMultiplier:number;
 direct:(target:number,critical:boolean)=>number; abilities:readonly DummyAbility[]; newer:boolean;
};

const EPSILON=1e-8;
type ReportLine = {damage:number;primary:number;activations:number;hits:number};

export function simulateTrainingDummy(s:DummyScenario) {
 const report=Object.fromEntries(dummySources.map(key=>[key,{damage:0,primary:0,activations:0,hits:0}])) as Record<DummySource,ReportLine>;
 const strongest=new Map<DummyEffect,DummyAbility>();
 for(const ability of s.abilities) {
  if(ability.level>(strongest.get(ability.effect)?.level??0))strongest.set(ability.effect,ability);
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
 function deal(source:DummySource,target:number,damage:number) {
  if(damage<=0)return;
  const line=report[source];
  line.damage+=damage;
  if(target===0)line.primary+=damage;
  line.hits++;
 }
 const burns=points.map(()=>({rate:0,until:0,next:Infinity}));
 function tickBurns(time:number) {
  burns.forEach((burn,target)=>{
   while(burn.next<=time+EPSILON&&burn.next<=burn.until+EPSILON) {
    deal('ifrit',target,burn.rate*.5*s.burnMultiplier);
    burn.next+=.5;
   }
  });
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
 for(let wave=0;wave*s.gap<s.duration-EPSILON;wave++) {
  const time=wave*s.gap;
  tickBurns(time);
  const lastHurt=s.hurtGap>0&&time>=s.hurtGap?Math.floor((time+EPSILON)/s.hurtGap)*s.hurtGap:-Infinity;
  for(let target=0;target<Math.min(s.targetsHit,s.targetCount);target++) {
   critCarry[target]+=actualCrit;
   const critical=critCarry[target]>=1-EPSILON;
   if(critical)critCarry[target]-=1;
   const ordinary=s.direct(target,critical);
   let hit=ordinary;
   hits++;
   report.direct.activations++;
   deal('direct',target,ordinary);
   if(ambush&&time-Math.max(previousAmbush,lastHurt)>=ambush.still-EPSILON) {
    previousAmbush=time;
    hit*=ambush.mult;
    report.ambush.activations++;
    deal('ambush',target,hit-ordinary);
    for(const other of nearby(target,ambush.r))if(other!==target)deal('ambush',other,hit*ambush.splash);
   }
   average=hits===1?hit:average*.97+hit*.03;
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
    const burn=burns[target], remaining=Math.max(0,burn.until-time);
    if(!remaining)burn.next=time+.5;
    const boost=s.newer?1+rawCrit*ifrit.xK:1;
    burn.rate=(burn.rate*remaining+hit*ifrit.pct*boost*(1+s.dotBonus/100))/3;
    burn.until=time+3;
    report.ifrit.activations++;
   }
   if(!firework)continue;
   if(time<splashQueue.ready-EPSILON) {
    if(s.newer)reserve(splashQueue,time,hit);
    continue;
   }
   const neighbors=chain(target,firework.range,firework.bounce);
   const boost=s.newer?1+rawCrit*firework.xK:1;
   if(neighbors.length) {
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
 tickBurns(s.duration);
 return report;
}
