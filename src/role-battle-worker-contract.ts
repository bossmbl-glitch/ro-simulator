import type {SharedNativeV2Scene} from './dummy-v2-engine.ts';
import type {EffectOutcome,DamageEvent} from './damage-event-ledger.ts';
import {canonicalJson} from './version-core.ts';
import {sharedRoleEventLedger,type ExternalTalentLeaf} from './shared-role-event-ledger.ts';
import {sharedEquippedCardLedgerFromBound,type EquippedCardReceipt} from './shared-equipped-card-extension.ts';
import {replayFrozenAnomalyActor,type BoundAnomalyRules,type AnomalyActorInitial,type AnomalyReceipt} from './frozen-anomaly-actor.ts';
import type {SharedEquippedCardDTO} from './shared-current-card-source-binding.ts';
import {fullRoleBattleReport,battleSourceKey,type FullRoleCoverage} from './full-role-battle-report.ts';
export type CandidateSourceLabels={skills:Record<string,string>;cards:Record<string,{label:string;trigger:string}>};
export type BoundAnomalyEncounter=Readonly<{rules:BoundAnomalyRules;initial:AnomalyActorInitial;receipts:readonly AnomalyReceipt[]}>;
export type RoleBattleInput=Readonly<{candidateLabels?:CandidateSourceLabels;anomaly?:BoundAnomalyEncounter;boundCards?:SharedEquippedCardDTO;cardReceipts?:readonly EquippedCardReceipt[];scene:SharedNativeV2Scene;effects:readonly EffectOutcome[];externalTalentLeaves:readonly ExternalTalentLeaf[];coverage:FullRoleCoverage}>;
type Report=ReturnType<typeof fullRoleBattleReport>;
export type RoleBattleSummary=Omit<Report,'rows'>&{rows:readonly (Omit<Report['rows'][number],'detail'>&{detail:Omit<Report['rows'][number]['detail'],'events'>})[]};
export type RoleWorkerMessage=
 |{kind:'calculate';requestId:string;input:RoleBattleInput}
 |{kind:'details';requestId:string;calculationId:string;scope:'all'|'main';sourceKey:string;offset:number;limit:number};
export type RoleWorkerResponse=
 |{kind:'calculated';requestId:string;calculationId:string;all:RoleBattleSummary;main:RoleBattleSummary}
 |{kind:'details';requestId:string;calculationId:string;sourceKey:string;offset:number;total:number;events:readonly DamageEvent[]}
 |{kind:'error';requestId:string;reason:string};
export function roleBattleInputKey(input:RoleBattleInput){return canonicalJson(input)}
function stripEvents(report:Report):RoleBattleSummary{
 return {...report,rows:report.rows.map(({detail,...row})=>{const {events,...summary}=detail;return {...row,detail:summary}})};
}
/** One encounter cached per worker. Display scope, ordering and event pages
 * never rerun shared card cooldown state. The ledger stays in the worker. */
