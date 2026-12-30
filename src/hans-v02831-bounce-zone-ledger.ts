import {TALENT_EVENT_SOURCE,resolveTalentBounce,resolveTalentField,type ChildEvent,type FieldTick} from './historical-talent-event-reference.ts';
import {decodeCareer,talentList,type TalentCatalog} from './talents.ts';
import {THIEF_AMBUSH_02831} from './hans-private-v02831-ambush-reference.ts';
import {immutableJson} from './version-core.ts';
const source=TALENT_EVENT_SOURCE;
type Source=typeof source;
type Rule={job:string;skill:string;kind:'chain'|'field';classRaid:number;classExp:number;skillRaid:number;skillExp:number;eliteSkill:number;area:boolean;lineageAreaBoss:boolean};
export const HISTORICAL_BOUNCE_ZONE_RULES:Readonly<Record<string,Rule>>=immutableJson({
 'guillotine_cross.0.s2af':{job:'guillotine_cross',skill:'cross_ripper_slasher',kind:'chain',classRaid:1.34,classExp:1.34,skillRaid:1.09,skillExp:1.07,eliteSkill:3.92,area:true,lineageAreaBoss:true},
 'blacksmith.0.s2af':{job:'blacksmith',skill:'axe_boomerang',kind:'chain',classRaid:1.8,classExp:1.41,skillRaid:2,skillExp:1.41,eliteSkill:1,area:false,lineageAreaBoss:false},
 'wizard.0.s2af':{job:'wizard',skill:'fire_pillar',kind:'field',classRaid:1.23,classExp:1.23,skillRaid:1,skillExp:1,eliteSkill:1,area:true,lineageAreaBoss:false},
 'ranger.1.s1af':{job:'ranger',skill:'cluster_bomb',kind:'field',classRaid:1.18,classExp:1,skillRaid:1.38,skillExp:1.22,eliteSkill:1,area:true,lineageAreaBoss:false},
 'rune_knight.0.s1af':{job:'rune_knight',skill:'ignition_break',kind:'field',classRaid:1.5,classExp:1.09,skillRaid:1.55,skillExp:1.26,eliteSkill:1,area:true,lineageAreaBoss:true},
});
type Hit=Parameters<typeof resolveTalentBounce>[1];
type Bounce=Parameters<typeof resolveTalentBounce>[2]['query'];
type Tick=Omit<FieldTick,'settlements'>;
type Context=Readonly<{
 targetId:string;time:number;alive:true;ordinaryUnmerged:true;notHiddenOrRemoved:true;
 boss:boolean;elite:boolean;undead:boolean;guardFraction:number|null;markBonus:number|null;poisonActive:boolean;zenyMarkActive:boolean;petrified:boolean;frozenActive:boolean;
 // Old effective runtime stats at this child event. Global stats do not include job factors.
 classBalance:number;advancedSkillFactor:number;damageMult:number;damageBuff:number;moraleBuff:number;blessingBuff:number;lowHp:boolean;lowHpDamage:number;
 bossUndeadMult:number;bossEliteMult:number;poisonVuln:number;petrifyVuln:number;
 critChance:number;critBuff:number;critMult:number;trueSight:number;otherOverflow:number;oldSkillOverflowConfirmed:true;
 stillTime:number;stillDmg:number;wallRage:number;lastBreath:number;areaSkillDmgExt:number;jobDmgExt:number;ambushBuff:number;
 otherNonCardHooksNeutralConfirmed:true;otherCardDamageFactor:number;otherCardDamageFactorConfirmed:true;card4678AppliedToChild:false;
 rolls:{kind:'midpoint-model'}|{kind:'explicit-model';damageRoll:number;critRoll:number};
}>;
type Case=Readonly<{nodeId:string;parent:Hit;completeParentDamageConfirmed:true;contexts:readonly Context[]} &
  ({kind:'chain';query:Bounce;targetAliveAtExecution:boolean}|{kind:'field';areaMultiplier:number;ticks:readonly Tick[]})>;
type Input=Readonly<{source:Source;catalog:TalentCatalog|null;job:string;packedTalent:string;mode:'raid'|'expedition';duration:number;
 completeParentStreamConfirmed:boolean;cases:readonly Case[]}>;
