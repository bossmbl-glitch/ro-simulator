import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
import {latestAbilityDisplay} from './latest-card-ability.ts';
const schemas={4123:'cd move mult r spdK spdMax splash',4131:'n',4134:'cd chance heal ls n pct range',4137:'dmg secs',4143:'cd heal hp red secs',4144:'inv mult r',4145:'cut every',4197:'cd inv',4490:'bounce cd dmg pct range secs setBounce setDmg shots'} as const;
type Id=keyof typeof schemas;
type Base={id:Id;rank:number;singleCardConfirmed:true;ordinaryModeConfirmed:true;eventConfirmed:true};
type Targets={targetIds:readonly string[];targetsConfirmed:true};
type Basis={basisConfirmed:true;basis:number};
export type LatestExplicitCardEvent=Base&(
 {id:4131;castOrdinalSinceReset:number;countConfirmed:true}|
 {id:4137;sinceEligibleKillSeconds:number;eligibleKillConfirmed:true;orderingConfirmed:true}|
 {id:4143;thresholdTriggeredConfirmed:true;cooldownEligibleConfirmed:true;hpRatio:number;maxHp:number}|
 {id:4145;nextCastEligibleConfirmed:true;cooldownBasisConfirmed:true;cooldownSeconds:number}|
 {id:4197;lethalDamageConfirmed:true;cooldownEligibleConfirmed:true;priorityConfirmed:true}|
 ({id:4144;firstReviveConfirmed:true}&Targets&Basis)|
 ({id:4134;basicHitConfirmed:true;cooldownEligibleConfirmed:true;roll:number;maxHp:number}&Targets&Basis)|
 ({id:4123;readyConfirmed:true;directBasis:number;splashBasis:number;splashBasisConfirmed:true}&Targets&Basis)|
 ({id:4490;dodgeWindowConfirmed:true;sinceDodgeSeconds:number;hitOrdinal:number;setInactiveConfirmed:true}&Targets&Basis));
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const integer=(x:unknown):x is number=>finite(x)&&Number.isSafeInteger(x);
const unknown=(reason:string)=>({status:'unknown' as const,reason,actualDamage:null,dps:null});
const excluded=(reason:string)=>({status:'excluded' as const,reason,actualDamage:null,dps:null});
function validTargets(x:Targets){return x.targetsConfirmed===true&&Array.isArray(x.targetIds)&&x.targetIds.every(id=>typeof id==='string'&&!!id.trim())&&new Set(x.targetIds).size===x.targetIds.length;}
function damage(targets:readonly string[],value:number){return targets.map(targetId=>({targetId,amount:value}));}
type ExplicitRow={params:Record<string,number>;description:string};
function readLatestExplicitRows(bundle:ReleaseBundle,id:Id):readonly ExplicitRow[]|null {
 const raw=bundle['src/data/hans-card-abilities.json'],catalog=bundle['public/data/catalog.json'];
 if(!object(raw)||!object(catalog)||!Array.isArray(catalog.cards))return null;
 const entry=raw[id],schema=schemas[id];
 if(catalog.cards.filter(x=>object(x)&&x.id===id&&!x.raidVariant).length!==1||!object(entry)||!Array.isArray(entry.levels)||entry.levels.length!==22)return null;
 const levels=entry.levels.map((p,index)=>{
  const text=latestAbilityDisplay(bundle,id,index+1);
  if(text.status!=='known'||!object(p)||Object.keys(p).sort().join(' ')!==schema||!Object.values(p).every(finite))return null;
  return {params:structuredClone(p) as Record<string,number>,description:text.description};
 });
 return levels.some(x=>x===null)?null:levels as ExplicitRow[];
}
/** Read one source-bound registered rank, not all cards. Worker receives only
 * this serializable row through the role binder, never a whole pack. */
export function prepareLatestExplicitCardRow(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,id:Id,rank:number){
 if(!isJerryReferenceCheckpoint(snapshot)||!integer(rank)||rank<1||rank>22)return null;
 return readLatestExplicitRows(bundle,id)?.[rank-1]??null;
}
export type Explicit4134Operands=Extract<LatestExplicitCardEvent,{id:4134}>;
/** Same single verified bat event arithmetic as the original evaluator.
 * Does not generate a proc, bounce path, healing/HP progression or cooldown. */
