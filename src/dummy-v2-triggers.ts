// Isolated preview derived from 0012ff0e34341e560e1e18b5536b858b1387c0d6.
// Ifrit refresh redistributes pending damage across six ticks. Game parity is unknown.
import type {Current4985NativeHit,DamageObservation,DummyAbility,DummyBurnSource,DummyEffect,DummyScenario,DummySource} from './dummy-v2-engine.ts';

type Params=Record<string,number>;
type Context={
 onTimer?:(time:number)=>void;
 points:readonly (readonly number[])[];
 nearby:(target:number,radius:number)=>number[];
 chain:(target:number,range:number,count:number)=>number[];
 deal:(source:DummySource,target:number,damage:number,metadata?:Omit<DamageObservation,'ordinal'>)=>void;
 activate:(source:DummySource)=>void;
 ignite:(source:DummyBurnSource,target:number,time:number,damage:number)=>void;
 average:()=>number;
 burning:(target:number,time:number)=>boolean;
 rawCrit:number;
};
type Timer={next:number;run:(time:number)=>void};
type Charge={since:number;pending:number};
const EPSILON=1e-8;
const progress=(time:number,step:number)=>Math.floor((time+EPSILON)/step);

export function createDummyCardTriggers(s:DummyScenario,cards:ReadonlyMap<DummyEffect,DummyAbility>,ctx:Context) {
 const {nearby,chain,deal,activate,ignite,average,points,burning,rawCrit}=ctx;
 const param=(source:DummyEffect)=>cards.get(source)?.params;
 const timers:Timer[]=[];
 const bosses=s.primaryBoss?[0]:[];
 const playerHp=s.playerHp/100, mainHp=s.primaryHp/100;
 const has=(id:number)=>s.catalogIds.includes(id);
 const recordGroup=(source:DummySource,targets:number[],damage:number,metadata?:Omit<DamageObservation,'ordinal'>)=>{
  if(!targets.length||damage<=0)return;
  activate(source);
  for(const target of targets)deal(source,target,damage,metadata);
 };
 function every(first:number,interval:number,run:(time:number)=>void) {
  if(first>0&&interval>0)timers.push({next:first,run(time){run(time);this.next+=interval;}});
 }
 function once(next:number,run:(time:number)=>void) {
  timers.push({next,run(time){this.next=Infinity;run(time);}});
 }
 // Exact rolling three-second window of modeled direct hits (including conditional boosts).
 const recentHits:{time:number;damage:number}[]=[];
 let recentIndex=0,recentDamage=0;
 function recentDps(time:number) {
  while(recentIndex<recentHits.length&&recentHits[recentIndex].time<=time-3+EPSILON)recentDamage-=recentHits[recentIndex++].damage;
  return Math.max(0,recentDamage)/3;
 }
 for(const effect of ['sandWolves','beastPack'] as const) {
  const p=param(effect);
  if(!p)continue;
  let count=0;
  every(p.every,p.every,time=>{
   if(count>=p.maxN)return;
   count++;
   every(time+p.bite,p.bite,at=>{
    if(effect==='sandWolves'&&s.newer){
     const windowDps=recentDps(at);
     const bite=windowDps*p.bite*p.dK*(1+rawCrit*p.xK);
     recordGroup(effect,[0],bite,{calculation:{kind:'sand-wolves-recent-dps',recentDps:windowDps,bite:p.bite,dK:p.dK,rawCrit,xK:p.xK}});
    }else{
     const averageHit=average();
     recordGroup(effect,[0],averageHit*p.mult,{calculation:{kind:'timed-average-multiplier',averageHit,multiplier:p.mult}});
    }
   });
  });
 }
 const frozenDebt=param('frozenDebt');
 const debts=points.map(()=>({until:0,damage:0}));
 if(frozenDebt)every(frozenDebt.every,frozenDebt.every,time=>{
  for(const target of nearby(0,frozenDebt.r)) {
   if(s.primaryBoss&&target===0)continue;
   const debt=debts[target];
   debt.until=time+frozenDebt.secs;
   debt.damage=0;
   once(debt.until,()=>recordGroup('frozenDebt',[target],debt.damage*frozenDebt.pct));
  }
 });

 for(const effect of ['meteor','bomb','sun'] as const) {
  const p=param(effect);
  if(!p)continue;
  const candidates=nearby(0,p.range).map(center=>nearby(center,p.r));
  const densest=candidates.reduce<number[]>((best,next)=>next.length>best.length?next:best,[]);
  every(p.every,p.every,()=>{
   const averageHit=average();
   recordGroup(effect,densest,p.mult*averageHit,{calculation:{kind:'timed-average-multiplier',averageHit,multiplier:p.mult}});
  });
 }
 const phantom=param('phantom'), link=param('energyLink'), servant=param('servant');
 const mark=param('nightmare'), solstice=param('solstice'), wolf=param('frostBite');
 let phantomUntil=0,linkUntil=0,linkReady=0,markUntil=0,orbs=0;
 const linked=link?nearby(0,link.range).sort((a,b)=>Math.hypot(...points[a])-Math.hypot(...points[b])||a-b).slice(0,link.n):[];
 if(phantom) {
  const duration=phantom.secs*(1+Math.min(s.rawGearCardFlee/100,phantom.fleeMax)*phantom.fleeK);
  every(phantom.every,phantom.every,time=>{phantomUntil=time+duration;});
 }
 if(link&&linked.length>=2)every(link.every,link.every,time=>{linkUntil=time+link.secs;});
 if(mark&&bosses.length)every(mark.every,mark.every,time=>{markUntil=time+(has(4407)?mark.setSecs:mark.secs);});
 if(servant) {
  const nearbyEnemies=nearby(0,servant.range);
  const max=has(4399)?servant.setMax:servant.max;
  every(servant.every,servant.every,time=>{
   if(orbs>=max)return;
   const index=orbs++;
   every(time+servant.rate,servant.rate,()=>{
    if(!nearbyEnemies.length||average()<=0)return;
    recordGroup('servant',[nearbyEnemies[index%nearbyEnemies.length]],average()*servant.pct);
   });
  });
 }

 const reflects=param('reflect'),guard=param('guardReflect'),retribution=param('retribution');
 const tentacle=param('tentacle'),avatar=param('avatar'),highHp=param('highHp');
 const hatch=param('hatch');
 let hatchHits=0,hatchReady=0,nextExplosion=0,pendingHatch=false;
 const hatchTargets=nearby(0,6).slice(0,hatch?.spawn??0);
 const hatchQueue:number[]=[];
 function hatchEggs(time:number) {
  if(!hatch||!pendingHatch||time<hatchReady-EPSILON||!hatchTargets.length)return;
  pendingHatch=false;
  hatchReady=time+hatch.cd;
  const targets=hatchTargets.slice(0,2*hatch.spawn-hatchQueue.length);
  for(const target of targets) {
   hatchQueue.push(target);
   const at=Math.max(time,nextExplosion);
   nextExplosion=at+1/hatch.antPerSec;
   once(at,tick=>{
    hatchQueue.shift();
    const damage=recentDps(tick)*hatch.secs*(1+s.hpBonus/100*hatch.hpK);
    recordGroup('hatch',nearby(target,hatch.r).slice(0,hatch.vMax),damage);
   });
  }
 }
 let reflectReady=0,guardReady=0,avatarReady=0,avatarStacks=0,received=0,lastHurt=-Infinity;
 let tentacleReady=0,tentacleRoll=0,guardShield=0;
 if(s.hurtGap>0)every(s.hurtGap,s.hurtGap,time=>{
  let amount=s.incomingDamage;
  if(reflects&&amount>0&&time>=reflectReady-EPSILON) {
   reflectReady=time+reflects.cd;
   recordGroup('reflect',[0],amount*reflects.refl);
   return;
  }
  received++;
  if(highHp&&playerHp>highHp.hp)amount*=1-highHp.red;
  if(guard&&amount>0) {
   const reflected=amount;
   if(guardShield>0) {
    const absorbed=Math.min(guardShield,amount);
    guardShield-=absorbed;
    amount-=absorbed;
   }
   if(time>=guardReady-EPSILON) {
    guardReady=time+guard.cd;
    recordGroup('guardReflect',[0],reflected*guard.refl);
    guardShield+=s.playerMaxHp*guard.shield;
   }
  }
  if(amount>0||!s.incomingDamage)lastHurt=time;
  if(hatch&&hatchTargets.length&&++hatchHits>=hatch.n) {
   hatchHits=0;
   if(!s.newer) {
    const damage=average()*hatch.mult*(1+s.hpBonus/100*hatch.hpMul);
    activate('hatch');
    for(const target of hatchTargets)for(const other of nearby(target,hatch.r))deal('hatch',other,damage);
   } else {
    pendingHatch=true;
    if(time>=hatchReady-EPSILON)hatchEggs(time);
    else once(hatchReady,hatchEggs);
   }
  }
  if(retribution&&received%retribution.n===0)recordGroup('retribution',nearby(0,retribution.r),average()*retribution.mult);
  if(tentacle&&time>=tentacleReady-EPSILON) {
   tentacleRoll+=tentacle.chance;
   if(tentacleRoll>=1-EPSILON) {
    tentacleRoll-=1;
    tentacleReady=time+tentacle.cd;
    recordGroup('tentacle',nearby(0,tentacle.r),average()*tentacle.mult);
   }
  }
  if(avatar&&(amount>0||!s.incomingDamage)&&time>=avatarReady-EPSILON) {
   avatarReady=time+avatar.gap;
   if(++avatarStacks>=avatar.stacks) {
    avatarStacks=0;
    recordGroup('avatar',[0,...chain(0,avatar.range,avatar.bounce-1)],average()*avatar.mult);
   }
  }
 });

 function advance(time:number) {
  for(;;) {
   const due=timers.reduce<Timer|undefined>((first,timer)=>
    timer.next<=time+EPSILON&&(!first||timer.next<first.next)?timer:first,undefined);
   if(!due)break;
   ctx.onTimer?.(due.next);
   due.run(due.next);
  }
  return lastHurt;
 }

 const overload=param('overload');
 let overloadCount=0,overloadUntil=0;
 function cast(time:number) {
  if(!overload)return;
  overloadCount=(overloadUntil>time?overloadCount:0)+1;
  overloadUntil=time+overload.secs;
  if(overloadCount>=overload.stacks) {
   overloadCount=0;
   recordGroup('overload',nearby(0,overload.r),average()*overload.mult);
  }
 }
 const samurai=param('samurai'),knight=param('burningKnight'),lowHp=param('lowHp');
 const demonBlood=param('demonBlood'),execute=param('execute'),curse=param('curse');
 const state=points.map(()=>({thunder:0,curse:0,curseUntil:0,wolf:0,wolfUntil:0,wolfReady:0,pharaoh:0,pharaohUntil:0,burnReady:0}));
 function solarBonus(time:number) {
  if(!solstice)return 0;
  return Math.min(wolf?solstice.setMax:solstice.max,progress(time,solstice.every)*(wolf?solstice.setPer:solstice.per));
 }
 function modify(target:number,time:number,hit:number,parentOrdinal?:number,current4985?:Current4985NativeHit) {
  const memory=state[target],isBoss=s.primaryBoss&&target===0;
  const factors:Partial<Record<DummyEffect,number>>={
   burningKnight:knight&&burning(target,time)?knight.burn:0,
   samurai:samurai?Math.min(samurai.max,progress(1-playerHp,.1)*samurai.per):0,
   highHp:highHp&&playerHp>highHp.hp?highHp.dmg:0,
   lowHp:lowHp&&playerHp<.4?lowHp.low:0,
   demonBlood:demonBlood&&playerHp<demonBlood.hp?demonBlood.dmg:0,
   execute:current4985
    ?current4985.hpAtCheck>0&&current4985.hpAtCheck/current4985.maxTargetHp<current4985.binding.params.hp
     ?(current4985.targetKind==='boss'?current4985.binding.params.boss:current4985.binding.params.mult)-1:0
    :execute&&target===0&&mainHp<execute.hp?(isBoss?execute.boss:execute.mult)-1:0,
   curse:curse&&memory.curseUntil>time?curse.per*memory.curse:0,
   nightmare:mark&&isBoss&&markUntil>time?(has(4407)?mark.setDmg:mark.dmg):0,
   overload:overload&&overloadUntil>time?overload.per*overloadCount:0,
   frostBite:wolf&&memory.wolfUntil>time?wolf.per*memory.wolf:0,
   solstice:solarBonus(time),
  };
  for(const [effect,bonus] of Object.entries(factors)) {
   if(!bonus)continue;
   const extra=hit*bonus;
   recordGroup(effect as DummyEffect,[target],extra,{parentOrdinal,calculation:effect==='execute'&&current4985
    ?{kind:'frozen-current-4985-increment',hit,multiplier:bonus,op:current4985}
    :{kind:'conditional-increment',hit,multiplier:bonus}});
   hit+=extra;
  }
  return hit;
 }
 const pharaoh=param('pharaoh'),thunder=param('thunder'),areaBurn=param('areaBurn'),burrow=param('burrow');
 const quakes=(['earthquake','colossus'] as const).flatMap(effect=>{
  const p=param(effect);
  return p?[{effect,p}]:[];
 });
 let burrowCount=0,burrowReady=0;
 function hit(target:number,time:number,damage:number,count:number,parentOrdinal?:number) {
  const memory=state[target];
  recentDps(time);
  recentHits.push({time,damage});
  recentDamage+=damage;
  const debt=debts[target];
  if(debt.until>time)debt.damage+=damage;
  for(const {effect,p} of quakes)if(count%p.n===0)recordGroup(effect,nearby(target,p.r),average()*p.mult*(1+s.hpBonus/100*p.hpMul));
  if(thunder&&++memory.thunder>=thunder.n) {
   memory.thunder=0;
   recordGroup('thunder',[target,...chain(target,thunder.range,thunder.bounce-1)],damage*thunder.pct,{parentOrdinal,calculation:{kind:'hit-multiplier',hit:damage,multiplier:thunder.pct}});
  }
  if(pharaoh) {
   memory.pharaoh=(memory.pharaohUntil>time?memory.pharaoh:0)+1;
   memory.pharaohUntil=time+pharaoh.secs;
   if(memory.pharaoh>=pharaoh.stacks) {
    memory.pharaoh=0;
    recordGroup('pharaoh',nearby(target,pharaoh.r),damage*pharaoh.mult,{parentOrdinal,calculation:{kind:'hit-multiplier',hit:damage,multiplier:pharaoh.mult}});
   }
  }
  if(burrow&&++burrowCount>=burrow.n&&time>=burrowReady-EPSILON) {
   burrowCount=0;
   burrowReady=time+burrow.cd;
   const [x,y]=points[target];
   const angle=Math.atan2(y,x),cos=Math.cos(angle),sin=Math.sin(angle);
   const targets=points.flatMap(([px,py],index)=>{
    const projection=px*cos+py*sin;
    return projection>=-EPSILON&&projection<=burrow.len+EPSILON&&Math.abs(py*cos-px*sin)<=burrow.w+EPSILON?[index]:[];
   });
   recordGroup('burrow',targets,damage*burrow.mult,{parentOrdinal,calculation:{kind:'hit-multiplier',hit:damage,multiplier:burrow.mult}});
  }
  if(areaBurn&&time>=memory.burnReady-EPSILON) {
   memory.burnReady=time+areaBurn.cd;
   ignite('areaBurn',target,time,damage*areaBurn.pct);
  }
  if(phantom&&time<phantomUntil)recordGroup('phantom',[target],damage*phantom.pct,{parentOrdinal,calculation:{kind:'hit-multiplier',hit:damage,multiplier:phantom.pct}});
  if(link&&time<linkUntil&&time>=linkReady-EPSILON&&linked.includes(target)) {
   linkReady=time+link.cd;
   recordGroup('energyLink',linked.filter(index=>index!==target),damage*link.pct,{parentOrdinal,calculation:{kind:'hit-multiplier',hit:damage,multiplier:link.pct}});
  }
  if(curse&&s.primaryBoss&&target===0) {
   memory.curse=Math.min(curse.max,(memory.curseUntil>time?memory.curse:0)+1);
   memory.curseUntil=time+curse.secs;
  }
  if(wolf) {
   memory.wolf=Math.min(wolf.stacks,(memory.wolfUntil>time?memory.wolf:0)+1);
   memory.wolfUntil=time+wolf.secs;
   if(memory.wolf>=wolf.stacks&&time>=memory.wolfReady-EPSILON) {
    memory.wolfReady=time+wolf.cd;
    memory.wolf=0;
    const neighbors=nearby(target,solstice?.setR??wolf.r).filter(index=>index!==target);
    for(const index of neighbors) {
     const other=state[index];
     other.wolf=Math.min(wolf.stacks,(other.wolfUntil>time?other.wolf:0)+1);
     other.wolfUntil=time+wolf.secs;
    }
    recordGroup('frostBite',neighbors,damage*wolf.pct,{parentOrdinal,calculation:{kind:'hit-multiplier',hit:damage,multiplier:wolf.pct}});
   }
  }
 }

 const scythe=param('scythe'),pillar=param('pillar');
 const charges=new Map<string,Charge>();
 const cooldowns=new Map<string,number>();
 function charged(key:string,window:string,p:Params,time:number,damage:number) {
  const state=charges.get(key)??{since:-Infinity,pending:0};
  if(time-state.since>2)state.pending=0;
  charges.set(key,state);
  if(time<(cooldowns.get(window)??0)-EPSILON) {
   if(s.newer) {
    if(!state.pending)state.since=time;
    state.pending+=damage;
   }
   return undefined;
  }
  cooldowns.set(window,time+p.cd);
  const total=s.newer?(damage+Math.min(1,p.ov??0)*state.pending)*(1+rawCrit*(p.xK??0)):damage;
  state.pending=0;
  return total;
 }
 function splashWithReturn(source:DummyEffect,p:Params,target:number,neighbors:number[],damage:number,returnDamage=damage) {
  const maximum=Math.min(p.soloN??0,p.bounce??Infinity);
  const missing=maximum>0?Math.max(0,maximum-neighbors.length)/maximum:0;
  if(!neighbors.length&&(!s.newer||!missing))return;
  activate(source);
  for(const other of neighbors)deal(source,other,damage);
  if(s.newer&&missing)deal(source,target,returnDamage*(p.solo??0)*missing);
 }
 function critical(target:number,time:number,damage:number) {
  if(scythe) {
   const neighbors=nearby(target,scythe.r).filter(other=>other!==target);
   const boost=s.newer?1+rawCrit*scythe.xK:1;
   splashWithReturn('scythe',scythe,target,neighbors,damage*scythe.pct*boost);
  }
  if(pillar) {
   const total=charged('pillar','pillar',pillar,time,damage);
   if(total!==undefined) {
    const targets=nearby(target,pillar.r);
    recordGroup('pillar',targets,total*(cards.has('ifrit')?pillar.setPct:pillar.pct));
    for(const other of targets)ignite('pillarBurn',other,time,total*pillar.burn);
   }
  }
  if(mark&&target===0&&markUntil>time) {
   const total=charged('nightmare','nightmare',mark,time,damage);
   if(total!==undefined)splashWithReturn('nightmare',mark,target,nearby(target,mark.range).filter(other=>other!==target).slice(0,mark.bounce),total*mark.pct);
  }
  if(solstice) {
   const cap=wolf?solstice.setMax:solstice.max;
   const full=cap>0&&solarBonus(time)>=cap-EPSILON;
   const strength=full?1:s.newer&&solstice.rampN>0
    ?Math.min(1,solstice.f0+(1-solstice.f0)*progress(time,solstice.every)/solstice.rampN):0;
   if(cap>0&&strength>0) {
    const total=charged('solstice','solstice',solstice,time,damage);
    if(total!==undefined) {
     const boosted=total*strength;
     splashWithReturn('solstice',solstice,target,nearby(target,solstice.r).filter(other=>other!==target),
      boosted*solstice.pct,boosted*solstice.pct);
    }
   }
  }
 }
 return {advance,cast,modify,hit,critical,nextTimerTime:()=>timers.reduce((next,timer)=>Math.min(next,timer.next),Infinity)};
}