const num=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e30;
const bool=(n:unknown):n is boolean=>typeof n==='boolean';
const token=(n:unknown):n is string=>typeof n==='string'&&!!n.trim()&&n===n.trim();
const roll=(n:unknown)=>num(n)&&n<1;
const matchTime=(a:number,b:number)=>Math.abs(a-b)<=1e-9;
const numbers=['classBalance','advancedSkillFactor','damageMult','damageBuff','moraleBuff','blessingBuff','lowHpDamage','bossUndeadMult','bossEliteMult','poisonVuln','petrifyVuln','critChance','critBuff','critMult','trueSight','otherOverflow','stillTime','stillDmg','wallRage','lastBreath','areaSkillDmgExt','jobDmgExt','ambushBuff','otherCardDamageFactor'] as const;
const booleans=['boss','elite','undead','poisonActive','zenyMarkActive','petrified','frozenActive','lowHp'] as const;
type Calculated=Readonly<{modelDamage:number;childCritical:boolean;rollKind:'midpoint-model'|'explicit-model';trace:Readonly<Record<string,number>>}>;
function settle(child:ChildEvent,c:Context,r:Rule,mode:Input['mode']):Calculated|null{
 if(!c||c.targetId!==child.targetId||!matchTime(c.time,child.time)||c.alive!==true||c.ordinaryUnmerged!==true||c.notHiddenOrRemoved!==true||
  !numbers.every(k=>num(c[k]))||!booleans.every(k=>bool(c[k]))||c.classBalance<1||c.classBalance>2.5||c.advancedSkillFactor<1||
  !(c.guardFraction===null||num(c.guardFraction)&&c.guardFraction<=1)||!(c.markBonus===null||num(c.markBonus))||
  c.oldSkillOverflowConfirmed!==true||c.otherNonCardHooksNeutralConfirmed!==true||c.otherCardDamageFactorConfirmed!==true||c.card4678AppliedToChild!==false||
  !c.rolls||!['midpoint-model','explicit-model'].includes(c.rolls.kind))return null;
 const damageRoll=c.rolls.kind==='midpoint-model'?.5:c.rolls.damageRoll,critRoll=c.rolls.kind==='midpoint-model'?.5:c.rolls.critRoll;
 if(!roll(damageRoll)||!roll(critRoll))return null;
 const classBase=mode==='raid'?r.classRaid:r.classExp,skillBase=mode==='raid'?r.skillRaid:r.skillExp;
 const eliteSkill=c.boss||c.elite?r.eliteSkill:1;
 const globalFactor=classBase*c.classBalance*c.damageMult*(1+c.damageBuff)*(1+c.moraleBuff)*(1+c.blessingBuff)*(c.lowHp&&c.lowHpDamage>0?1+c.lowHpDamage:1);
 const jobSkillFactor=skillBase*c.advancedSkillFactor*eliteSkill;
 const randomFactor=.9+damageRoll*.2;
 const guardFactor=c.guardFraction===null?1:1-c.guardFraction,markFactor=c.markBonus===null?1:1+c.markBonus,poisonFactor=c.poisonActive?1+c.poisonVuln:1;
 const zenyFactor=c.boss&&c.zenyMarkActive?1.3:1,bossUndead=c.boss||c.undead?c.bossUndeadMult:1,bossElite=c.boss||c.elite?c.bossEliteMult:1;
 const petrifyFactor=c.petrified&&c.frozenActive?1+c.petrifyVuln:1;
 // Derived payload is src + part only: no inherited skill-local crit bonus/damage, power, frozen bonus or undead bonus.
 const chance=c.critChance+c.critBuff,childCritical=critRoll<chance,critOverflow=5*Math.max(0,chance-1);
 const critFactor=childCritical?c.critMult+c.trueSight+critOverflow+c.otherOverflow:1+c.otherOverflow;
 const stillFactor=c.stillDmg>0&&c.stillTime>.5?1+c.stillDmg:1;
 const wallLast=(1+c.wallRage)*(1+c.lastBreath),areaBoss=r.lineageAreaBoss&&c.boss?1.4:1,area=r.area?1+c.areaSkillDmgExt:1;
 const multiplier=globalFactor*jobSkillFactor*randomFactor*guardFactor*markFactor*poisonFactor*zenyFactor*bossUndead*bossElite*petrifyFactor*critFactor*stillFactor*
  wallLast*areaBoss*area*c.jobDmgExt*(1+c.ambushBuff)*c.otherCardDamageFactor;
 const modelDamage=Math.max(1,Math.round(child.rawInput*multiplier));
 if(!Number.isSafeInteger(modelDamage)||!Number.isFinite(multiplier))return null;
 return {modelDamage,childCritical,rollKind:c.rolls.kind,trace:{classBase,skillBase,eliteSkill,globalFactor,jobSkillFactor,damageRoll,critRoll,randomFactor,
  guardFactor,markFactor,poisonFactor,zenyFactor,bossUndead,bossElite,petrifyFactor,chance,critOverflow,otherOverflow:c.otherOverflow,critFactor,stillFactor,wallLast,areaBoss,area,jobDmgExt:c.jobDmgExt,ambushBuff:c.ambushBuff,otherCardDamageFactor:c.otherCardDamageFactor,multiplier}};
}
type Event=Readonly<{id:string;effectId:string;parentId:string;skillId:string;part:string;targetId:string;time:number;rawOperand:number;modelDamage:number|null;childCritical:boolean|null;
 childSettlement:Calculated|null;actualDamage:null;countsTowardDps:false}>;
