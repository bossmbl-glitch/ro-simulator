import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {releaseCardEvidence} from './game-release-data.ts';
import {JERRY_REFERENCE_CHECKPOINT,isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
import type {bindFrozenRoleCardSourcesFromTable} from './shared-current-card-source-binding.ts';
import {canonicalJson} from './version-core.ts';
import {releaseCardEffectExample,type ReleaseEffectMode} from './game-release-effect-rules.ts';
import type {EffectOutcome} from './damage-event-ledger.ts';

/** Classification only: numeric parameters/descriptions are exclusively read
 * from the frozen releaseCardEvidence registry. No alternate effect database. */
type Template='stat-modifier'|'damage-modifier'|'hit-count'|'hit'|'critical'|'timed'|'hurt'|'kill'|'cast'|'dodge'|'heal'|'survival'|'support';
const templates={
 4019:['kill','timed','hit'],4023:['timed','hit'],4072:['hurt','support'],4074:['hit-count','damage-modifier'],4089:['hit-count','hit'],4106:['timed','hit'],4113:['hit','cast'],4122:['damage-modifier','hit','heal'],4124:['hit-count','hit'],4136:['hit','kill','damage-modifier'],4229:['kill','support'],4230:['timed','hit'],4299:['timed','hit'],4316:['hurt','heal','support'],4438:['damage-modifier'],
 4693:['hurt','kill','survival'],4694:['hit','hurt','stat-modifier'],4695:['survival','hit','timed'],4696:['survival','hurt','heal'],4697:['heal','support','timed'],4699:['critical','support'],4700:['stat-modifier','damage-modifier'],4701:['timed','survival','heal'],4702:['heal','hit','timed'],4703:['dodge','survival'],4704:['timed','hurt','hit'],4705:['hurt','timed','damage-modifier'],4706:['cast','support','hurt'],4707:['hit','hit-count'],4708:['stat-modifier','damage-modifier','support']
} as const satisfies Record<number,readonly Template[]>;
type NewId=keyof typeof templates;
export const FROZEN_NEW_CARD_IDS=Object.freeze(Object.keys(templates).map(Number) as NewId[]);
type Binding=NonNullable<ReturnType<typeof bindFrozenRoleCardSourcesFromTable>>['rows'][number];
const owned=(id:number):id is NewId=>Object.hasOwn(templates,id);
const exact=(a:unknown,b:unknown)=>{try{return canonicalJson(a)===canonicalJson(b);}catch{return false;}};
const source=JERRY_REFERENCE_CHECKPOINT;
export type FrozenNewCardRank=Readonly<{catalogId:NewId;rank:number;params:Readonly<Record<string,number>>;description:string;slotId:string;cardKey:string;templates:readonly Template[]}>;
export type FrozenNewCardSource=Readonly<{effectId:string;catalogId:NewId;templates:readonly Template[];equipped:readonly FrozenNewCardRank[];aggregation:'homogeneous'|'mixed-rank';copyRule:'explicit-mini-25-percent'|'exact-source-description';runtimeStatus:'unknown';reason:string}>;
/** Root role binding already decoded equipped identity/rank. Validate it
 * against the same frozen registry, then preserve selected per-slot evidence.
 * Never resolve saved cards a second time or substitute a parent-card ID. */
export function frozenNewCardRoleSources(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,rows:readonly Binding[]){
 if(!isJerryReferenceCheckpoint(snapshot))return null;
 const eligible=rows.filter(r=>r.catalogId!==null&&owned(r.catalogId));
 const exactRows:FrozenNewCardRank[]=[],effects:EffectOutcome[]=[];
 for(const r of eligible){
  const id=r.catalogId as NewId,effectId='card:'+id;
  const e=releaseCardEvidence(bundle,String(id)),descriptions=e.special.length?e.special:e.descriptions;
  const rank=r.rank,params=rank===null?null:e.levels[rank-1],description=rank===null?undefined:descriptions[rank-1];
  // Guard both source identity and exact rank. A missing row remains visible
  // as a blocking source, not a false zero or another rank fallback.
  if(r.source.version!==source.version||r.source.mechanicsSha!==source.mechanicsSha||r.source.terminologyCommit!==source.terminologyCommit||
   rank===null||!Number.isInteger(rank)||rank<1||rank>22||e.levels.length!==22||descriptions.length!==22||!!e.special.length===!!e.descriptions.length||
   !r.params||!description?.trim()||!('description' in r)||r.description!==description||!exact(r.params,params)||!Object.values(r.params).every(v=>Number.isFinite(v))||
   typeof r.slotId!=='string'||!r.slotId.trim()||typeof r.cardKey!=='string'||!r.cardKey.trim()){
   effects.push({effectId,status:'unknown',reason:'選卡來源／精確階級參數未核對'});continue;
  }
  exactRows.push({catalogId:id,rank,params:r.params,description,slotId:r.slotId,cardKey:r.cardKey,templates:templates[id]});
 }
 if(new Set(exactRows.map(r=>r.slotId)).size!==exactRows.length)return null;
 const groups=new Map<NewId,FrozenNewCardRank[]>();
 for(const r of exactRows){const group=groups.get(r.catalogId)??[];group.push(r);groups.set(r.catalogId,group);}
 const sources:FrozenNewCardSource[]=[];
 for(const [id,equipped] of groups){
  const effectId='card:'+id,invalid=effects.some(e=>e.effectId===effectId);
  if(invalid)continue; // don't calculate a subset of an unresolved same-ID mix
  const aggregation=equipped.every(r=>r.rank===equipped[0].rank)?'homogeneous':'mixed-rank';
  const copyRule=id<4693&&equipped.every(r=>r.description.includes('每張 25%')&&r.description.includes('可跟原卡'))?'explicit-mini-25-percent':'exact-source-description';
  const reason=aggregation==='mixed-rank'?'已裝備不同階級；混階與共享觸發尚未核對':'已裝備精確階級；共享事件／結算尚未完整接入';
  sources.push({effectId,catalogId:id,templates:templates[id],equipped,aggregation,copyRule,runtimeStatus:'unknown',reason});
  effects.push({effectId,status:'unknown',reason});
 }
 return {sourceVersion:source.version,mechanicsSha:source.mechanicsSha,sources,effects:[...new Map(effects.map(e=>[e.effectId,e])).values()],completeConfiguration:false as const};
}
type Context=Readonly<{mode:ReleaseEffectMode;hpBonusPercent?:number;hpLossLastFiveSecondsPercent?:number;targetHpFraction?:number;targetBoss?:boolean;playerHpFraction?:number}>;
const fraction=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1;
/** Explicit per-effect operations from current source. The existing frozen
 * calculator owns all 15 anomaly-card formulas; reference values do NOT enter
 * the V2/V3 damage ledger or mutate the supplied role panel. */
export function frozenNewCardOperation(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,group:FrozenNewCardSource,context:Context){
 const unknown=(reason:string)=>({status:'unknown' as const,reason,rows:[],damage:null,referenceOnly:true as const});
 if(!isJerryReferenceCheckpoint(snapshot)||group.aggregation!=='homogeneous'||!owned(group.catalogId)||!group.equipped.length||
  group.effectId!=='card:'+group.catalogId||!['ordinary','world-boss','pvp'].includes(context.mode))return unknown('來源或混階規則未核對');
 const id=group.catalogId,first=group.equipped[0],rank=first.rank,copies=group.equipped.length;
 const e=releaseCardEvidence(bundle,String(id)),descriptions=e.special.length?e.special:e.descriptions;
 if(e.levels.length!==22||descriptions.length!==22||!Number.isInteger(rank)||rank<1||rank>22||
  group.equipped.some(r=>r.catalogId!==id||r.rank!==rank||r.description!==descriptions[rank-1]||!exact(r.params,e.levels[rank-1]))||
  new Set(group.equipped.map(r=>r.slotId)).size!==copies)return unknown('精確選卡事件來源已變更');
 if(id>=4693){
  const r=releaseCardEffectExample(snapshot.version,bundle,{cardId:id,rankIndex:rank,copies,mode:context.mode,hpBonusPercent:context.hpBonusPercent,hpLossLastFiveSecondsPercent:context.hpLossLastFiveSecondsPercent});
  return r.status==='unknown'?unknown(r.reason):{status:'reference' as const,rows:r.rows,reason:r.note,damage:null,referenceOnly:true as const};
 }
 // Mini registrations already contain their own 25%-weighted rank parameters.
 // Never multiply by .25 a second time. Mixing with the original card or
 // several copies changes aggregation and may share cooldown; leave unknown.
 if(copies!==1||context.mode==='pvp')return unknown('副卡混插／數量或模式的結算尚未核對');
 const p=first.params;
 if(id===4438&&fraction(context.targetHpFraction)&&typeof context.targetBoss==='boolean'&&fraction(p.hp)&&p.mult>=1&&p.boss>=1){
  const multiplier=context.targetHpFraction<p.hp?(context.targetBoss?p.boss:p.mult):1;
  return {status:'reference' as const,rows:[{label:'低血量目標傷害倍率',value:multiplier,unit:'×'}],reason:'僅明確目標 HP 條件與卡片倍率；原本卡片、其他乘區及命中後血量順序仍待核對。',damage:null,referenceOnly:true as const};
 }
 if(id===4122&&fraction(context.playerHpFraction)&&fraction(p.hp)&&fraction(p.heal)&&Number.isFinite(p.dmg)&&p.dmg>=0&&p.cd>0){
  return {status:'reference' as const,rows:[{label:'低血量額外傷害加成',value:context.playerHpFraction<p.hp?p.dmg*100:0,unit:'%'},{label:'每次確認命中回血（最大 HP）',value:p.heal*100,unit:'%'},{label:'回血冷卻',value:p.cd,unit:'秒'}],reason:'僅明確 HP 條件及名義回血係數；未產生命中／回血事件，未與原卡混加。',damage:null,referenceOnly:true as const};
 }
 return unknown('具精確來源參數及條件；缺同版完整計數、目標、觸發或第二次結算，未產生傷害');
}