export function calculateBoundRoleBattle(scene:SharedNativeV2Scene,effects:readonly EffectOutcome[],leaves:readonly ExternalTalentLeaf[],cards?:SharedEquippedCardDTO,receipts:readonly EquippedCardReceipt[]=[],anomaly?:BoundAnomalyEncounter){
 if(!cards&&receipts.length)throw Error('Card receipt requires equipped role binding');
 const coverage=new Map(effects.map(e=>[e.effectId,e]));
 if(coverage.size!==effects.length)throw Error('Repeated battle effect coverage');
 let anomalyReplay:ReturnType<typeof replayFrozenAnomalyActor>=null;
 if(anomaly){
  if(!cards||anomaly.initial.maxHp!==scene.playerMaxHp||anomaly.initial.hp!==scene.playerMaxHp*scene.playerHp/100||anomaly.initial.time!==0)throw Error('Anomaly actor must match current scene');
  for(const group of anomaly.rules.rules){
   const rows=cards.rows.filter(r=>r.catalogId===group.catalogId);
   if(rows.length!==group.equipped.length||group.equipped.some(e=>!rows.some(r=>r.slotId===e.slotId&&r.cardKey===e.cardKey&&r.rank===e.rank&&canonicalJson(r.params)===canonicalJson(e.params))))throw Error('Anomaly actor differs from equipped role');
  }
  const events=new Map(scene.events.map(e=>[e.id,e]));
  for(const receipt of anomaly.receipts){
   if(receipt.time<0||receipt.time>scene.duration)throw Error('Anomaly receipt outside scene');
   if(receipt.kind==='cast'||receipt.kind==='hit'){
    const event=events.get(receipt.id);
    if(!event||event.skillId!==receipt.skillId||event.time!==receipt.time||receipt.kind==='cast'&&event.kind!=='cast'||receipt.kind==='hit'&&(event.kind!=='contact'||event.critical!==receipt.critical))throw Error('Actor receipt not linked to exact shared native event');
   }
  }
  anomalyReplay=replayFrozenAnomalyActor(anomaly.rules,anomaly.initial,anomaly.receipts);
  if(!anomalyReplay)throw Error('Invalid anomaly actor source');
  for(const effect of anomalyReplay.coverage)coverage.set(effect.effectId,effect);
 }
 const result=cards?sharedEquippedCardLedgerFromBound(cards,scene,[...coverage.values()],receipts,leaves):sharedRoleEventLedger(scene,[...coverage.values()],leaves);
 // Actor operands/traces are not separate damage leaves. Actual settlement and
 // dynamic feedback remain unverified until the single native scheduler consumes them.
 return {...result,anomalyReplay};
}
export function createRoleBattleSession(calculate:typeof calculateBoundRoleBattle=calculateBoundRoleBattle){
 let cached:{key:string;calculationId:string;all:Report;main:Report}|null=null;
 let serial=0;
 function handle(message:RoleWorkerMessage):RoleWorkerResponse{
  try{
   if(message.kind==='calculate'){
    const key=roleBattleInputKey(message.input);
    if(cached?.key!==key){
     const result=calculate(message.input.scene,message.input.effects,message.input.externalTalentLeaves,message.input.boundCards,message.input.cardReceipts,message.input.anomaly);
     const activation=result.activationByDamageEvent;
     const bySource=new Map<string,Record<string,string>>();
     for(const e of result.ledger.events){const id=activation[e.id];if(!id)continue;const key=battleSourceKey(e),row=bySource.get(key)??{};row[e.id]=id;bySource.set(key,row)}
     // Names and coverage come from exact role activation rules, while
     // activation identities come from actual produced runtime events only.
     let requested=message.input.coverage;
     const labels=message.input.candidateLabels;
     if(labels){
      if(requested.completeConfiguration)throw Error('Historical candidate cannot declare completeness');
      const sources=new Map(requested.sources.map(s=>[battleSourceKey(s),s]));
      for(const e of result.ledger.events){
       if(e.role!=='damage')continue;
       const skill=labels.skills[e.skillId],card=e.effectId?labels.cards[e.effectId]:null;
       if(!skill||e.effectId&&!card)continue; // do not label foreign/unbound events
       const key=battleSourceKey(e);
       sources.set(key,{skillId:e.skillId,effectId:e.effectId,label:card?skill+' × '+card.label:skill,triggerCondition:card?.trigger??'歷史固定原生命中候選',status:'triggered',reason:'模型實際事件；未驗證現行伺服器'});
      }
      requested={completeConfiguration:false,sources:[...sources.values()],required:[...sources.values()].map(({skillId,effectId})=>({skillId,effectId}))};
     }
     const coverage:FullRoleCoverage={...requested,sources:requested.sources.map(s=>({...s,activationByDamageEvent:bySource.get(battleSourceKey(s))??{}}))};
     cached={key,calculationId:String(++serial),all:fullRoleBattleReport(result.ledger,coverage,'all'),main:fullRoleBattleReport(result.ledger,coverage,'main')};
    }
    return {kind:'calculated',requestId:message.requestId,calculationId:cached.calculationId,all:stripEvents(cached.all),main:stripEvents(cached.main)};
   }
   if(!cached||cached.calculationId!==message.calculationId||!Number.isSafeInteger(message.offset)||message.offset<0||!Number.isSafeInteger(message.limit)||message.limit<1||message.limit>50)throw Error('stale or invalid event page');
   const report=message.scope==='all'?cached.all:cached.main,row=report.rows.find(r=>r.key===message.sourceKey);
   if(!row)throw Error('unknown source');
   return {kind:'details',requestId:message.requestId,calculationId:cached.calculationId,sourceKey:row.key,offset:message.offset,total:row.detail.events.length,events:row.detail.events.slice(message.offset,message.offset+message.limit)};
  }catch(e){return {kind:'error',requestId:message.requestId,reason:e instanceof Error?e.message:'無法核對本次戰報'};}
 }
 return {handle};
}
