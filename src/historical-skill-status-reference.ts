import {HISTORICAL_NATIVE_ROLE_SOURCE as source,scanHistoricalNativeRole} from './historical-role-native-contacts.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {jerryDetectingReference} from './jerry-current-detecting.ts';
import {prepareLatestNullBaseSkills} from './latest-null-base-skill-reference.ts';
import {jerryCurrentExplicitHunterConditions} from './jerry-current-explicit-hunter-conditions.ts';
import {jerryCurrentExplicitMagicConditions} from './jerry-current-explicit-magic-conditions.ts';
import {jerryMetallicCondition} from './jerry-current-metallic-condition.ts';
import type {SkillCatalog} from './skills.ts';
type Rule={owner:string;type:'incoming-mark'|'zeny-mark'|'freeze'|'stun';duration:number;factor?:number;maxTargets?:number;fragment:string;descriptionSource:'hans-registered'|'wiki-review';noBoss?:true;curse?:true};
const rules:Readonly<Record<string,readonly Rule[]>>={
 detecting:[{owner:'hunter',type:'incoming-mark',duration:6,factor:1.2,maxTargets:3,fragment:'6 秒內受到的傷害提高 20%',descriptionSource:'hans-registered'}],
 oratio:[{owner:'arch_bishop',type:'incoming-mark',duration:6,factor:1.2,fragment:'6 秒內受到的傷害 +20%（任何人打都算）',descriptionSource:'hans-registered'}],
 soul_curse:[{owner:'soul_reaper',type:'incoming-mark',duration:6,factor:1.15,fragment:'詛咒最大的一群敵人 6 秒：他們受到的所有傷害 +15%',descriptionSource:'hans-registered',curse:true}],
 acid_terror:[{owner:'alchemist',type:'incoming-mark',duration:5,factor:1.15,maxTargets:1,fragment:'5 秒內受到的傷害提高 15%',descriptionSource:'hans-registered'}],
 acid_demonstration:[{owner:'genetic',type:'incoming-mark',duration:3,factor:1.10,fragment:'受到傷害 +10%（3 秒）',descriptionSource:'hans-registered'}],
 benedictio:[{owner:'priest',type:'incoming-mark',duration:5,factor:1.15,fragment:'5 秒內受到的傷害提高 15%',descriptionSource:'hans-registered'}],
 cross_slash:[{owner:'kagerou_rank3',type:'incoming-mark',duration:5,factor:1.15,maxTargets:1,fragment:'5 秒內受到的傷害 +15%',descriptionSource:'hans-registered'}],
 crimson_marker:[{owner:'rebellion_rank3',type:'incoming-mark',duration:10,factor:1.15,maxTargets:1,fragment:'標記 10 秒：它受到的傷害 +15%',descriptionSource:'hans-registered'}],
 zeny_rain:[{owner:'merchant',type:'zeny-mark',duration:10,fragment:'10 秒內受到的金錢攻擊傷害提高 50%',descriptionSource:'wiki-review'},{owner:'merchant',type:'stun',duration:1.2,fragment:'一般敵人暈眩 1.2 秒',descriptionSource:'wiki-review',noBoss:true}],
 frost_misty:[{owner:'warlock',type:'freeze',duration:1.8,fragment:'冰凍 1.8 秒（首領免疫）',descriptionSource:'hans-registered',noBoss:true}],
 frost_nova:[{owner:'wizard',type:'freeze',duration:2,fragment:'冰凍 2 秒',descriptionSource:'hans-registered'}],
 cold_slower:[{owner:'mechanic',type:'freeze',duration:1.5,fragment:'50% 機率凍結 1.5 秒（首領不會凍）',descriptionSource:'hans-registered',noBoss:true}],
};
export function historicalSkillStatusRules(catalog:SkillCatalog,job:string,skillId:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.version!==source.version||catalog.source.sha256!==source.soulSha)return null;
 const g=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>e.id===skillId&&e.skill?.id===skillId).map(e=>({owner:g.job.id,skill:e.skill!})))??[];
 if(g.length!==1||!Object.hasOwn(rules,skillId))return null;
 const r=rules[skillId];
 if(r.some(x=>x.owner!==g[0].owner||x.descriptionSource!==g[0].skill.descriptionSource||!g[0].skill.description?.includes(x.fragment)))return null;
 if(skillId==='detecting'&&!jerryDetectingReference(catalog,job))return null;
 return r.map(x=>({...x,sourceVersion:source.version,sourceSha:source.soulSha,actualDamage:null as null}));
}
/** Explicit observed application windows only. No skill is automatically
 * released, no target is inferred, no direct damage row created. Combined mark
 * behaviour, refresh and same-time expiry/order require separate evidence. */
