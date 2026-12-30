import {simulateTrainingDummy,type DummyScenario,type DummySource,type DummyAbility} from './dummy-v2-engine.ts';
import {dummyV2Engine,dummyV2Sources,isDummyV2ReportSummary} from './dummy-v2-report.ts';
import {frozenV2CardReference} from './frozen-v2-card-reference.ts';
import {isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
export type FixedObservedReplay=Omit<DummyScenario,'direct'|'abilities'|'catalogIds'|'newer'> & {
 hits:Readonly<{primaryNormal:number;primaryCritical:number;otherNormal:number;otherCritical:number}>;
 confirmed:boolean;
};
export type FrozenCardSelection=Readonly<{id:number;rankIndex:number;slotId:string}>;
const limit=(n:unknown,min:number,max:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const sourceScope='Frozen 0.38.0 card parameters + existing deterministic V2 event mechanism; not verified JERRY runtime nor complete DPS';
/** Replay only 1 exact card for each represented V2 effect, with explicitly
 * observed direct hit operands. Unknowns and duplicate families stay
 * omitted with reasons. No role, saves, live model registry or version changes. */
export function replayFrozenV2Events(snapshot:GameReleaseSnapshot,catalog:ReleaseBundle,mechanics:ReleaseBundle,input:FixedObservedReplay,cards:readonly FrozenCardSelection[]){
 if(!isJerryReferenceCheckpoint(snapshot)||input.confirmed!==true||!Array.isArray(cards)||cards.length>100||!input.hits)throw Error('Reference replay evidence incomplete');
 const bounded=[['duration',1,120],['gap',.1,120],['targetCount',1,12],['targetsHit',1,12],['radius',0,60],['hurtGap',0,120],
 ['crit',0,1e6],['critMultiplier',.01,1e6],['dotBonus',0,1e6],['hpBonus',0,1e6],['burnMultiplier',.01,1e6],
 ['incomingDamage',0,1e30],['playerHp',0,100],['primaryHp',0,100],['rawGearCardFlee',0,1e6],['playerMaxHp',.01,1e30]] as const;
 if(bounded.some(([field,min,max])=>!limit(input[field],min,max))||!Number.isSafeInteger(input.targetCount)||!Number.isSafeInteger(input.targetsHit)||input.targetsHit>input.targetCount||
  typeof input.primaryBoss!=='boolean'||Object.values(input.hits).length!==4||Object.values(input.hits).some(v=>!limit(v,0,1e30)))throw Error('Invalid reference scene');
 const seen=new Set<string>();const omissions:{slotId:string;id:number;reason:string}[]=[];const grouped=new Map<string,{entry:FrozenCardSelection;ability:DummyAbility}[]>();
 for(const card of cards){
  if(!card||typeof card.slotId!=='string'||!card.slotId.trim()||seen.has(card.slotId))throw Error('Duplicate or invalid slot');
  seen.add(card.slotId);
  const resolved=frozenV2CardReference(snapshot,catalog,mechanics,card.id,card.rankIndex);
  if(resolved.status==='unknown'){omissions.push({slotId:card.slotId,id:card.id,reason:resolved.reason});continue;}
  const arr=grouped.get(resolved.ability.effect)??[];
  arr.push({entry:card,ability:resolved.ability});grouped.set(resolved.ability.effect,arr);
 }
 const active:{entry:FrozenCardSelection;ability:DummyAbility}[]=[];
 for(const rows of grouped.values()){
  if(rows.length===1)active.push(rows[0]);
  else for(const r of rows)omissions.push({slotId:r.entry.slotId,id:r.entry.id,reason:'同類卡片的數量／疊加及英雄優先仍待同版驗證，不以舊版最高階作新規則。'});
 }
 const {hits,confirmed,...scene}=input;
 const events:{source:DummySource;target:number;amount:number;time:number;ordinal:number}[]=[];
 const report=simulateTrainingDummy({...scene,abilities:active.map(r=>r.ability),catalogIds:active.map(r=>r.entry.id),
  newer:true,direct:(target,critical)=>target===0?(critical?hits.primaryCritical:hits.primaryNormal):(critical?hits.otherCritical:hits.otherNormal)},
  (source,target,amount,time,observation)=>{if(events.length>=20000)throw Error('Reference event limit exceeded');events.push({source,target,amount,time,ordinal:observation.ordinal})});
 const allDps=dummyV2Sources.reduce((sum,id)=>sum+report[id].damage,0)/input.duration;
 const primaryDps=dummyV2Sources.reduce((sum,id)=>sum+report[id].primary,0)/input.duration;
 if(!isDummyV2ReportSummary({engine:dummyV2Engine,report,allDps,primaryDps,duration:input.duration}))throw Error('Invalid reference replay');
 const represented=new Set(active.map(r=>r.ability.effect));
 const rows=dummyV2Sources.filter(id=>id==='direct'||represented.has(id==='pillarBurn'?'pillar':id as DummyAbility['effect'])).map(source=>({source,...report[source],status:report[source].hits?'modeled-positive' as const:'no-positive-modeled-event' as const}));
 return {referenceOnly:true as const,liveGameVerified:false as const,completeDps:false as const,sourceScope,sourceVersion:snapshot.version,
  sourceCommit:snapshot.commit,modelId:'jerry:reference-replay:20261230:0.38.0',rows,events,omissions,allDps,primaryDps};
}