export function evaluateLatest4134(params:Readonly<Record<string,number>>,input:Explicit4134Operands){
 const p=params;
 if(Object.keys(p).sort().join(' ')!==schemas[4134]||!Object.values(p).every(finite)||p.chance>1||!integer(p.n)||p.n<=0||
  input.singleCardConfirmed!==true||input.ordinaryModeConfirmed!==true||input.eventConfirmed!==true||!integer(input.rank)||input.rank<1||input.rank>22||
  input.basicHitConfirmed!==true||input.cooldownEligibleConfirmed!==true||input.basisConfirmed!==true||!finite(input.basis)||!finite(input.roll)||input.roll>=1||!finite(input.maxHp)||input.maxHp<=0||!validTargets(input)||input.targetIds.length>p.n)return unknown('需確認普攻、冷卻、機率樣本、實際彈跳、最大HP與傷害基準');
 if(input.roll>=p.chance)return excluded('未觸發蝙蝠群');
 const events=damage(input.targetIds,input.basis*p.pct),healGrantPerTarget=input.maxHp*p.heal;
 if(!events.every(e=>finite(e.amount))||!finite(healGrantPerTarget))return unknown('結果無法可靠計算');
 return {status:'reference' as const,result:{events,documentedTargets:p.n,healGrantPerTarget,passiveLifesteal:p.ls}};
}
export type Explicit4490Operands=Extract<LatestExplicitCardEvent,{id:4490}>;
/** Exact no-set foxfire bounce calculation, conditional on an explicitly
 * confirmed dodge window and the actual hit ordinal; no inferred dodge. */