const sourceMatches=(s:Source)=>s?.version===source.version&&s.skillSha===source.skillSha&&s.mainSha===source.mainSha;
/** Independent deterministic historical model. The existing event resolver
 * owns geometry and delay; this module only settles explicit eligible events.
 * Missing child context or pending in-window ticks prevent complete totals. */
export function calculateHistoricalBounceZoneLedger(input:Input){
 const common={source,scope:'0.28.31 explicit historical model projection (not actual damage or current JERRY/HANS)',actualDamage:null,actualDps:null,countsTowardDps:false as const};
 const invalid=(reason:string)=>immutableJson({...common,status:'unknown' as const,reason,events:[] as Event[],rows:[],modelTotal:null,modelDps:null,knownModelSubtotal:0});
 try{
  if(!sourceMatches(input.source)||!num(input.duration)||input.duration<=0||input.duration>120||!bool(input.completeParentStreamConfirmed)||
   !['raid','expedition'].includes(input.mode)||!Array.isArray(input.cases)||input.cases.length>20000||!input.catalog||
   input.catalog.server!=='hans'||input.catalog.sourceCommit!==THIEF_AMBUSH_02831.talentCommit||input.catalog.sha256!==THIEF_AMBUSH_02831.talentSha)
   return invalid('Exact historical source and model window required');
  const decoded=decodeCareer(input.catalog,input.packedTalent);
  if(decoded.error||!decoded.career||decoded.career.active!==input.job)return invalid('Exact active learned job not confirmed');
  const job=input.catalog.jobs.find(x=>x.job===input.job);
  if(!job)return invalid('Job not confirmed');
  const nodes=talentList(job);
  const parentIds=new Set<string>(),events:Event[]=[],issues:{nodeId:string;reason:string}[]=[],rowsKeys=new Map<string,Rule>();
  const previousFieldAt=new Map<string,number>();
  let prev=-Infinity;
  for(const entry of input.cases){
   const r=HISTORICAL_BOUNCE_ZONE_RULES[entry.nodeId],p=entry.parent;
   if(!Object.hasOwn(HISTORICAL_BOUNCE_ZONE_RULES,entry.nodeId)||r.job!==input.job||r.kind!==entry.kind||r.skill!==p?.src||
    !nodes.some(x=>x.id===entry.nodeId&&x.maxRank===1)||decoded.career.builds[input.job]?.[entry.nodeId]!==1||
    entry.completeParentDamageConfirmed!==true||!token(p.id)||parentIds.has(p.id)||!num(p.time)||p.time<prev||p.time>input.duration||
    !Number.isSafeInteger(p.loggedRawDamage)||p.loggedRawDamage<0||!Array.isArray(entry.contexts))return invalid('Invalid, unselected, mixed or repeated parent');
   parentIds.add(p.id);prev=p.time;rowsKeys.set(entry.nodeId,r);
   // Positive native parent only. Existing resolver excludes all tagged derived child sources.
   if(p.loggedRawDamage===0||p.part!==null){if(entry.contexts.length)return invalid('Ineligible parent with child contexts');continue;}
   const selection={source,nodeId:entry.nodeId,rank:1,selectedConfirmed:true} as const;
   let children:readonly ChildEvent[]=[];
   if(entry.kind==='chain'){
    if(!bool(entry.targetAliveAtExecution))return invalid('Execution survival not specified');
    const out=resolveTalentBounce(selection,p,{query:entry.query,targetAliveAtExecution:entry.targetAliveAtExecution});
    if(out.status==='unknown'){issues.push({nodeId:entry.nodeId,reason:out.reason});continue;}
    children=out.events.filter(e=>e.time<=input.duration);
   }else{
    const previous=previousFieldAt.get(r.skill)??null,eligible=previous===null||p.time-previous>=.6-1e-9;
    if(entry.ticks.some((t:Tick)=>'settlements' in t||t.query.at>input.duration))return invalid('Invalid field tick receipt or beyond model window');
    const out=resolveTalentField(selection,p,{areaMultiplier:entry.areaMultiplier,previousFieldAt:previous,ticks:entry.ticks});
    if(out.status==='unknown'){issues.push({nodeId:entry.nodeId,reason:out.reason});if(eligible)previousFieldAt.set(r.skill,p.time);continue;}
    if(eligible)previousFieldAt.set(r.skill,p.time);
    if(out.pendingTicks.some(t=>p.time+t<=input.duration))issues.push({nodeId:entry.nodeId,reason:'Missing in-window field target queries'});
    children=out.events;
   }
   const contextKeys=new Set<string>();
   for(const c of entry.contexts){
    const key=JSON.stringify([c.targetId,c.time]);
    if(contextKeys.has(key)||children.filter(e=>e.targetId===c.targetId&&matchTime(e.time,c.time)).length!==1)return invalid('Extra, duplicate or ambiguous child context');
    contextKeys.add(key);
   }
   for(const child of children){
    const matching=entry.contexts.filter((c:Context)=>c.targetId===child.targetId&&matchTime(c.time,child.time));
    if(matching.length>1)return invalid('Ambiguous child context');
    const s=matching.length===1?settle(child,matching[0],r,input.mode):null;
    if(!s)issues.push({nodeId:entry.nodeId,reason:'Child target/roll/stat/hook context unresolved'});
    events.push({id:JSON.stringify([entry.nodeId,child.id]),effectId:'talent:'+entry.nodeId,parentId:p.id,skillId:p.src,part:child.part,targetId:child.targetId,time:child.time,
     rawOperand:child.rawInput,modelDamage:s?.modelDamage??null,childCritical:s?.childCritical??null,childSettlement:s,actualDamage:null,countsTowardDps:false});
   }
  }
  if(new Set(events.map(e=>e.id)).size!==events.length)return invalid('Repeated generated event');
  const rows=[...rowsKeys].map(([nodeId,rule])=>{
   const child=events.filter(e=>e.effectId==='talent:'+nodeId),known=child.filter(e=>e.modelDamage!==null),rawTotal=child.reduce((sum,e)=>sum+e.rawOperand,0),subtotal=known.reduce((sum,e)=>sum+e.modelDamage!,0);
   const complete=input.completeParentStreamConfirmed&&!issues.some(i=>i.nodeId===nodeId);
   return {nodeId,skillId:rule.skill,effectId:'talent:'+nodeId,part:rule.kind==='chain'?'Rebote':'Zona',knownModelSubtotal:subtotal,rawTotal,hits:child.length,
    firstCandidateTime:child.length?Math.min(...child.map(e=>e.time)):null,modelTotal:complete?subtotal:null,modelDps:complete?subtotal/input.duration:null,
    highestModelHit:complete&&known.length?Math.max(...known.map(e=>e.modelDamage!)):null,actualDamage:null,actualDps:null,sharePercent:null,complete};
  });
  const knownModelSubtotal=rows.reduce((sum,r)=>sum+r.knownModelSubtotal,0),complete=input.completeParentStreamConfirmed&&issues.length===0;
  if(!Number.isSafeInteger(knownModelSubtotal))return invalid('Model total overflow');
  return immutableJson({...common,status:complete?'calculated-model' as const:'partial-model' as const,reason:'Explicit old independent model settlement; not actual damage, no merged DPS',issues,events,rows,
   knownModelSubtotal,modelTotal:complete?knownModelSubtotal:null,modelDps:complete?knownModelSubtotal/input.duration:null});
 }catch{return invalid('Incomplete or invalid historical event inputs');}
}
