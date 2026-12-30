import {THIEF_AMBUSH_02831 as reference,readThiefAmbushSelection} from './hans-private-v02831-ambush-reference.ts';
import type {TalentCatalog} from './talents.ts';
import type {DamageLedger} from './damage-event-ledger.ts';
import {freezeDummyV2Run,type V2Run} from './dummy-v2-scene.ts';
import {immutableJson} from './version-core.ts';

type Input=Readonly<{run:V2Run;ledger:DamageLedger;catalog:TalentCatalog|null;job:string;packedTalent:string}>;
const near=(a:number,b:number)=>Math.abs(a-b)<=16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
const rawBasis='V2 recorded direct contribution before conditional/card increments; NOT complete historical parent damage' as const;
type Candidate=Readonly<{id:string;parentId:string;skillId:string;effectId:typeof reference.sourceId;targetId:string;parentTargetId:string;time:number;distanceMeters:number;parentDirectContribution:number;rawOperand:number;finalDamage:null;childCritical:null;canTriggerSameTalent:false;cardHitHookEligible:false}>;
/** Separate candidate stream. Old audited radius/multiplier applied only to
 * current deterministic model's direct contribution. No actual game receipt,
 * no verified complete parent damage or child damage, no changes to ledger. */
export function jerryV2AmbushCandidates(input:Input){
 const selection=readThiefAmbushSelection(input.catalog,input.job,input.packedTalent);
 const common={sourceId:reference.sourceId,sourceVersion:reference.version,sourceSha:reference.mainSha,
  modelVersion:input.ledger?.versionId??null,selection,rawBasis,actualDamage:null,finalDamage:null,dps:null,highestFinalHit:null,
  percentOfTotal:null,countsTowardDps:false as const,geometry:'V2 static center + ring; no actual living-target receipt',historicalVerified:false as const};
 const no=(status:'unknown'|'not-selected',reason:string)=>immutableJson({...common,status,reason,events:[] as Candidate[],
  candidateTriggers:null,candidateHits:null,rawTotal:null,firstCandidateTime:null});
 if(selection==='unknown')return no('unknown','Exact learned talent selection not confirmed');
 if(selection!=='selected')return no('not-selected','Exact learned talent not selected or wrong lineage');
 try{
  const run=freezeDummyV2Run(input.run),{scene}=run,ledger=input.ledger;
  const version=run.engine+':'+scene.modelId+':'+(run.newer?'reference':'jerry');
  if(scene.job!==input.job||ledger.versionId!==version||ledger.duration!==scene.duration||ledger.mainTargetId!=='target:0'||
    !Array.isArray(ledger.events)||ledger.events.length>20000||new Set(ledger.events.map(e=>e.id)).size!==ledger.events.length||
    ledger.events.some(e=>e.versionId!==version))return no('unknown','Model run and ledger do not match');
  const direct=ledger.events.filter(e=>e.effectId===null&&e.role==='damage');
  const points=Array.from({length:scene.targetCount},(_,i)=>i===0?[0,0]:[scene.radius*Math.cos(2*Math.PI*(i-1)/(scene.targetCount-1)),scene.radius*Math.sin(2*Math.PI*(i-1)/(scene.targetCount-1))]);
  const seen=new Set<string>();let damage=0,primary=0,criticalParents=0,rawTotal=0,firstCandidateTime:number|null=null;
  const events:Candidate[]=[];
  for(const e of direct){
   const target=Number(e.targetId.slice('target:'.length)),critical=e.formula?.trace?.inputs?.critical;
   if(!Number.isInteger(target)||target<0||target>=scene.targetsHit||e.targetId!=='target:'+target||e.skillId!==scene.skill||e.parentId!==undefined||
    !e.id.trim()||!Number.isFinite(e.time)||e.time<0||e.time>=scene.duration||typeof critical!=='boolean'||
    e.formula?.trace?.inputs?.target!==target||e.formula?.status!=='known'||e.formula?.versionId!==version||
    !['dummy-v2:direct-model-input','dummy-v2:direct-measured-input'].includes(e.formula.formulaKey)||
    e.amount===null||!Number.isFinite(e.amount)||e.amount<=0||e.amount!==e.formula.value||
    e.amount!==run.hits[target]?.[critical?1:0]||e.evidence.confidence!=='estimated')return no('unknown','Unresolved modeled direct hit');
   const key=JSON.stringify([e.time,target]);if(seen.has(key))return no('unknown','Repeated direct hit in modeled wave');seen.add(key);
   damage+=e.amount;if(target===0)primary+=e.amount;
   if(!critical)continue;criticalParents++;
   for(let i=0;i<points.length;i++){
    if(i===target)continue;
    const distanceMeters=Math.hypot(points[target][0]-points[i][0],points[target][1]-points[i][1]);
    if(distanceMeters>reference.radiusMeters+1e-8)continue;
    const rawOperand=e.amount*reference.multiplier;
    rawTotal+=rawOperand;
    firstCandidateTime=firstCandidateTime===null?e.time:Math.min(firstCandidateTime,e.time);
    events.push({id:JSON.stringify([reference.sourceId,e.id,'target:'+i]),parentId:e.id,skillId:e.skillId,effectId:reference.sourceId,
     parentTargetId:e.targetId,targetId:'target:'+i,time:e.time,distanceMeters,parentDirectContribution:e.amount,rawOperand,finalDamage:null,
     childCritical:null,canTriggerSameTalent:false,cardHitHookEligible:false});
   }
  }
  if(direct.length!==run.report.direct.hits||!near(damage,run.report.direct.damage)||!near(primary,run.report.direct.primary)||!Number.isFinite(rawTotal))
   return no('unknown','Incomplete direct contribution stream');
  return immutableJson({...common,status:'model-candidate' as const,reason:'Historical trigger applied to static modeled direct geometry only. Parent increments and actual final child settlement not verified.',
   candidateTriggers:criticalParents,candidateHits:events.length,rawTotal,firstCandidateTime,events});
 }catch{return no('unknown','Invalid or incomplete V2 model evidence');}
}