export function evaluateLatest4490(params:Readonly<Record<string,number>>,input:Explicit4490Operands){
 const p=params;
 if(Object.keys(p).sort().join(' ')!==schemas[4490]||!Object.values(p).every(finite)||!integer(p.shots)||p.shots<=0||!integer(p.bounce)||p.bounce<=0||
  input.singleCardConfirmed!==true||input.ordinaryModeConfirmed!==true||input.eventConfirmed!==true||!integer(input.rank)||input.rank<1||input.rank>22||
  input.dodgeWindowConfirmed!==true||input.setInactiveConfirmed!==true||!integer(input.hitOrdinal)||input.hitOrdinal<1||input.hitOrdinal>p.shots||!finite(input.sinceDodgeSeconds)||input.sinceDodgeSeconds===0||input.sinceDodgeSeconds>=p.secs||input.basisConfirmed!==true||!finite(input.basis)||!validTargets(input)||input.targetIds.length>p.bounce)return unknown('需確認閃避窗、已確認命中序號與目標、無套裝加成；同刻及過期後剩餘狐火待核');
 const events=damage(input.targetIds,input.basis*p.pct);
 if(!events.every(e=>finite(e.amount)))return unknown('結果無法可靠計算');
 return {status:'reference' as const,result:{damageBonus:p.dmg,windowSeconds:p.secs,documentedCooldown:p.cd,events,hitOrdinal:input.hitOrdinal,maxShots:p.shots}};
}
/** Single explicit events only. Observed cooldown/readiness/target and damage-basis inputs are required rather than inferred. No automatic event scheduling or DPS. */
export function prepareLatestExplicitCardEvents(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle){
 if(!isJerryReferenceCheckpoint(snapshot))return null;
 const rows=new Map<number,readonly ExplicitRow[]>();
 for(const id of Object.keys(schemas).map(Number) as Id[]){
  const levels=readLatestExplicitRows(bundle,id);
  if(!levels)return null;
  rows.set(id,levels);
 }
 function evaluate(input:LatestExplicitCardEvent){
  if(!input||input.singleCardConfirmed!==true||input.eventConfirmed!==true||input.ordinaryModeConfirmed!==true||!integer(input.rank)||input.rank<1||input.rank>22)return unknown('需確認單張卡、一般戰鬥事件與精確階級');
  const row=rows.get(input.id)?.[input.rank-1];if(!row)return unknown('卡片未登錄');const p=row.params;
  let result:Record<string,unknown>;
  switch(input.id){
   case 4131:
    if(input.countConfirmed!==true||!integer(input.castOrdinalSinceReset)||input.castOrdinalSinceReset<1||input.castOrdinalSinceReset>p.n)return unknown('確認本輪施法計數；不推定雙重施放是否再次計數');
    result={guaranteedDoubleCast:input.castOrdinalSinceReset===p.n,ordinal:input.castOrdinalSinceReset,count:p.n};break;
   case 4137:
    if(input.eligibleKillConfirmed!==true||input.orderingConfirmed!==true||!finite(input.sinceEligibleKillSeconds)||input.sinceEligibleKillSeconds===0||input.sinceEligibleKillSeconds===p.secs)return unknown('需已確認菁英或頭目擊殺；同時刻及到期邊界待核');
    if(input.sinceEligibleKillSeconds>p.secs)return excluded('已超過增傷期間');
    result={damageBonus:p.dmg,windowSeconds:p.secs};break;
   case 4143:
    if(input.thresholdTriggeredConfirmed!==true||input.cooldownEligibleConfirmed!==true||!finite(input.hpRatio)||input.hpRatio>1||!finite(input.maxHp)||input.maxHp<=0)return unknown('需確認低血觸發與冷卻、當前HP比例及最大HP');
    if(input.hpRatio>=p.hp)return excluded('HP未低於門檻');
    result={incomingReduction:p.red,windowSeconds:p.secs,healGrantPerSecond:input.maxHp*p.heal,documentedCooldown:p.cd};break;
   case 4145:
    if(input.nextCastEligibleConfirmed!==true||input.cooldownBasisConfirmed!==true||!finite(input.cooldownSeconds))return unknown('需確認觸發的下一次技能與其冷卻基準；不推定急速疊加');
    result={cooldownMultiplier:1-p.cut,cooldownAfter:input.cooldownSeconds*(1-p.cut),documentedInterval:p.every};break;
   case 4197:
    if(input.lethalDamageConfirmed!==true||input.cooldownEligibleConfirmed!==true||input.priorityConfirmed!==true)return unknown('需確認致命受擊、冷卻與其他保命優先序');
    result={remainingHp:1,invulnerabilitySeconds:p.inv,documentedCooldown:p.cd};break;
   case 4144:
    if(input.firstReviveConfirmed!==true||input.basisConfirmed!==true||!finite(input.basis)||!validTargets(input))return unknown('需確認首次復活、實際命中目標與傷害基準');
    result={invulnerabilitySeconds:p.inv,documentedRadius:p.r,events:damage(input.targetIds,input.basis*p.mult)};break;
   case 4134:{
    const evaluated=evaluateLatest4134(p,input);
    if(evaluated.status!=='reference')return evaluated;
    result=evaluated.result;break;
   }
   case 4123:
    if(input.readyConfirmed!==true||input.basisConfirmed!==true||input.splashBasisConfirmed!==true||!finite(input.directBasis)||!finite(input.splashBasis)||!validTargets(input))return unknown('移速縮短／下擊就緒及濺射基準須由已確認事件提供');
    result={directAmount:input.directBasis*p.mult,splashEvents:damage(input.targetIds,input.splashBasis*p.splash),documentedCooldown:p.cd,documentedRadius:p.r};break;
   case 4490:{
    const evaluated=evaluateLatest4490(p,input);
    if(evaluated.status!=='reference')return evaluated;
    result=evaluated.result;break;
   }
  }
  const valid=(x:unknown):boolean=>typeof x==='number'?finite(x):Array.isArray(x)?x.every(valid):object(x)?Object.values(x).every(valid):true;
  if(!valid(result))return unknown('結果無法可靠計算');
  return {status:'reference' as const,id:input.id,rank:input.rank,description:row.description,params:structuredClone(p),result,actualDamage:null,dps:null,liveGameVerified:false as const};
 }
 return {evaluate,ids:Object.keys(schemas).map(Number)};
}
