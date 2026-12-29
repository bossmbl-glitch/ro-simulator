/** Independent kill/spawn event replay. No automatic kills, pickups, entity
 * creation, tick cadence or observed damage. Do not add these reference rows
 * to frozen v2 damage or overlay set overrides twice. */
import {resolveEffectV3Card,type EffectV3CardInput,type EffectV3Card,type EffectV3Mode,
 type EffectV3Target,type EffectV3Detail,type EffectV3TraceRow} from './effect-v3-event-contract.ts';

export const EFFECT_V3_KILL_SCHEMA='jerry-effect-events-kill-batch-v3.1' as const;
export const EFFECT_V3_KILL_IMPLEMENTED=[4376,4399,4607,4669,4681] as const;
type SpawnSource=4376|4669|4681;
type TickSource=4669|4681;
type KillCause='ordinary'|'soul4399'|'corpse4607'|'lava4669'|'ant4681'|'servant4488'|'unknown';
type TargetKind='normal'|'elite'|'boss';
type EventBase={id:string;time:number;evidence:'observed'|'scenario'};
type DamageContext={averageHit?:number;targets?:readonly EffectV3Target[]};
/** Targets measure distance from effect origin (corpse or lava center);
 * soul chain targets are caller-selected ordered, each relevant range check.
 * Ant bite requires explicit chosen live target; registry has no range. */
export type KillBatchEvent=EventBase&(
 {kind:'start'}|
 ({kind:'kill';targetId:string;targetKind:TargetKind;cause:KillCause;parentKillId?:string;
  rolls?:Readonly<Partial<Record<4669|4681,number>>>;corpseDamageBasis?:number;maxHp?:number;hpBefore?:number}&DamageContext)|
 {kind:'hit';targetId:string;origin:'ordinary'|'soul4399'|'servant4488'|'unknown';parentKillId?:string}|
 {kind:'spawn';source:SpawnSource;entityId:string;parentKillId:string}|
 {kind:'despawn';source:SpawnSource;entityId:string}|
 {kind:'pickup';entityId:string;distance?:number}|
 ({kind:'tick';source:TickSource;entityId:string;selectedTarget?:EffectV3Target}&DamageContext)
);
export type KillBatchScenario={schema:typeof EFFECT_V3_KILL_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];
 events:readonly KillBatchEvent[];cardStep?:number;pairPolicy?:'external'|'local-reference'};
type KillDetail=EffectV3Detail|
 {kind:'spawn-opportunity';entity:'offering'|'lava'|'ant'|'servant';chance:number|null;lifetime?:number;cap?:number;parentKillId:string}|
 {kind:'entity';entityId:string;state:'spawned'|'removed'|'picked-up';parentKillId:string;until?:number}|
 {kind:'mark';targetId:string;generation:number;until:number;origin:'ordinary'|'soul4399'|'servant4488'}|
 {kind:'generation';parentKillId:string;generation:number;maxGeneration:number}|
 {kind:'target-damage';targetId:string;amount:number;base:number;multiplier:number;mechanic:string;range:null};
export type KillBatchTraceRow=Omit<EffectV3TraceRow,'detail'>&{detail:KillDetail};
export type KillBatchResult={schema:typeof EFFECT_V3_KILL_SCHEMA;mode:EffectV3Mode;referenceOnly:true;
 pairPolicy:'external'|'local-reference';cards:readonly EffectV3Card[];unresolved:readonly {card:EffectV3CardInput;reason:string}[];
 rows:readonly KillBatchTraceRow[];limitations:readonly string[]};

