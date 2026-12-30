import type {DamageLedger} from './damage-event-ledger.ts';
import {TALENT_EVENT_SOURCE,emptyBleed,addTalentBleed,settleTalentBleedTick,type TalentSelection,type BleedState,type Settlement,type Hit} from './historical-talent-event-reference.ts';
type Basis='observed-game-raw-hit'|'legacy-model-native-direct';
export type RollingBleedParent={kind:'parent';id:string;targetId:string;time:number;rawHit:number;basis:Basis};
export type RollingBleedTick={kind:'tick';targetId:string;time:number;tickConfirmed:true;targetAlive:true;petrifiedMultiplier:number;settlement?:Settlement};
type Event=RollingBleedParent|RollingBleedTick;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e30;
const token=(x:unknown):x is string=>typeof x==='string'&&!!x.trim();
const unknown=(reason:string)=>({status:'unknown' as const,reason,actualDps:null,actualTotal:null});
export function rollingNativeDirectParents(ledger:DamageLedger){
 if(!ledger||!token(ledger.versionId)||!finite(ledger.duration)||ledger.duration<=0||!Array.isArray(ledger.events)||!ledger.versionId.endsWith(':jerry'))return null;
 const rows=ledger.events.filter(e=>e.effectId===null);
 if(!rows.length||rows.some(r=>r.skillId!=='rolling_cutter'||r.role!=='damage'||r.versionId!==ledger.versionId||!token(r.id)||!token(r.targetId)||!finite(r.time)||r.time>ledger.duration||!finite(r.amount)||r.formula?.status!=='known'||r.formula.value!==r.amount||!r.formula.formulaKey.startsWith('dummy-v2:direct-'))||new Set(rows.map(e=>e.id)).size!==rows.length)return null;
 return rows.map((r):RollingBleedParent=>({kind:'parent',id:r.id,targetId:r.targetId,time:r.time,rawHit:r.amount!,basis:'legacy-model-native-direct'}));
}
/** Explicit event order/tick times, not inferred six ticks or whole model DPS. */
export function rollingBleedPreview(input:{selection:TalentSelection;basis:Basis;events:readonly Event[];dotBonusPercent:number;otherBleedsConfirmedAbsent:true;completeObservedTicks:boolean}){
 const {selection,basis,events}=input;
 if(!selection||selection.nodeId!=='guillotine_cross.0.s1a3'||selection.selectedConfirmed!==true||selection.source?.version!==TALENT_EVENT_SOURCE.version||selection.source.skillSha!==TALENT_EVENT_SOURCE.skillSha||selection.source.mainSha!==TALENT_EVENT_SOURCE.mainSha||!Number.isInteger(selection.rank)||selection.rank<1||selection.rank>3||!['observed-game-raw-hit','legacy-model-native-direct'].includes(basis)||!Array.isArray(events)||!finite(input.dotBonusPercent)||input.otherBleedsConfirmedAbsent!==true||typeof input.completeObservedTicks!=='boolean'||basis==='legacy-model-native-direct'&&input.completeObservedTicks)return unknown('迴旋出血條件或來源不符');
 let previous=-Infinity;const states=new Map<string,BleedState>(),parents=new Set<string>(),ticks=new Set<string>();
 const rows=[];
 for(const e of events){
  if(!e||!finite(e.time)||e.time<previous||!token(e.targetId))return unknown('請依實際或明示情境事件順序輸入');
  previous=e.time;
  if(e.kind==='parent'){
   if(e.basis!==basis||!token(e.id)||parents.has(e.id)||!finite(e.rawHit))return unknown('來源重複或父擊來源混用');
   parents.add(e.id);const h:Hit={id:e.id,src:'rolling_cutter',part:null,target:{id:e.targetId,x:0,y:0},time:e.time,loggedRawDamage:e.rawHit};
   const added=addTalentBleed(selection,h,states.get(e.targetId)??emptyBleed(e.targetId),{dotBonusPercent:input.dotBonusPercent,otherBleedConfirmedAbsent:true,observedSourcePart:'Sangrado (talento)'});
   if(added.status==='unknown')return unknown(added.reason);
   states.set(e.targetId,added.state);continue;
  }
  if(e.kind!=='tick'||e.tickConfirmed!==true||e.targetAlive!==true||!finite(e.petrifiedMultiplier)||ticks.has(JSON.stringify([e.targetId,e.time]))||basis==='legacy-model-native-direct'&&e.settlement)return unknown('實際出血tick或結算來源未核對');
  ticks.add(JSON.stringify([e.targetId,e.time]));
  const state=states.get(e.targetId);if(!state)return unknown('沒有對應父擊的出血狀態');
  const tick=settleTalentBleedTick(state,e);if(tick.status==='unknown')return unknown(tick.reason);
  const child=tick.events[0];rows.push({targetId:e.targetId,time:e.time,predictedRaw:child.rawInput,observedRaw:child.finalRaw,effectiveObserved:child.effectiveDamage,contributors:tick.contributors.map(x=>x.parentId)});
 }
 if(!parents.size||!rows.length)return unknown('請輸入父擊與實際或明示假設tick');
 const estimateSubtotal=rows.reduce((a,b)=>a+b.predictedRaw,0);
 const actualTotal=basis==='observed-game-raw-hit'&&input.completeObservedTicks&&rows.every(x=>x.observedRaw!==null)?rows.reduce((a,b)=>a+b.observedRaw!,0):null;
 if(!finite(estimateSubtotal)||actualTotal!==null&&!finite(actualTotal))return unknown('計算範圍超限');
 return {status:'known' as const,basis,referenceOnly:true as const,src:'rolling_cutter',part:'Sangrado (talento)',rows,estimateSubtotal,actualTotal,actualDps:null,wholeParentVerified:basis==='observed-game-raw-hit',includedInNativeReport:false as const,note:basis==='legacy-model-native-direct'?'模型直擊輸入之條件試算，未包含遊戲完整父擊、不得與現有戰報相加。':'實測父擊和逐次確認出血，自行輸入其他出血缺席與石化倍率；未提供完整戰報，不計整場DPS。'};
}
/** A separately labelled, fixed tick-phase sandbox. Time .5,1,... is a
 * hypothetical phase, not a game receipt. Assume living static targets,
 * no other bleed and no petrification; never included in V2 total. */
export function projectRollingBleedFromNativeDirect(ledger:DamageLedger,rank:number,dotBonusPercent:number){
 const parents=rollingNativeDirectParents(ledger);
 if(!parents||parents.length>20000||ledger.duration>120)return null;
 const targets=[...new Set(parents.map(p=>p.targetId))];
 const events:Event[]=[...parents];
 for(let time=.5;time<=ledger.duration;time+=.5){
  for(const targetId of targets){
   if(parents.some(p=>p.targetId===targetId&&p.rawHit>0&&p.time<=time&&p.time+3>time))events.push({kind:'tick',time,targetId,tickConfirmed:true,targetAlive:true,petrifiedMultiplier:1});
  }
 }
 events.sort((a,b)=>a.time-b.time||(a.kind==='parent'?-1:1)-(b.kind==='parent'?-1:1));
 return rollingBleedPreview({selection:{source:TALENT_EVENT_SOURCE,nodeId:'guillotine_cross.0.s1a3',rank,selectedConfirmed:true},basis:'legacy-model-native-direct',events,dotBonusPercent,otherBleedsConfirmedAbsent:true,completeObservedTicks:false});
}