type Scan=Parameters<typeof scanHistoricalNativeRole>[0];
type Input=Scan&{duration:number;completeTargetStatusHistoryConfirmed:boolean;otherExternalTargetStatusNeutralConfirmed:boolean;
 targets:readonly {id:string;category:'normal'|'elite'|'boss'}[];
 applications:readonly {id:string;activationId:string;skillId:string;type:Rule['type'];at:number;targetIds:readonly string[];applicationConfirmed:true;evidenceReference:string}[];
 queries:readonly {id:string;skillId:string;targetId:string;at:number;statusBasis:'before-hit-unapplied';evidenceReference:string}[];
};
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function resolveHistoricalSkillStatusWindows(i:Input){
 const scan=scanHistoricalNativeRole(i);
 if(!scan||i.catalog.source.version!==source.version||i.catalog.source.sha256!==source.soulSha||!finite(i.duration)||i.duration<=0||i.duration>120||
  typeof i.completeTargetStatusHistoryConfirmed!=='boolean'||typeof i.otherExternalTargetStatusNeutralConfirmed!=='boolean'||!Array.isArray(i.targets)||!i.targets.length||i.targets.length>12||new Set(i.targets.map(t=>t.id)).size!==i.targets.length||
  i.targets.some(t=>!t.id||!['normal','elite','boss'].includes(t.category))||!Array.isArray(i.applications)||!Array.isArray(i.queries)||i.applications.length+i.queries.length>20000)return null;
 const eligible=new Set(scan.coverage.filter(r=>['observed','selected'].includes(r.learning)).map(r=>r.skillId)),target=new Map(i.targets.map(t=>[t.id,t]));
 const windows:{id:string;activationId:string;skillId:string;type:Rule['type'];targetId:string;start:number;end:number;factor:number|null;curse:boolean;sourceVersion:string;evidenceReference:string}[]=[];
 const ids=new Set<string>(),activationTargets=new Map<string,Set<string>>(),activationSkills=new Map<string,string>();
 for(const a of i.applications as Input['applications']){
  const r=historicalSkillStatusRules(i.catalog,i.job,a.skillId)?.find(x=>x.type===a.type);
  if(!r||!eligible.has(a.skillId)||!a.id||!a.activationId||ids.has(a.id)||!finite(a.at)||a.at>=i.duration||a.applicationConfirmed!==true||!a.evidenceReference?.trim()||!Array.isArray(a.targetIds)||!a.targetIds.length||new Set(a.targetIds).size!==a.targetIds.length)return null;
  if(activationSkills.has(a.activationId)&&activationSkills.get(a.activationId)!==a.skillId)return null;activationSkills.set(a.activationId,a.skillId);
  ids.add(a.id);const k=JSON.stringify([a.activationId,a.skillId,a.type]),seen=activationTargets.get(k)??new Set<string>();
  for(const t of a.targetIds){
   const q=target.get(t);if(!q||seen.has(t)||r.noBoss&&q.category==='boss'||a.skillId==='zeny_rain'&&a.type==='stun'&&q.category!=='normal')return null;
   seen.add(t);windows.push({id:a.id,activationId:a.activationId,skillId:a.skillId,type:a.type,targetId:t,start:a.at,end:a.at+r.duration,factor:r.factor??null,curse:r.curse===true,sourceVersion:source.version,evidenceReference:a.evidenceReference});
  }
  if(r.maxTargets!==undefined&&seen.size>r.maxTargets)return null;
  activationTargets.set(k,seen);
 }
 const results=[];
 for(const q of i.queries as Input['queries']){
  if(!q.id||ids.has(q.id)||!eligible.has(q.skillId)||!target.has(q.targetId)||!finite(q.at)||q.at>=i.duration||q.statusBasis!=='before-hit-unapplied'||!q.evidenceReference?.trim())return null;
  ids.add(q.id);
  const related=windows.filter(w=>w.targetId===q.targetId),active=related.filter(w=>w.start<q.at&&q.at<w.end),boundary=related.filter(w=>q.at===w.start||q.at===w.end);
  const mark=active.filter(w=>w.type==='incoming-mark'),zeny=active.filter(w=>w.type==='zeny-mark');
  const unsettled=!i.completeTargetStatusHistoryConfirmed||!i.otherExternalTargetStatusNeutralConfirmed||boundary.length>0;
  const incomingMarkFactor=unsettled||mark.length>1?null:mark[0]?.factor??1;
  const zenyMarked=unsettled||zeny.length>1?null:zeny.length===1;
  const category=target.get(q.targetId)!.category;
  const zenyFactor=unsettled||zeny.length>1||zeny.length&&category==='elite'?null:zeny.length?(category==='boss'?1.3:q.skillId==='mammonite'?1.5:1):1;
  const frozen=unsettled?null:active.some(w=>w.type==='freeze'),stunned=unsettled?null:active.some(w=>w.type==='stun'),cursed=unsettled?null:active.some(w=>w.curse);
  const conditional=q.skillId==='aimed_bolt'&&stunned!==null?jerryCurrentExplicitHunterConditions(i.catalog,i.job,q.skillId,{stunned})?.multiplier??null:
    q.skillId==='metallic_sound'&&stunned!==null?jerryMetallicCondition(i.catalog,i.job,stunned)?.multiplier??null:
    q.skillId==='jack_frost'&&frozen!==null?jerryCurrentExplicitMagicConditions(i.catalog,i.job,q.skillId,{frozen})?.factors[0]?.multiplier??null:
    ['espa','curse_explosion'].includes(q.skillId)&&cursed!==null?jerryCurrentExplicitMagicConditions(i.catalog,i.job,q.skillId,{cursed})?.factors[0]?.multiplier??null:null;
  results.push({...q,incomingMarkFactor,markPct:incomingMarkFactor===null?null:Math.round((incomingMarkFactor-1)*1000000)/10000,zenyMarked,zenyFactor,stunned,frozen,cursed,skillConditionalFactor:conditional,activeSourceIds:[...new Set(active.map(w=>w.id))],unresolved:unsettled?'Incomplete target status history or same-time boundary order':mark.length>1||zeny.length>1?'Overlapping mark composition/refresh requires separate source evidence':null,actualDamage:null,combinedMultiplier:null});
 }
 return {source,windows,results,basis:'unapplied-status-reference-only' as const,operandContract:'Pass the raw markPct/zenyMarked/stunned/cursed to the matching historical scheduler once; never multiply an already settled native hit.',completeConfiguration:false as const,damageApplied:false as const};
}
/** The frozen 0.38 pack embeds archived 0.28.31 skills. Keep it strictly a
 * reference, never a 0.38 runtime status implementation. */
export function frozenStatusDescriptionReference(snapshot:Parameters<typeof prepareLatestNullBaseSkills>[0],profession:Parameters<typeof prepareLatestNullBaseSkills>[1]){
 const r=prepareLatestNullBaseSkills(snapshot,profession);if(!r)return null;
 return {checkpointVersion:snapshot.version,skillSourceVersion:source.version,skillSourceSha:source.soulSha,referenceOnly:true as const,runtimeVerified:false as const,
  rules:r.ids.map(id=>r.describe(id)).filter(x=>x&&['support','mixed-relative'].includes(x.kind))};
}
