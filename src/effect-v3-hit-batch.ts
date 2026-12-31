/** Isolated reference replay. Not a V2 dummy snapshot or live game DPS.
 * The caller supplies the eligible hit stream and exact pre-effect operands.
 * Counts start at zero only for the explicit start-of-encounter scenario. */
import {cardAbilities} from './card-combat-score.ts';
import {HERO_BASE_CARD,cardAbilityText} from './card-abilities.ts';
import descriptions from './data/hans-mvp-descriptions.json' with {type:'json'};
import numericReference from './data/hans-20261229-v1-card-params.json' with {type:'json'};

export const EFFECT_HIT_SCHEMA='jerry-effect-hit-replay-v3.1' as const;
export const EFFECT_HIT_IDS=[4305,4318,4367,4458,4472] as const;
export type EffectHitId=typeof EFFECT_HIT_IDS[number];
export type EffectHitMode='ordinary'|'pvp'|'guild-war'|'battlefield'|'world-boss';
export type EffectHitCardInput={slotId:string;catalogId:number;level:number};
export type EffectHitTarget={id:string;kind:'normal'|'elite'|'boss';distance:number;alive:boolean;hp?:number};
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type CounterOverride=Partial<Record<4367|4458|4472,{count:number;armed?:boolean}>>;
export type EffectHitEvent=Common&(
 {kind:'start'}|
 {kind:'hit';targetId:string;targetKind:EffectHitTarget['kind'];eligible:boolean;rolls?:Partial<Record<4305|4318,number>>;
  damageBeforeEffect?:number;averageHit?:number;distance?:number;armor?:number;frozenBefore?:boolean;
  /** Radius target lists are explicit at the effect origin (hit target for explosion,
   * player for falcon, caller-observed shock origin for Bradium). */
  explosionTargets?:readonly EffectHitTarget[];falconTargets?:readonly EffectHitTarget[];shockTargets?:readonly EffectHitTarget[];
  /** Unverified damage bases can be independently supplied for reference-only scenarios. */
  shockBase?:{amount:number;basis:'average-hit'|'triggering-hit'|'independent-observed-base'};
  armorComposition?:'multiplicative'|'additive-multiplier';
  countersBefore?:CounterOverride;
  /** Strict shared replay requires explicit eligible cooldown state. */
  readyBefore?:Partial<Record<4305|4367,boolean>>}|
 {kind:'kill';targetId:string;targetKind:EffectHitTarget['kind'];frozenAtDeath?:boolean;
  averageHit?:number;shatterTargets?:readonly EffectHitTarget[]}
);
export type EffectHitScenario={schema:typeof EFFECT_HIT_SCHEMA;mode:EffectHitMode;cards:readonly EffectHitCardInput[];events:readonly EffectHitEvent[];explicitStateOnly?:true};
type Resolved=EffectHitCardInput&{canonicalId:EffectHitId;registryId:number;parameters:Readonly<Record<string,number>>;description:string;provenance:{numericReference:string;descriptionVersion:string;descriptionSourceSha:string;runtimeVerified:false}};
type Detail=
 {kind:'damage';mechanic:string;targetId:string;amount:number;base:number;baseKind:string;multiplier:number;radius:number}|
 {kind:'modifier';mechanic:string;factor:number;base?:number;resultDamage?:number;incrementDamage?:number;composition?:string;armorExtra?:number}|
 {kind:'control';mechanic:'freeze'|'stun';targetId:string;duration:number;until:number}|
 {kind:'count';mechanic:string;count:number;threshold:number;armed?:boolean}|
 {kind:'eligibility';mechanic:string;reason:string;parameters?:Readonly<Record<string,number>>};
