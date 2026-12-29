/** Standalone boundless chapter card reference calculations. No simulation of
 * game HP, death, summon behaviour, stack/tick refresh, proc RNG or V2 state. */
import {resolveEffectV3Card,type EffectV3Card,type EffectV3CardInput,type EffectV3Mode,type EffectV3Target,type EffectV3TraceRow,type EffectV3Detail} from './effect-v3-event-contract.ts';
import raw from './data/hans-card-abilities.json' with {type:'json'};
import {immutableJson} from './version-core.ts';

export const EFFECT_V3_BOUNDLESS_STATUS_SCHEMA='jerry-effect-events-boundless-status-v3.1' as const;
export const EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED=[27025,27125,27209,27224,27298] as const;
type Id=typeof EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED[number];
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type Operand=Readonly<{amount:number;basis:'average-hit'|'triggering-hit'|'independent-observed-base';confirmed:boolean}>;
type MaxHpBasis=Readonly<{amount:number;owner:'player'|'target';targetId?:string;confirmed:boolean}>;
type Ready=Partial<Record<27125|27224,boolean>>;
export type BoundlessStatusEvent=Common&(
 {kind:'start'}|
 {kind:'kill';targetId:string;confirmedKill?:boolean;roll?:number;liveSummons?:number;summonId?:string}|
 {kind:'skeleton-hit';summonId:string;activationEventId:string;confirmedAttack?:boolean;target?:EffectV3Target;lastAttackAt?:number;basis?:Operand}|
 {kind:'hurt';confirmedHit?:boolean;confirmedHpLoss?:number;readyBefore?:Ready;roll?:number;maxHp?:number;flameBasis?:MaxHpBasis;targets?:readonly EffectV3Target[];shieldId?:string;existingShield?:boolean}|
 {kind:'shield-break';shieldId:string;activationEventId:string;confirmedBreak?:boolean;basis?:Operand;targets?:readonly EffectV3Target[]}|
 {kind:'poison-hit';targetId:string;confirmedHit?:boolean;activeStacksBefore?:number;stackStateConfirmed?:boolean}|
 {kind:'poison-tick';targetId:string;confirmedTick?:boolean;activeStacks?:number;stackStateConfirmed?:boolean;basis?:Operand}|
 {kind:'armor-hit';targetId:string;confirmedHit?:boolean;counterBefore?:number;armorPoints?:number;basis?:Operand}
);
export type BoundlessStatusScenario={schema:typeof EFFECT_V3_BOUNDLESS_STATUS_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];events:readonly BoundlessStatusEvent[];cardStep?:number};
type Detail=Exclude<EffectV3Detail,{kind:'damage'}>|
 (Omit<Extract<EffectV3Detail,{kind:'damage'}>,'radius'>&{radius:number|null;basisKind:string})|
 {kind:'summon';mechanic:string;id:string;lifeSeconds:number;maxLive:number;intervalSeconds:number;until:number;activationEventId:string}|
 {kind:'shield';mechanic:string;id:string;capacity:number;maxHp:number;rate:number;activationEventId:string}|
 {kind:'stack';mechanic:string;targetId:string;before:number;after:number;documentedDurationSeconds:number;expiresAt:null}|
 {kind:'counter';mechanic:string;before:number;after:number;required:number;triggers:boolean}|
 {kind:'discovery';mechanic:string;fraction:number;alreadyInCardPanel:true};
