import type {TalentCatalog} from './talents.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
import {selectedTalentEventFacts} from './selected-talent-event-reference.ts';
import {HISTORICAL_BOUNCE_ZONE_RULES,calculateHistoricalBounceZoneLedger} from './hans-v02831-bounce-zone-ledger.ts';
import {TALENT_EVENT_SOURCE,resolveTalentBounce,resolveTalentField} from './historical-talent-event-reference.ts';
type Input=Parameters<typeof calculateHistoricalBounceZoneLedger>[0];
type Case=Input['cases'][number];type Context=Case['contexts'][number];
type ModeledRow={id:string;src:string;time:number;target:string|null;damage:number|null;status:string};
/** Isolated ordinary-hit conditional model: parent is complete only within our
 * explicit simplified replay assumptions, NOT a full observed underlying hit.
 * Child uses same historical job coefficients; actual live hooks are excluded. */
export function projectIndependentBounceZone(i:{catalog:TalentCatalog;packedTalent:string;job:string;skill:string;scene:SharedDummyScene;advanced:boolean;damageBonus:number;bossUndead:number;bossElite:number;ledger:readonly ModeledRow[]}){
 if(i.advanced||![i.damageBonus,i.bossUndead,i.bossElite].every(n=>Number.isFinite(n)&&n>=0)||!i.ledger.length||i.ledger.some(r=>r.src!==i.skill||r.damage===null||!Number.isSafeInteger(r.damage)||r.time<0||r.time>i.scene.duration)||new Set(i.ledger.map(e=>e.id)).size!==i.ledger.length)return null;
 const node=selectedTalentEventFacts(i.catalog,i.job,i.packedTalent,i.skill).find(t=>Object.hasOwn(HISTORICAL_BOUNCE_ZONE_RULES,t.nodeId));
 if(!node)return null;const rule=HISTORICAL_BOUNCE_ZONE_RULES[node.nodeId];if(rule.job!==i.job||rule.skill!==i.skill||node.rank!==1)return null;
 const positions=Array.from({length:i.scene.targetCount},(_,n)=>({id:'target:'+n,x:n===0?0:i.scene.radius*60*Math.cos(2*Math.PI*(n-1)/Math.max(1,i.scene.targetCount-1)),y:n===0?0:i.scene.radius*60*Math.sin(2*Math.PI*(n-1)/Math.max(1,i.scene.targetCount-1)),radius:0,dead:false,hiddenUntil:0}));
 const selection={source:TALENT_EVENT_SOURCE,nodeId:node.nodeId,rank:1,selectedConfirmed:true} as const;
 const query=(at:number)=>({at,completeAndOrdered:true as const,orderedTargets:positions});
 const context=(targetId:string,time:number):Context=>({
  targetId,time,alive:true,ordinaryUnmerged:true,notHiddenOrRemoved:true,boss:i.scene.primaryBoss&&targetId==='target:0',elite:false,undead:false,
  guardFraction:null,markBonus:null,poisonActive:false,zenyMarkActive:false,petrified:false,frozenActive:false,classBalance:1,advancedSkillFactor:1,damageMult:1+i.damageBonus/100,
  damageBuff:0,moraleBuff:0,blessingBuff:0,lowHp:false,lowHpDamage:0,bossUndeadMult:1+i.bossUndead/100,bossEliteMult:1+i.bossElite/100,poisonVuln:0,petrifyVuln:0,
  critChance:0,critBuff:0,critMult:1,trueSight:0,otherOverflow:0,oldSkillOverflowConfirmed:true,stillTime:0,stillDmg:0,wallRage:0,lastBreath:0,areaSkillDmgExt:0,jobDmgExt:1,ambushBuff:0,
  otherNonCardHooksNeutralConfirmed:true,otherCardDamageFactor:1,otherCardDamageFactorConfirmed:true,card4678AppliedToChild:false,rolls:{kind:'midpoint-model'}
 });
 const cases:Case[]=[];let previousFieldAt:number|null=null;
 for(const row of [...i.ledger].sort((a,b)=>a.time-b.time)){
  if(row.status!=='hit-estimate'||row.damage===null||row.damage<=0)continue;
  const target=positions.find(p=>p.id===row.target);if(!target)return null;
  const parent={id:row.id,src:row.src,part:null,target,time:row.time,loggedRawDamage:row.damage};
  if(rule.kind==='chain'){
   const q=query(row.time),out=resolveTalentBounce(selection,parent,{query:q,targetAliveAtExecution:true});if(out.status==='unknown')return null;
   cases.push({nodeId:node.nodeId,parent,kind:'chain',completeParentDamageConfirmed:true,query:q,targetAliveAtExecution:true,contexts:out.events.filter(e=>e.time<=i.scene.duration).map(e=>context(e.targetId,e.time))});
  }else{
   const eligible=previousFieldAt===null||row.time-previousFieldAt>=.6-1e-9;
   const ticks=eligible?[1,2,3,4].filter(t=>row.time+t<=i.scene.duration).map(tick=>({tick,query:query(row.time+tick)})):[];
   const out=resolveTalentField(selection,parent,{previousFieldAt,areaMultiplier:1,ticks});if(out.status==='unknown')return null;
   if(eligible)previousFieldAt=row.time;
   cases.push({nodeId:node.nodeId,parent,kind:'field',completeParentDamageConfirmed:true,areaMultiplier:1,ticks,contexts:out.events.map(e=>context(e.targetId,e.time))});
  }
 }
 if(!cases.length)return null;
 const result=calculateHistoricalBounceZoneLedger({source:TALENT_EVENT_SOURCE,catalog:i.catalog,job:i.job,packedTalent:i.packedTalent,mode:i.scene.mode,duration:i.scene.duration,completeParentStreamConfirmed:true,cases});
 return result.status==='calculated-model'?{...result,label:rule.kind==='chain'?'彈跳':'區域傷害',ordinaryHitSample:true as const}:null;
}