export type EffectHitTraceRow={ordinal:number;eventId:string;time:number;evidence:Common['evidence'];slotId:string;catalogId:number;registryId:number;canonicalId:EffectHitId;level:number;status:'modeled'|'eligible'|'unknown'|'excluded';detail:Detail;parameters:Resolved['parameters'];provenance:Resolved['provenance']};
export type EffectHitResult={schema:typeof EFFECT_HIT_SCHEMA;mode:EffectHitMode;referenceOnly:true;cards:readonly Resolved[];unresolved:readonly {card:EffectHitCardInput;reason:string}[];rows:readonly EffectHitTraceRow[];limitations:readonly string[]};

const IDs=EFFECT_HIT_IDS as readonly number[], EPS=1e-8;
const number=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e30;
const integer=(v:unknown):v is number=>number(v)&&Number.isInteger(v);
const targetKind=(v:unknown)=>['normal','elite','boss'].includes(String(v));
const resolveRegistry=(id:number)=>id%1_000_000;
const canonical=(id:number)=>HERO_BASE_CARD[resolveRegistry(id)]??resolveRegistry(id);
const keys:Readonly<Record<EffectHitId,readonly string[]>>={
 4305:['chance','cd','r','mult'],4318:['chance','secs','mult','r','shatter'],4367:['per','max','n','mult','range','cd','setMax','setN'],
 4458:['n','mult','armK','armMax'],4472:['n','r','mult','stun']
};
function resolve(input:EffectHitCardInput):Resolved|null{
 const registryId=resolveRegistry(input.catalogId),canonicalId=canonical(input.catalogId) as EffectHitId;
 if(!IDs.includes(canonicalId)||registryId!==canonicalId||input.catalogId!==registryId)return null; // catalog confirms these are ordinary cards, no raid variants; no hero inheritance
 const parameters=cardAbilities[registryId]?.levels[input.level-1],description=cardAbilityText(registryId,input.level);
 if(!parameters||!description||!keys[canonicalId].every(k=>number(parameters[k])))return null;
 if('n'in parameters&&(!integer(parameters.n)||parameters.n<=0)||'chance'in parameters&&parameters.chance>1)return null;
 return Object.freeze({...input,registryId,canonicalId,parameters:Object.freeze({...parameters}),description,
  provenance:Object.freeze({numericReference:numericReference.baselineSha256,descriptionVersion:descriptions.version,descriptionSourceSha:descriptions.soulSha256,runtimeVerified:false as const})});
}
function validList(list:readonly EffectHitTarget[]|undefined){
 return list===undefined||Array.isArray(list)&&list.length<=200&&new Set(list.map(t=>t.id)).size===list.length&&list.every(t=>
  typeof t.id==='string'&&!!t.id&&targetKind(t.kind)&&number(t.distance)&&typeof t.alive==='boolean'&&(t.hp===undefined||number(t.hp)));
}
function validate(s:EffectHitScenario){
 if(s.schema!==EFFECT_HIT_SCHEMA||s.explicitStateOnly!==undefined&&s.explicitStateOnly!==true||!['ordinary','pvp','guild-war','battlefield','world-boss'].includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.cards.some(c=>!c.slotId||!Number.isSafeInteger(c.catalogId)||c.catalogId<=0||!Number.isInteger(c.level)||c.level<1||c.level>22))
  throw Error('Invalid hit replay scenario');
 let time=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(!e.id||ids.has(e.id)||!number(e.time)||e.time>7200||e.time<time||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||
   !['start','hit','kill'].includes(e.kind))throw Error('Invalid hit replay event order');
  ids.add(e.id);time=e.time;
  if(e.kind==='start')continue;
  if(!e.targetId||!targetKind(e.targetKind)||e.averageHit!==undefined&&!number(e.averageHit))throw Error('Invalid hit target or average');
  if(e.kind==='kill'){
   if(e.frozenAtDeath!==undefined&&typeof e.frozenAtDeath!=='boolean'||!validList(e.shatterTargets))throw Error('Invalid shatter event');
   continue;
  }
  if(typeof e.eligible!=='boolean'||e.rolls!==undefined&&(!e.rolls||Object.entries(e.rolls).some(([id,roll])=>!['4305','4318'].includes(id)||!number(roll)||roll>=1))||
   [e.damageBeforeEffect,e.distance,e.armor].some(v=>v!==undefined&&!number(v))||e.frozenBefore!==undefined&&typeof e.frozenBefore!=='boolean'||
   ![e.explosionTargets,e.falconTargets,e.shockTargets].every(validList)||
   e.shockBase!==undefined&&(!e.shockBase||!number(e.shockBase.amount)||!['average-hit','triggering-hit','independent-observed-base'].includes(e.shockBase.basis))||
   e.armorComposition!==undefined&&!['multiplicative','additive-multiplier'].includes(e.armorComposition))throw Error('Invalid hit operands');
  if(e.readyBefore!==undefined&&(!e.readyBefore||Object.entries(e.readyBefore).some(([id,v])=>!['4305','4367'].includes(id)||typeof v!=='boolean')))throw Error('Invalid hit readiness');
  if(e.countersBefore&&Object.entries(e.countersBefore as CounterOverride).some(([id,c])=>!c||!['4367','4458','4472'].includes(id)||!integer(c.count)||c.armed!==undefined&&typeof c.armed!=='boolean'||id!=='4458'&&c.armed!==undefined))throw Error('Invalid counter override');
 }
}
const limitations=[
 'Frozen project registry and descriptions, not verified actual HANS/Jerry combat or complete DPS.',
 'Only explicitly supplied eligible hits, kills, rolls, targets and pre-effect damage operands; no inferred target HP, actual control state, or chain damage.',
 'Radius target lists supplied at stated origins; exact explosion/shock origin and proc interactions not inferred.',
 'Hero variants, duplicate card stacking, restricted scene behavior, and unknown cooldown/reset rules remain unresolved.',
 'Rock slam armor composition and Bradium damage basis require an explicit scenario operand; no unverified default or automatic aggregation.',
 'No survival, DPS, history, inventory, or V2 model mutation.'
] as const;
type Counter={count:number|null;armed:boolean;last:number;threshold:number};
export function replayEffectHitBatch(s:EffectHitScenario):EffectHitResult{
 validate(s);
 const cards:Resolved[]=[],unresolved:EffectHitResult['unresolved'][number][]=[], rows:EffectHitTraceRow[]=[];
 const groups=new Map<number,EffectHitCardInput[]>();
 for(const card of s.cards){const id=canonical(card.catalogId);const prev=groups.get(id)??[];groups.set(id,[...prev,card]);}
 const selected=new Map<EffectHitId,Resolved>();
 for(const [id,inputs] of groups){
  if(!IDs.includes(id))continue;
  for(const input of inputs){
   const card=resolve(input);
   if(!card){unresolved.push({card:input,reason:'Exact hero/registry/level parameters not established; no fallback to base card.'});continue;}
   cards.push(card);
   if(inputs.length!==1){unresolved.push({card:input,reason:'Duplicate or mixed variant effect stacking is unknown.'});continue;}
   selected.set(card.canonicalId,card);
  }
 }
 const note=(c:Resolved,e:EffectHitEvent,status:EffectHitTraceRow['status'],mechanic:string,reason:string,parameters?:Readonly<Record<string,number>>)=>emit(c,e,status,{kind:'eligibility',mechanic,reason,...(parameters?{parameters}:{})});
 function emit(c:Resolved,e:EffectHitEvent,status:EffectHitTraceRow['status'],detail:Detail){
  rows.push({ordinal:rows.length+1,eventId:e.id,time:e.time,evidence:e.evidence,slotId:c.slotId,catalogId:c.catalogId,registryId:c.registryId,canonicalId:c.canonicalId,level:c.level,status,detail,parameters:c.parameters,provenance:c.provenance});
 }
 const aoe=(c:Resolved,e:EffectHitEvent,mechanic:string,base:number|undefined,baseKind:string,multiplier:number,radius:number,list:readonly EffectHitTarget[]|undefined,excludeId?:string,stun?:number)=>{
  if(list===undefined){note(c,e,'unknown',mechanic,'Actual targets and distances from effect origin required.');return;}
  const targets=list.filter(t=>t.alive&&t.id!==excludeId&&t.distance<=radius+EPS);
  if(targets.length===0){note(c,e,'excluded',mechanic,'No supplied live target within radius.');return;}
  for(const t of targets){
   if(base===undefined)note(c,e,'unknown',mechanic,'Exact '+baseKind+' operand required.');
   else emit(c,e,'modeled',{kind:'damage',mechanic,targetId:t.id,amount:base*multiplier,base,baseKind,multiplier,radius});
   if(stun!==undefined&&t.kind!=='boss')emit(c,e,'modeled',{kind:'control',mechanic:'stun',targetId:t.id,duration:stun,until:e.time+stun});
  }
 };
 const counters=new Map<4367|4458|4472,Counter>();
 let explosionReady=-Infinity,explosionUncertain=false;
 const setPresent=groups.has(4365),falcon=selected.get(4367);
 const setExact=setPresent&&groups.get(4365)!.length===1&&groups.get(4365)![0].catalogId===4365&&!!cardAbilities[4365]?.levels[groups.get(4365)![0].level-1];
 for(const id of [4367,4458,4472] as const){const c=selected.get(id);if(c)counters.set(id,{count:s.explicitStateOnly?null:0,armed:false,last:-Infinity,threshold:id===4367&&setExact?c.parameters.setN:c.parameters.n});}
 for(const e of s.events){
  if(e.kind==='start')continue;
  if(s.mode!=='ordinary'){for(const c of selected.values())note(c,e,'unknown','scene restrictions','Effect-specific behavior for this scene is not verified; ordinary rule not substituted.');continue;}
  if(e.kind==='kill'){
   const c=selected.get(4318);
   if(c){
    if(e.targetKind==='boss'||e.frozenAtDeath===false)note(c,e,'excluded','freeze shatter','Boss or non-frozen defeated target.');
    else if(e.frozenAtDeath===undefined)note(c,e,'unknown','freeze shatter','Explicit frozen-at-death state required; no death inferred.');
    else aoe(c,e,'freeze shatter',e.averageHit,'average hit',c.parameters.shatter,c.parameters.r,e.shatterTargets,e.targetId);
   }
   continue;
  }
  if(!e.eligible){for(const c of selected.values())note(c,e,'excluded','hit eligibility','Caller excluded this hit from effect triggers; no counter advance.');continue;}
  const explosion=selected.get(4305);
  if(explosion){
   const p=explosion.parameters;
   if(s.explicitStateOnly&&e.readyBefore?.[4305]!==true)note(explosion,e,e.readyBefore?.[4305]===false?'excluded':'unknown','explosion cooldown','Explicit cooldown readiness required in shared receipt; no first phase assumed.');
   else if(e.time<explosionReady-EPS)note(explosion,e,explosionUncertain||s.explicitStateOnly?'unknown':'excluded','explosion','Cooldown may be active or documented minimum spacing has not elapsed.');
   else if(e.rolls?.[4305]===undefined){note(explosion,e,'eligible','explosion','RNG roll required for chance '+p.chance+'.',{chance:p.chance,cd:p.cd});explosionReady=e.time+p.cd;explosionUncertain=true;}
   else if(e.rolls![4305]!>=p.chance)note(explosion,e,'excluded','explosion','Supplied roll failed chance '+p.chance+'.');
   else {explosionReady=e.time+p.cd;explosionUncertain=false;aoe(explosion,e,'explosion',e.damageBeforeEffect,'triggering hit',p.mult,p.r,e.explosionTargets);}
  }
  const freeze=selected.get(4318);
  if(freeze){
   const p=freeze.parameters;
   if(e.targetKind==='boss')note(freeze,e,'excluded','freeze','Boss cannot be frozen by this effect.');
   else{
    if(e.frozenBefore===undefined)note(freeze,e,'unknown','freeze damage multiplier','Explicit target state before this hit required; newly triggered freeze ordering cannot be assumed.');
    else if(e.frozenBefore)emit(freeze,e,'modeled',{kind:'modifier',mechanic:'damage to already-frozen target',factor:p.mult,...(e.damageBeforeEffect===undefined?{}:{base:e.damageBeforeEffect,resultDamage:e.damageBeforeEffect*p.mult,incrementDamage:e.damageBeforeEffect*(p.mult-1)})});
    else note(freeze,e,'excluded','freeze damage multiplier','Target was not frozen before this hit.');
    if(e.rolls?.[4318]===undefined)note(freeze,e,'eligible','freeze','RNG roll required for chance '+p.chance+'.');
    else if(e.rolls![4318]!<p.chance)emit(freeze,e,'modeled',{kind:'control',mechanic:'freeze',targetId:e.targetId,duration:p.secs,until:e.time+p.secs});
    else note(freeze,e,'excluded','freeze','Supplied roll failed chance '+p.chance+'.');
   }
  }
  if(falcon){
   const p=falcon.parameters,counter=counters.get(4367)!;
   if(setPresent&&!setExact)note(falcon,e,'unknown','magic bow set','Partner identity/duplicate and set activation unresolved.');
   else{
    if(e.distance===undefined)note(falcon,e,'unknown','distance damage','Exact distance required.');
    else if(!Number.isInteger(e.distance)&&e.distance>1&&p.per*(e.distance-1)<(setExact?p.setMax:p.max))note(falcon,e,'unknown','distance damage','Fractional meter rounding is not documented; no increment chosen.');
    else{
     const rate=Math.min(setExact?p.setMax:p.max,Math.max(0,e.distance-1)*p.per),factor=1+rate;
     emit(falcon,e,'modeled',{kind:'modifier',mechanic:'distance damage',factor,...(e.damageBeforeEffect===undefined?{}:{base:e.damageBeforeEffect,resultDamage:e.damageBeforeEffect*factor,incrementDamage:e.damageBeforeEffect*rate})});
    }
    const override=e.countersBefore?.[4367];if(s.explicitStateOnly&&!override)counter.count=null;if(override){if(override.count>=counter.threshold)throw Error('Falcon count exceeds threshold');counter.count=override.count;}
    if(counter.count===null)note(falcon,e,'unknown','falcon count','Counter reset/carry uncertain; provide observed count before hit.');
    else{
     counter.count++;
     emit(falcon,e,'modeled',{kind:'count',mechanic:'falcon hit count',count:counter.count,threshold:counter.threshold});
     if(counter.count===counter.threshold){
      if(s.explicitStateOnly&&e.readyBefore?.[4367]!==true){counter.count=null;note(falcon,e,e.readyBefore?.[4367]===false?'excluded':'unknown','falcon cooldown','Explicit ready state required at threshold.');}
      else if(e.time-counter.last<p.cd-EPS){counter.count=null;note(falcon,e,'unknown','falcon','Threshold reached during minimum interval; carry/reset behavior unresolved.');}
      else if(e.falconTargets===undefined){counter.count=null;note(falcon,e,'unknown','falcon','Actual live targets and current HP required.');}
      else{
       const candidates=e.falconTargets.filter(t=>t.alive&&t.distance<=p.range+EPS);
       if(!candidates.length||candidates.some(t=>t.hp===undefined||t.hp===0)){counter.count=null;note(falcon,e,'unknown','falcon','No live candidate or missing candidate HP; trigger/reset unresolved.');}
       else{
        const max=Math.max(...candidates.map(t=>t.hp!)),highest=candidates.filter(t=>t.hp===max);
        counter.count=0;counter.last=e.time;
        if(highest.length!==1)note(falcon,e,'unknown','falcon','Highest HP tied; target tie-break not documented.');
        else if(e.averageHit===undefined)note(falcon,e,'unknown','falcon','Average hit operand required.');
        else emit(falcon,e,'modeled',{kind:'damage',mechanic:'falcon',targetId:highest[0].id,base:e.averageHit,baseKind:'average hit',multiplier:p.mult,amount:e.averageHit*p.mult,radius:p.range});
        if(setExact)note(falcon,e,'eligible','magic bow set','Falcon gives one mana-overload stack; cross-card state interaction remains independent.');
       }
      }
     }
    }
   }
  }
  const rock=selected.get(4458);
  if(rock){
   const p=rock.parameters,counter=counters.get(4458)!,override=e.countersBefore?.[4458];
   if(s.explicitStateOnly&&(!override||override.armed===undefined)){counter.count=null;counter.armed=false;}
   else if(override){if(override.count>p.n||override.count===p.n&&!override.armed||override.armed&&override.count!==p.n)throw Error('Invalid rock slam count or armed state');counter.count=override.count;counter.armed=override.armed??false;}
   if(counter.armed){
    counter.armed=false;counter.count=null; // exact following-cycle counting unknown
    if(e.armor===undefined)note(rock,e,'unknown','rock slam','Armor pre-effect operand required.',{mult:p.mult,armK:p.armK,armMax:p.armMax});
    else{
     const armorExtra=Math.min(p.armMax,e.armor*p.armK);
     if(armorExtra!==0&&!e.armorComposition)note(rock,e,'eligible','rock slam','Base multiplier and armor extra known; combined operation unresolved; supply explicit scenario composition.',{mult:p.mult,armorExtra});
     else{
      const factor=e.armorComposition==='additive-multiplier'?p.mult+armorExtra:p.mult*(1+armorExtra);
      emit(rock,e,'modeled',{kind:'modifier',mechanic:'rock slam next hit',factor,armorExtra,composition:e.armorComposition??'zero armor extra',...(e.damageBeforeEffect===undefined?{}:{base:e.damageBeforeEffect,resultDamage:e.damageBeforeEffect*factor,incrementDamage:e.damageBeforeEffect*(factor-1)})});
     }
    }
    note(rock,e,'unknown','rock slam count','Whether the empowered hit contributes to the next cycle is not documented; next count must be supplied explicitly.');
   }else if(counter.count===null)note(rock,e,'unknown','rock slam count','Provide explicit observed counter before this hit.');
   else{counter.count++;if(counter.count===counter.threshold)counter.armed=true;emit(rock,e,'modeled',{kind:'count',mechanic:'rock slam hit count',count:counter.count,threshold:counter.threshold,armed:counter.armed});}
  }
  const shock=selected.get(4472);
  if(shock){
   const p=shock.parameters,counter=counters.get(4472)!,override=e.countersBefore?.[4472];
   if(s.explicitStateOnly&&!override){counter.count=null;note(shock,e,'unknown','Bradium count','Exact pre-hit count required; no inferred count/reset.');}
   else{
    if(override){if(override.count>=p.n)throw Error('Bradium count exceeds threshold');counter.count=override.count;}
    counter.count=(counter.count??0)+1;emit(shock,e,'modeled',{kind:'count',mechanic:'Bradium shock hit count',count:counter.count,threshold:p.n});
    if(counter.count===p.n){counter.count=0;
     if(e.shockBase===undefined)note(shock,e,'eligible','Bradium shock','Damage multiplier known; exact basis not established. Supply explicit scenario damage basis.',{mult:p.mult,r:p.r});
     aoe(shock,e,'Bradium shock',e.shockBase?.amount,e.shockBase?.basis??'explicit shock base',p.mult,p.r,e.shockTargets,undefined,p.stun);
    }
   }
  }
 }
 return {schema:EFFECT_HIT_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations};
}