const modes:readonly EffectV3Mode[]=['ordinary','pvp','guild-war','battlefield','world-boss'];
const causes:readonly KillCause[]=['ordinary','soul4399','corpse4607','lava4669','ant4681','servant4488','unknown'];
const supported=(id:number)=>(EFFECT_V3_KILL_IMPLEMENTED as readonly number[]).includes(id);
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const validTarget=(t:EffectV3Target)=>typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean';
const EPS=1e-8;
function validate(s:KillBatchScenario){
 if(s.schema!==EFFECT_V3_KILL_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.pairPolicy!==undefined&&!['external','local-reference'].includes(s.pairPolicy))throw Error('Invalid kill batch scenario');
 let time=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(!e.id||typeof e.id!=='string'||ids.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||
   !['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0)throw Error('Invalid kill batch event order');
  ids.add(e.id);time=e.time;
  for(const f of ['averageHit','corpseDamageBasis','maxHp','hpBefore','distance'] as const){
   const value=(e as unknown as Record<string,unknown>)[f];if(value!==undefined&&!finite(value))throw Error('Invalid kill batch operand: '+f);
  }
  if('hpBefore' in e&&e.hpBefore!==undefined&&e.maxHp!==undefined&&e.hpBefore>e.maxHp||'maxHp' in e&&e.maxHp===0)throw Error('Invalid HP operand');
  if(e.kind==='kill'&&(!e.targetId||!['normal','elite','boss'].includes(e.targetKind)||!causes.includes(e.cause)||
   e.rolls!==undefined&&Object.entries(e.rolls).some(([id,r])=>!['4669','4681'].includes(id)||!finite(r)||r>=1)))throw Error('Invalid kill event');
  if(e.kind==='hit'&&(!e.targetId||!['ordinary','soul4399','servant4488','unknown'].includes(e.origin)))throw Error('Invalid hit origin');
  if('entityId' in e&&(typeof e.entityId!=='string'||!e.entityId))throw Error('Invalid entity ID');
  if(e.kind==='spawn'&&(![4376,4669,4681].includes(e.source)||!e.parentKillId))throw Error('Invalid spawn event');
  if(e.kind==='despawn'&&![4376,4669,4681].includes(e.source)||e.kind==='tick'&&![4669,4681].includes(e.source))throw Error('Invalid entity source');
  if('targets' in e&&e.targets!==undefined&&(!Array.isArray(e.targets)||e.targets.length>200||
   new Set(e.targets.map((t:EffectV3Target)=>t.id)).size!==e.targets.length||!e.targets.every(validTarget)))throw Error('Invalid targets');
  if(e.kind==='tick'&&e.selectedTarget!==undefined&&!validTarget(e.selectedTarget))throw Error('Invalid selected target');
  if(!['start','kill','hit','spawn','despawn','pickup','tick'].includes(e.kind))throw Error('Unknown kill batch event');
 }
}
type Opportunity={status:'eligible'|'unknown';time:number;used:boolean};
type Entity={source:SpawnSource;parentKillId:string;start:number;until:number;lastTick:number|null;removed:boolean};
type Mark={until:number;origin:'ordinary'|'soul4399'|'servant4488';generation:number;parentKillId?:string};
type Chain={generation:number;targets:Set<string>;time:number};
const ENTITY_NAME:Record<SpawnSource,'offering'|'lava'|'ant'>={4376:'offering',4669:'lava',4681:'ant'};
const RELATED_PAIR:Readonly<Record<number,number>>={4376:4997,4399:4488};
const limitations=[
 'Project registry reference, not verified current server behavior. No fabricated kill, loot, spawn, pickup, enemy hit, target choice or timer tick.',
 'Caller supplies explicit entity IDs, parent kill IDs, RNG result, event times, confirmed target context and damage/HP operands. Damage and modifier/heal/control are not combined.',
 'Known entities and explicit spawn opportunities are separate. Missing spawn/pickup outcome is not fabricated; capacity replacement/eviction is unresolved.',
 '4376 per-pick stack expiry is an explicit independent-window reference, not verified refresh behavior. At cap, unknown refresh is not assumed. Pickup range field pick is retained but exact game pickup eligibility remains caller-confirmed.',
 '4399 only propagates along caller-confirmed parent soul hits and explicit kills; generation cap uses explicit reference convention (first wave = 1); marks do not infer enemy death.',
 '4607 source description does not identify multiplier basis. A caller-supplied corpse basis is explicitly conditional reference; death recursion is not inferred.',
 '4669/4681 no generated first/last ticks; early first phase and exact lifetime-boundary ordering remain unknown. Ant target range is undocumented.',
 'Pair policy defaults to external (do not apply pair effects here). Local ordinary-mode pair option only when the exact single partner is present. Group set overrides are never applied here.',
 'Multiple copies and uncertain hero/base priority unsupported; this batch is not a V2 total-DPS component.',
] as const;

export function simulateEffectV3KillBatch(s:KillBatchScenario):KillBatchResult{
 validate(s);
 const pairPolicy=s.pairPolicy??'external',cards:EffectV3Card[]=[],unresolved:KillBatchResult['unresolved'][number][]=[],rows:KillBatchTraceRow[]=[];
 for(const input of s.cards){
  const exact=resolveEffectV3Card(input,s.cardStep);
  if(!exact){unresolved.push({card:{...input},reason:'Exact registration or description unavailable'});continue;}
  cards.push({...exact,support:supported(exact.canonicalId)?'implemented':'known-unsupported'});
 }
 const groups=new Map<number,EffectV3Card[]>();
 for(const card of cards)groups.set(card.canonicalId,[...(groups.get(card.canonicalId)??[]),card]);
 const emit=(card:EffectV3Card,e:KillBatchEvent,status:KillBatchTraceRow['status'],detail:KillDetail)=>{
  const related=groups.get(RELATED_PAIR[card.canonicalId]);
  rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:card.canonicalId,registryId:card.registryId,
   catalogId:card.catalogId,level:card.level,slotId:card.slotId,status,detail,parameters:card.params,provenance:card.provenance,
   ...(related?.length?{relatedSources:[...related]}:{})});
 };
 const note=(card:EffectV3Card,e:KillBatchEvent,status:KillBatchTraceRow['status'],mechanic:string,reason:string)=>
  emit(card,e,status,{kind:'eligibility',mechanic,reason});
 const active=new Map<number,EffectV3Card>();
 for(const [id,group] of groups){
  if(!supported(id)){
   // Partners are context only, not standalone handlers in this batch.
   if(id!==4997&&id!==4488)for(const card of group)note(card,s.events[0],'unknown','unsupported',card.description);
  }else if(group.length!==1)for(const card of group)note(card,s.events[0],'unknown','duplicate','Multiple copies; combination/priority unknown.');
  else active.set(id,group[0]);
 }
 const c=(id:number)=>active.get(id);
 const pair=(id:number)=>{const partners=groups.get(RELATED_PAIR[id]);return pairPolicy==='local-reference'&&s.mode==='ordinary'&&partners?.length===1?partners[0]:undefined;};
 const restricted=s.mode!=='ordinary';
 const opportunities=new Map<string,Opportunity>();
 const entities=new Map<string,Entity>();
 const deadTargets=new Set<string>(),marks=new Map<string,Mark>(),chains=new Map<string,Chain>();
 const opportunityKey=(source:SpawnSource,parent:string)=>source+':'+parent;
 const entityKey=(source:SpawnSource,id:string)=>source+':'+id;
 const life=(source:SpawnSource,card:EffectV3Card)=>source===4376?card.params.life:card.params.secs;
 const activeCount=(source:SpawnSource,time:number)=>Array.from(entities.values()).filter(ent=>ent.source===source&&!ent.removed&&time<ent.until).length;
 let corpseReady=0,corpseUncertain=false,offeringStacks:number[]=[],offeringUncertainUntil=-Infinity;
 const setNote=(card:EffectV3Card,e:KillBatchEvent)=>{
  const partners=groups.get(RELATED_PAIR[card.canonicalId]);
  if(!partners?.length)return;
  if(pair(card.canonicalId))note(card,e,'modeled','pair linkage','Exact single partner, local ordinary-mode reference only.');
  else note(card,e,'unknown','pair linkage','Partner present; external policy, duplicate identity or restricted-mode linkage unresolved here. No pair override applied.');
 };
 const opportunity=(card:EffectV3Card,e:Extract<KillBatchEvent,{kind:'kill'}>,source:SpawnSource)=>{
  const p=card.params,chance=source===4376?1:p.chance;
  const supplied=source===4376?undefined:e.rolls?.[source];
  const count=activeCount(source,e.time),lifetime=life(source,card);
  if(source!==4376&&(e.cause==='unknown'||source===4669&&e.cause==='lava4669'||source===4681&&e.cause==='ant4681')){
   opportunities.set(opportunityKey(source,e.id),{status:'unknown',time:e.time,used:false});
   note(card,e,'unknown','spawn kill source','Recursive or unknown kill attribution not verified.');return;
  }
  if(supplied!==undefined&&supplied>=chance){note(card,e,'excluded','spawn RNG','Supplied roll failed chance '+chance+'.');return;}
  if(count>=p.maxN){
   opportunities.set(opportunityKey(source,e.id),{status:'unknown',time:e.time,used:false});
   note(card,e,'unknown','spawn capacity','Known live capacity reached; replacement/eviction policy unresolved.');return;
  }
  const pending=[...opportunities].filter(([key,v])=>key.startsWith(source+':')&&!v.used&&e.time-v.time<lifetime).length;
  const status=chance<1&&supplied===undefined||count+pending>=p.maxN?'unknown':'eligible';
  opportunities.set(opportunityKey(source,e.id),{status,time:e.time,used:false});
  emit(card,e,status,{kind:'spawn-opportunity',entity:ENTITY_NAME[source],chance,lifetime,cap:p.maxN,parentKillId:e.id});
 };
 const mark=(card:EffectV3Card,e:Extract<KillBatchEvent,{kind:'hit'}>,generation:number,origin:Mark['origin'],parentKillId?:string)=>{
  const until=e.time+card.params.secs;
  marks.set(e.targetId,{until,origin,generation,parentKillId});
  emit(card,e,'modeled',{kind:'mark',targetId:e.targetId,generation,until,origin});
 };
 for(const e of s.events){
  if(e.kind==='start'){
   for(const id of [4376,4399]){const card=c(id);if(card)setNote(card,e);}
  }else if(e.kind==='hit'){
   const card=c(4399);if(!card)continue;
   if(deadTargets.has(e.targetId)){note(card,e,'excluded','mark','Target instance already explicitly killed.');continue;}
   if(e.origin==='ordinary')mark(card,e,0,'ordinary');
   else if(e.origin==='servant4488'){
    if(pair(4399))mark(card,e,0,'servant4488');
    else note(card,e,'unknown','冥府之主 mark','Servant hit requires explicitly enabled exact pair; no mark inferred.');
   }else if(e.origin==='soul4399'){
    const parent=e.parentKillId&&chains.get(e.parentKillId);
    if(!parent||!parent.targets.has(e.targetId)||e.time<parent.time){
     note(card,e,'unknown','soul hit','Explicit valid parent chain and candidate target required.');continue;
    }
    mark(card,e,parent.generation,'soul4399',e.parentKillId);
   }else note(card,e,'unknown','mark','Hit origin unknown.');
  }else if(e.kind==='kill'){
   if(deadTargets.has(e.targetId)){
    for(const card of active.values())note(card,e,'excluded','kill','Duplicate target-instance death is not a second kill.');
    continue;
   }
   deadTargets.add(e.targetId);
   const offering=c(4376);
   if(offering){
    if(e.targetKind==='normal')note(offering,e,'excluded','offering','Normal kill cannot create offering.');
    else opportunity(offering,e,4376);
   }
   for(const source of [4669,4681] as const){const card=c(source);if(card)opportunity(card,e,source);}
   const soul=c(4399);
   if(soul){
    const current=marks.get(e.targetId);marks.delete(e.targetId);
    if(current&&Math.abs(e.time-current.until)<=EPS)note(soul,e,'unknown','soul mark','Exact mark expiration/death ordering unresolved.');
    else if(!current||e.time>current.until)note(soul,e,'excluded','soul mark','No active explicitly recorded mark.');
    else{
     if(pair(4399))emit(soul,e,'eligible',{kind:'spawn-opportunity',entity:'servant',chance:1,cap:pair(4399)!.params.setMax,parentKillId:e.id});
     let generation:number|null=null;
     if(e.cause==='ordinary'||e.cause==='servant4488'&&pair(4399)){
      if(current.origin!=='soul4399')generation=1;
      else note(soul,e,'unknown','soul generation','Ordinary death of a chain-marked target: generation reset not verified.');
     }else if(e.cause==='soul4399'){
      const parent=e.parentKillId&&chains.get(e.parentKillId);
      if(parent&&current.origin==='soul4399'&&current.parentKillId===e.parentKillId&&parent.generation===current.generation&&parent.targets.has(e.targetId))
       generation=parent.generation+1;
      else note(soul,e,'unknown','soul generation','Explicit matching soul hit and parent chain required.');
     }else note(soul,e,'unknown','soul generation','Kill-source chain policy unresolved.');
     if(generation!==null){
      if(generation>soul.params.gen)note(soul,e,'excluded','soul generation','Generation cap reached.');
      else{
       emit(soul,e,'modeled',{kind:'generation',parentKillId:e.id,generation,maxGeneration:soul.params.gen});
       if(e.targets===undefined){note(soul,e,'unknown','soul chain','Explicit ordered chain candidates missing.');}
       else{
        const valid=new Set<string>();
        for(const target of e.targets.slice(0,soul.params.bounce)){
         if(!target.alive||deadTargets.has(target.id)||target.distance>soul.params.range+EPS){
          note(soul,e,'unknown','soul chain','Invalid/dead/out-of-range candidate; remaining hops not inferred.');break;
         }
         valid.add(target.id);
         if(e.averageHit!==undefined)emit(soul,e,'modeled',{kind:'damage',targetId:target.id,base:e.averageHit,multiplier:soul.params.mult,
          amount:e.averageHit*soul.params.mult,radius:soul.params.range,mechanic:'soul-chain generation '+generation});
        }
        if(e.averageHit===undefined)note(soul,e,'unknown','soul chain','Average single-hit basis missing.');
        chains.set(e.id,{generation,targets:valid,time:e.time});
       }
      }
     }
    }
   }
   const corpse=c(4607);
   if(corpse){
    const p=corpse.params;
    if(e.time<corpseReady-EPS){
     if(corpseUncertain)corpseReady=e.time+p.cd;
     note(corpse,e,corpseUncertain?'unknown':'excluded','corpse cooldown','Prior eligible/unknown explosion cooldown.');
    }else if(e.cause==='corpse4607'||e.cause==='unknown'){
     corpseReady=e.time+p.cd;corpseUncertain=true;
     note(corpse,e,'unknown','corpse explosion','Recursive or unknown kill-source eligibility not verified.');
    }else{
     corpseReady=e.time+p.cd;corpseUncertain=false;
     if(e.corpseDamageBasis===undefined||e.targets===undefined)note(corpse,e,'unknown','corpse explosion','Multiplier basis is not identified by source description; explicit caller basis and radius context required.');
     else for(const target of e.targets)if(target.alive&&!deadTargets.has(target.id)&&target.distance<=p.r+EPS)
      emit(corpse,e,'modeled',{kind:'damage',targetId:target.id,base:e.corpseDamageBasis,multiplier:p.mult,
       amount:e.corpseDamageBasis*p.mult,radius:p.r,mechanic:'corpse explosion (caller-supplied reference basis)'});
     if(e.maxHp===undefined)note(corpse,e,'eligible','corpse heal','Maximum HP required for requested recovery.');
     else{
      const requestedHp=e.maxHp*p.heal;
      emit(corpse,e,'modeled',{kind:'survival',mechanic:'heal',rate:p.heal,requestedHp,
       ...(e.hpBefore===undefined?{}:{appliedHp:Math.min(requestedHp,e.maxHp-e.hpBefore)})});
     }
    }
   }
  }else if(e.kind==='spawn'){
   const card=c(e.source);if(!card)continue;
   const key=entityKey(e.source,e.entityId),opp=opportunities.get(opportunityKey(e.source,e.parentKillId));
   if(entities.has(key)){note(card,e,'excluded','spawn','Entity identity already registered.');continue;}
   if(!opp||opp.used||e.time<opp.time||e.time-opp.time>=life(e.source,card)){
    note(card,e,'unknown','spawn','Eligible unconsumed parent kill or plausible lifetime context missing.');continue;
   }
   if(opp.status==='unknown'&&e.evidence!=='observed'){
    note(card,e,'unknown','spawn','Unresolved RNG/capacity; scenario must explicitly establish eligibility or actual observed spawn.');continue;
   }
   if(activeCount(e.source,e.time)>=card.params.maxN){
    note(card,e,'unknown','spawn','Known live capacity reached; explicit despawn/replacement required.');continue;
   }
   opp.used=true;
   const until=e.time+life(e.source,card);
   entities.set(key,{source:e.source,parentKillId:e.parentKillId,start:e.time,until,lastTick:null,removed:false});
   emit(card,e,'modeled',{kind:'entity',entityId:e.entityId,state:'spawned',parentKillId:e.parentKillId,until});
  }else if(e.kind==='despawn'){
   const card=c(e.source);if(!card)continue;const ent=entities.get(entityKey(e.source,e.entityId));
   if(!ent||ent.removed||e.time>ent.until+EPS){note(card,e,'excluded','despawn','Known live entity required.');continue;}
   ent.removed=true;emit(card,e,'modeled',{kind:'entity',entityId:e.entityId,state:'removed',parentKillId:ent.parentKillId});
  }else if(e.kind==='pickup'){
   const card=c(4376);if(!card)continue;const ent=entities.get(entityKey(4376,e.entityId)),p=card.params;
   if(!ent||ent.removed||e.time>=ent.until-EPS){note(card,e,'excluded','offering pickup','No explicit unpicked offering in its lifetime.');continue;}
   if(e.distance!==undefined&&e.distance>p.pick+EPS){note(card,e,'unknown','offering pickup','Distance exceeds registry pick field; exact pickup eligibility semantics unresolved.');continue;}
   ent.removed=true;emit(card,e,'modeled',{kind:'entity',entityId:e.entityId,state:'picked-up',parentKillId:ent.parentKillId});
   offeringStacks=offeringStacks.filter(until=>e.time<until-EPS);
   if(e.time<offeringUncertainUntil-EPS){
    offeringUncertainUntil=e.time+p.secs;
    note(card,e,'unknown','offering stacks','Earlier cap-refresh semantics unresolved.');continue;
   }
   if(offeringStacks.length>=p.stacks){
    offeringUncertainUntil=e.time+p.secs;
    note(card,e,'unknown','offering stacks','Maximum stack reached; refresh/replacement policy unresolved.');continue;
   }
   offeringStacks.push(e.time+p.secs);
   const partner=pair(4376),bonus=p.dmg*(restricted?.5:1)*(partner?.params.setX??1);
   emit(card,e,'modeled',{kind:'modifier',mechanic:'offering buff (independent stack-window reference'+(partner?', local 大吉':'')+')',
    factor:1+bonus*offeringStacks.length,duration:p.secs,until:e.time+p.secs,stacks:offeringStacks.length});
  }else if(e.kind==='tick'){
   const card=c(e.source);if(!card)continue;const ent=entities.get(entityKey(e.source,e.entityId)),p=card.params;
   if(!ent||ent.removed||e.time>ent.until+EPS){note(card,e,'excluded','entity tick','Explicit active entity required.');continue;}
   if(Math.abs(e.time-ent.until)<=EPS){note(card,e,'unknown','entity tick','Exact lifetime-boundary tick ordering unresolved.');continue;}
   const interval=e.source===4669?p.tick:p.bite;
   if(e.time-(ent.lastTick??ent.start)+EPS<interval){
    const first=ent.lastTick===null;
    if(first)ent.lastTick=e.time;
    note(card,e,first?'unknown':'excluded','entity tick',first?'Early first-tick phase unresolved.':'Earlier than registered minimum interval.');continue;
   }
   ent.lastTick=e.time;
   if(e.averageHit===undefined){note(card,e,'unknown','entity damage','Explicit average-hit basis required.');continue;}
   if(e.source===4669){
    if(e.targets===undefined){note(card,e,'unknown','lava tick','Explicit radius targets required.');continue;}
    for(const target of e.targets)if(target.alive&&!deadTargets.has(target.id)&&target.distance<=p.r+EPS)
     emit(card,e,'modeled',{kind:'damage',targetId:target.id,base:e.averageHit,multiplier:p.mult,amount:e.averageHit*p.mult,radius:p.r,mechanic:'lava tick'});
   }else{
    const target=e.selectedTarget;
    if(!target||!target.alive||deadTargets.has(target.id)){note(card,e,'unknown','ant bite','Explicit selected live target required; target selection/range undocumented.');continue;}
    emit(card,e,'modeled',{kind:'target-damage',targetId:target.id,base:e.averageHit,multiplier:p.mult,amount:e.averageHit*p.mult,range:null,mechanic:'ant bite (caller-selected target)'});
   }
  }
 }
 return {schema:EFFECT_V3_KILL_SCHEMA,mode:s.mode,pairPolicy,referenceOnly:true,cards,unresolved,rows,limitations};
}