type Exact=EffectV3Card&{precision:'registry'|'display-rounded'};
export type BoundlessStatusTrace=Omit<EffectV3TraceRow,'detail'>&{detail:Detail;precision:Exact['precision']};
export type BoundlessStatusResult={schema:typeof EFFECT_V3_BOUNDLESS_STATUS_SCHEMA;mode:EffectV3Mode;referenceOnly:true;cards:readonly Exact[];unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly BoundlessStatusTrace[];limitations:readonly string[]};
const ids=EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED as readonly number[];
const modes=['ordinary','pvp','guild-war','battlefield','world-boss'];
const nn=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e30;
const integer=(v:unknown):v is number=>nn(v)&&Number.isSafeInteger(v);
const EPS=1e-8;
const keys:Readonly<Record<Id,readonly string[]>>={27025:['chance','life','maxN','iv','mult'],27125:['chance','cd','r','hpPct'],27209:['stacks','secs','mult'],27224:['cd','shield','r','mult'],27298:['n','mult','armorCoefficient']};
const limits=[
 'Exact HANS boundless registered card IDs and displayed descriptions; no evidence of game runtime parity.',
 'No competitive/world-boss coefficients stated for these cards: nonordinary modes remain unknown.',
 'No inferred kills, damage basis, HP ownership, proc rolls, target selection, status refresh, shield lifetime/priority, or first periodic phase.',
 '27025/27209/27224 descriptions do not identify the exact multiplier basis. Only a caller-confirmed basis is calculated; no inferred DPS or uptime.',
 '27125 maximum HP ownership/context must be explicit. A player max-HP basis applies to supplied live targets; target-specific max HP applies only to its exact named target.',
 '27298 structured level entries are empty; exact level displayed coefficient is parsed, not interpolated or promoted to raw precision. Armor input is points (armor ÷ 100), and counter/hit base explicit.',
 'Discovery +3% is already part of panel and is never DPS. No duplicate copies or unknown stack combinations calculated.',
 'All trace rows reference candidate effects only, never feed them back as actual hits, kills, status or game state.',
] as const;
function exact(input:EffectV3CardInput,cardStep=1_000_000):Exact|null{
 const c=resolveEffectV3Card(input,cardStep);
 // All five are ordinary monster cards, not raid or hero identities.
 if(!c||!ids.includes(c.canonicalId)||c.catalogId!==c.registryId||c.registryId!==c.canonicalId||c.level===7||c.level>12)return null;
 const id=c.canonicalId as Id;
 let params={...c.params},precision:Exact['precision']='registry';
 if(id===27298){
  const match=c.description.match(/每 ([0-9]+) 擊追加 ([0-9.]+) 倍，×（1＋護甲÷100×([0-9.]+)）/);
  const meta=raw['27298'].mechanic.trigger;
  if(!match||Number(match[1])!==meta.n||meta.mode!=='hit'||meta.max!==1)return null;
  params={n:Number(match[1]),mult:Number(match[2]),armorCoefficient:Number(match[3])};precision='display-rounded';
 }
 if(!keys[id].every(k=>nn(params[k]))||'chance' in params&&params.chance>1)return null;
 return Object.freeze({...c,params:Object.freeze(params),precision,support:'implemented'});
}
function validTargets(list:readonly EffectV3Target[]|undefined){
 return list===undefined||Array.isArray(list)&&list.length<=200&&new Set(list.map(t=>t.id)).size===list.length&&list.every(t=>!!t.id&&typeof t.id==='string'&&nn(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean');
}
function validate(s:BoundlessStatusScenario){
 if(s.schema!==EFFECT_V3_BOUNDLESS_STATUS_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||!Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0)throw Error('Invalid boundless status scenario');
 let time=-1;const seen=new Set<string>();
 for(const e of s.events){
  if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!nn(e.time)||e.time>7200||e.time<time||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||!['start','kill','skeleton-hit','hurt','shield-break','poison-hit','poison-tick','armor-hit'].includes(e.kind))throw Error('Invalid boundless event order');
  seen.add(e.id);time=e.time;
  const x=e as unknown as Record<string,unknown>;
  for(const k of ['roll','liveSummons','lastAttackAt','confirmedHpLoss','maxHp','activeStacksBefore','activeStacks','counterBefore','armorPoints'])if(x[k]!==undefined&&!nn(x[k]))throw Error('Invalid boundless operand: '+k);
  for(const k of ['confirmedKill','confirmedAttack','confirmedHit','existingShield','confirmedBreak','stackStateConfirmed','confirmedTick'])if(x[k]!==undefined&&typeof x[k]!=='boolean')throw Error('Invalid boundless context: '+k);
  for(const k of ['targetId','summonId','shieldId','activationEventId'])if(x[k]!==undefined&&(typeof x[k]!=='string'||!x[k]))throw Error('Invalid boundless identity: '+k);
  for(const k of ['liveSummons','activeStacksBefore','activeStacks','counterBefore'])if(x[k]!==undefined&&!integer(x[k]))throw Error('Invalid boundless counter: '+k);
  if('roll' in e&&e.roll!==undefined&&e.roll>=1||'maxHp' in e&&e.maxHp===0||'activationEventId' in e&&e.activationEventId===e.id)throw Error('Invalid boundless evidence');
  if('basis' in e&&e.basis!==undefined&&(!nn(e.basis.amount)||!['average-hit','triggering-hit','independent-observed-base'].includes(e.basis.basis)||typeof e.basis.confirmed!=='boolean'))throw Error('Invalid damage basis');
  if(e.kind==='hurt'&&e.flameBasis!==undefined&&(!nn(e.flameBasis.amount)||e.flameBasis.amount===0||!['player','target'].includes(e.flameBasis.owner)||typeof e.flameBasis.confirmed!=='boolean'||e.flameBasis.owner==='target'&&!e.flameBasis.targetId))throw Error('Invalid HP basis');
  if(e.kind==='hurt'&&e.readyBefore!==undefined&&Object.entries(e.readyBefore).some(([k,v])=>!['27125','27224'].includes(k)||typeof v!=='boolean'))throw Error('Invalid readiness');
  if('targets' in e&&!validTargets(e.targets)||e.kind==='skeleton-hit'&&e.target!==undefined&&!validTargets([e.target]))throw Error('Invalid target list');
 }
}
export function simulateEffectV3BoundlessStatus(s:BoundlessStatusScenario):BoundlessStatusResult{
 validate(s);
 const cards:Exact[]=[],unresolved:BoundlessStatusResult['unresolved'][number][]=[],rows:BoundlessStatusTrace[]=[];
 for(const input of s.cards){const c=exact(input,s.cardStep);if(c)cards.push(c);else unresolved.push({card:{...input},reason:'Exact ordinary boundless card registration/version or level description unavailable'});}
 const groups=new Map<number,Exact[]>();
 for(const c of cards)groups.set(c.canonicalId,[...(groups.get(c.canonicalId)??[]),c]);
 const active=new Map<Id,Exact>();
 const emit=(c:Exact,e:BoundlessStatusEvent,status:BoundlessStatusTrace['status'],detail:Detail)=>rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:c.canonicalId,registryId:c.registryId,catalogId:c.catalogId,level:c.level,slotId:c.slotId,status,detail,parameters:c.params,provenance:c.provenance,precision:c.precision});
 const note=(c:Exact,e:BoundlessStatusEvent,status:BoundlessStatusTrace['status'],mechanic:string,reason:string)=>emit(c,e,status,{kind:'eligibility',mechanic,reason});
 for(const id of EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED){
  const group=groups.get(id)??[];
  if(group.length!==1){for(const c of group)note(c,s.events[0],'unknown','duplicate','Multiple copies/versions and stacking priority unresolved.');continue;}
  const c=group[0];
  if(s.mode!=='ordinary')note(c,s.events[0],'unknown','mode','Competitive/world-boss coefficient and eligibility not documented.');
  else{
   active.set(id,c);
   if([27025,27209,27224].includes(id))emit(c,s.events[0],'modeled',{kind:'discovery',mechanic:'尋寶率',fraction:.03,alreadyInCardPanel:true});
  }
 }
 const lastProc=new Map<number,number>();
 const summons=new Map<string,{activationEventId:string;born:number;until:number;lastAttack?:number}>();
 const shields=new Map<string,{activationEventId:string;time:number;broken:boolean}>();
 const lastPoisonTick=new Map<string,number>();
 function ready(c:Exact,e:Extract<BoundlessStatusEvent,{kind:'hurt'}>){
  const prev=lastProc.get(c.canonicalId),flag=e.readyBefore?.[c.canonicalId as 27125|27224];
  if(flag===false){note(c,e,'excluded','cooldown','Caller-confirmed not ready.');return false;}
  if(flag!==true||prev!==undefined&&e.time-prev+EPS<c.params.cd){note(c,e,'unknown','cooldown','Explicit readiness missing or conflicts with prior documented interval.');return false;}
  return true;
 }
 function damage(c:Exact,e:BoundlessStatusEvent,targetId:string,amount:number,multiplier:number,radius:number|null,mechanic:string,basisKind:string){
  if(!nn(amount)||!nn(multiplier)||!Number.isFinite(amount*multiplier)){note(c,e,'unknown',mechanic,'Non-finite model result or invalid explicit basis.');return;}
  emit(c,e,'modeled',{kind:'damage',targetId,amount:amount*multiplier,base:amount,multiplier,radius,mechanic,basisKind});
 }
 for(const e of s.events){
  if(e.kind==='kill'){
   const c=active.get(27025);if(!c)continue;const p=c.params;
   if(e.confirmedKill===false){note(c,e,'excluded','summon','Not a confirmed kill.');continue;}
   if(e.confirmedKill!==true||!e.targetId||e.roll===undefined||e.liveSummons===undefined){note(c,e,'unknown','summon','Confirmed kill, RNG and active summon count required.');continue;}
   if(e.roll>=p.chance||e.liveSummons>=p.maxN){note(c,e,'excluded','summon','Roll failed or summon cap reached.');continue;}
   if(!e.summonId||summons.has(e.summonId)){note(c,e,'unknown','summon','Unique explicit summon identity required.');continue;}
   summons.set(e.summonId,{activationEventId:e.id,born:e.time,until:e.time+p.life});
   emit(c,e,'modeled',{kind:'summon',mechanic:'亡者召喚',id:e.summonId,lifeSeconds:p.life,maxLive:p.maxN,intervalSeconds:p.iv,until:e.time+p.life,activationEventId:e.id});
  }else if(e.kind==='skeleton-hit'){
   const c=active.get(27025);if(!c)continue;const a=summons.get(e.summonId),p=c.params;
   if(e.confirmedAttack===false||e.target?.alive===false){note(c,e,'excluded','skeleton hit','Not a confirmed live-target summon attack.');continue;}
   if(!a||a.activationEventId!==e.activationEventId||e.confirmedAttack!==true||!e.target||!e.basis?.confirmed||
    e.lastAttackAt===undefined||e.lastAttackAt<a.born||e.lastAttackAt>e.time){note(c,e,'unknown','skeleton hit','Exact summon activation, confirmed attack, prior timing and basis required.');continue;}
   if(e.time>a.until){note(c,e,'excluded','skeleton hit','Summon expired.');continue;}
   if(e.time===a.until){note(c,e,'unknown','skeleton hit','Exact expiry attack ordering unresolved.');continue;}
   if(e.time-e.lastAttackAt+EPS<p.iv||a.lastAttack!==undefined&&e.time-a.lastAttack+EPS<p.iv){note(c,e,'excluded','skeleton hit','Documented attack interval not reached.');continue;}
   a.lastAttack=e.time;
   // Range is not documented; target is a supplied actual/scenario-confirmed attack.
   damage(c,e,e.target.id,e.basis.amount,p.mult,null,'亡者召喚 confirmed attack (range unknown)',e.basis.basis);
  }else if(e.kind==='hurt'){
   for(const id of [27125,27224] as const){
    const c=active.get(id);if(!c)continue;const p=c.params;
    if(e.confirmedHit===false){note(c,e,'excluded','hurt','Not a confirmed hit.');continue;}
    if(e.confirmedHit!==true||e.confirmedHpLoss===undefined||e.confirmedHpLoss===0){note(c,e,'unknown','hurt','Actual positive HP loss/hit required; shield-only trigger eligibility unresolved.');continue;}
    if(!ready(c,e))continue;
    if(id===27125){
     if(e.roll===undefined){note(c,e,'unknown','flame','Explicit roll required.');continue;}
     if(e.roll>=p.chance){note(c,e,'excluded','flame','Supplied roll failed.');continue;}
     lastProc.set(id,e.time);
     if(!e.flameBasis?.confirmed||e.targets===undefined){note(c,e,'unknown','flame','Exact HP owner/max HP and live player-origin targets required.');continue;}
     const targets=e.targets.filter(t=>t.alive&&t.distance<=p.r+EPS);
     if(e.flameBasis.owner==='target'&&targets.some(t=>t.id!==e.flameBasis?.targetId))note(c,e,'unknown','flame','Target-specific HP only covers the exact supplied source target.');
     for(const t of targets)if(e.flameBasis.owner==='player'||e.flameBasis.targetId===t.id)damage(c,e,t.id,e.flameBasis.amount,p.hpPct,p.r,'無頭烈焰',e.flameBasis.owner+'-max-hp');
     if(!targets.length)note(c,e,'modeled','flame','No eligible live supplied targets.');
    }else{
     if(e.existingShield!==false||!e.shieldId||shields.has(e.shieldId)||e.maxHp===undefined){note(c,e,'unknown','shield','Existing shield/refresh, unique shield identity or player max HP unresolved.');continue;}
     lastProc.set(id,e.time);
     shields.set(e.shieldId,{activationEventId:e.id,time:e.time,broken:false});
     emit(c,e,'modeled',{kind:'shield',mechanic:'卡德斯之盾',id:e.shieldId,capacity:e.maxHp*p.shield,maxHp:e.maxHp,rate:p.shield,activationEventId:e.id});
    }
   }
  }else if(e.kind==='shield-break'){
   const c=active.get(27224);if(!c)continue;const a=shields.get(e.shieldId),p=c.params;
   if(e.confirmedBreak===false||a?.broken){note(c,e,'excluded','shield break','Not broken or already processed.');continue;}
   if(!a||a.activationEventId!==e.activationEventId||e.confirmedBreak!==true||e.time===a.time){note(c,e,'unknown','shield break','Exact shield and confirmed break (same-time ordering unknown) required.');continue;}
   a.broken=true;
   if(!e.basis?.confirmed||e.targets===undefined){note(c,e,'unknown','shield burst','Confirmed break but exact multiplier basis or player-origin target list missing.');continue;}
   const targets=e.targets.filter(t=>t.alive&&t.distance<=p.r+EPS);
   for(const t of targets)damage(c,e,t.id,e.basis.amount,p.mult,p.r,'卡德斯之盾 break',e.basis.basis);
   if(!targets.length)note(c,e,'modeled','shield burst','No eligible supplied live targets.');
  }else if(e.kind==='poison-hit'){
   const c=active.get(27209);if(!c)continue;const p=c.params;
   if(e.confirmedHit===false){note(c,e,'excluded','poison stack','Not a confirmed hit.');continue;}
   if(!e.targetId||e.confirmedHit!==true||e.stackStateConfirmed!==true||e.activeStacksBefore===undefined||e.activeStacksBefore>p.stacks){note(c,e,'unknown','poison stack','Exact eligible hit and current target-specific stack count required.');continue;}
   if(e.activeStacksBefore===p.stacks){note(c,e,'unknown','poison stack','At cap: refresh/expiry policy unresolved; no new stack inferred.');continue;}
   emit(c,e,'modeled',{kind:'stack',mechanic:'女王之針',targetId:e.targetId,before:e.activeStacksBefore,after:e.activeStacksBefore+1,documentedDurationSeconds:p.secs,expiresAt:null});
  }else if(e.kind==='poison-tick'){
   const c=active.get(27209);if(!c)continue;const p=c.params;
   if(e.confirmedTick===false||e.activeStacks===0&&e.stackStateConfirmed===true){note(c,e,'excluded','poison tick','No confirmed active tick or stacks.');continue;}
   if(!e.targetId||e.confirmedTick!==true||e.stackStateConfirmed!==true||e.activeStacks===undefined||e.activeStacks>p.stacks||!e.basis?.confirmed){note(c,e,'unknown','poison tick','Explicit active target-specific stack count, tick and exact damage basis required.');continue;}
   const previous=lastPoisonTick.get(e.targetId);
   if(previous!==undefined&&e.time-previous+EPS<1){note(c,e,'unknown','poison tick','Prior target tick conflicts with documented per-second cadence; independent stack timing unresolved.');continue;}
   lastPoisonTick.set(e.targetId,e.time);
   damage(c,e,e.targetId,e.basis.amount,p.mult*e.activeStacks,null,'女王之針 confirmed per-second tick',e.basis.basis);
  }else if(e.kind==='armor-hit'){
   const c=active.get(27298);if(!c)continue;const p=c.params;
   if(e.confirmedHit===false){note(c,e,'excluded','armor hit','Not a confirmed hit.');continue;}
   if(e.confirmedHit!==true||!e.targetId||e.counterBefore===undefined||e.counterBefore>=p.n){note(c,e,'unknown','armor hit','Exact eligible hit and pre-counter within registered range required.');continue;}
   const triggers=e.counterBefore+1===p.n;
   emit(c,e,'modeled',{kind:'counter',mechanic:'岩甲重擊',before:e.counterBefore,after:triggers?0:e.counterBefore+1,required:p.n,triggers});
   if(!triggers)continue;
   if(e.armorPoints===undefined||!e.basis?.confirmed||e.basis.basis!=='triggering-hit'){note(c,e,'unknown','armor hit','Explicit armor points, triggering-hit basis and confirmation required.');continue;}
   damage(c,e,e.targetId,e.basis.amount,p.mult*(1+e.armorPoints/100*p.armorCoefficient),null,'岩甲重擊 displayed coefficient',e.basis.basis);
  }
 }
 return immutableJson({schema:EFFECT_V3_BOUNDLESS_STATUS_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations:limits});
}
