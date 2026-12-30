export const TALENT_EVENT_SOURCE=Object.freeze({version:'0.28.31',skillSha:'111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c',mainSha:'67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b'});
type Source=typeof TALENT_EVENT_SOURCE;
type Kind='chain'|'field'|'bleed';
const nodes:Readonly<Record<string,{kind:Kind;skill:string;maxRank:number}>>={
 'guillotine_cross.0.s2af':{kind:'chain',skill:'cross_ripper_slasher',maxRank:1},'blacksmith.0.s2af':{kind:'chain',skill:'axe_boomerang',maxRank:1},'alchemist.0.s1af':{kind:'chain',skill:'acid_terror',maxRank:1},'rebellion_rank3.0.s2af':{kind:'chain',skill:'round_trip',maxRank:1},'soul_reaper.0.s1af':{kind:'chain',skill:'espa',maxRank:1},'mechanic.2.s2af':{kind:'chain',skill:'vulcan_arm',maxRank:1},
 'wizard.0.s2af':{kind:'field',skill:'fire_pillar',maxRank:1},'ranger.1.s1af':{kind:'field',skill:'cluster_bomb',maxRank:1},'rune_knight.0.s1af':{kind:'field',skill:'ignition_break',maxRank:1},'mechanic.1.s1af':{kind:'field',skill:'flame_launcher',maxRank:1},
 'hunter.0.steel_crow':{kind:'bleed',skill:'blitz_beat',maxRank:3},'genetic.0.s2b2':{kind:'bleed',skill:'cart_tornado',maxRank:3},'guillotine_cross.0.s1a3':{kind:'bleed',skill:'rolling_cutter',maxRank:3},'mechanic.1.s1a3':{kind:'bleed',skill:'flame_launcher',maxRank:3},
 'assassin.0.s1a3':{kind:'bleed',skill:'sonic_blow',maxRank:3},'assassin.0.s2a2':{kind:'bleed',skill:'grimtooth',maxRank:3},'monk.1.s1b3':{kind:'bleed',skill:'chain_combo',maxRank:2}};
export type TalentSelection={source:Source;nodeId:string;rank:number;selectedConfirmed:true};
type Point={id:string;x:number;y:number};
export type Hit={id:string;src:string;part:string|null;target:Point;time:number;loggedRawDamage:number};
type Target=Point&{radius:number;dead:boolean;hiddenUntil:number};
export type Query={orderedTargets:readonly Target[];completeAndOrdered:true;at:number};
export type Settlement={targetId:string;eventTime:number;loggedRawDamage:number;hpBefore?:number};
export type ChildEvent={id:string;parentId:string;src:string;part:string;targetId:string;scheduledAt:number;time:number;rawInput:number;finalRaw:number|null;effectiveDamage:number|null;settled:boolean};
type Unknown={status:'unknown';reason:string};
const unknown=(reason:string):Unknown=>({status:'unknown',reason});
const num=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e30;
const xy=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e15;
const text=(v:unknown):v is string=>typeof v==='string'&&!!v.trim();
const point=(p:Point)=>!!p&&text(p.id)&&xy(p.x)&&xy(p.y);
const exact=(s:Source)=>s?.version===TALENT_EVENT_SOURCE.version&&s.skillSha===TALENT_EVENT_SOURCE.skillSha&&s.mainSha===TALENT_EVENT_SOURCE.mainSha;
const selection=(s:TalentSelection,h:Hit,kind:Kind)=>{
 const n=s&&Object.hasOwn(nodes,s.nodeId)?nodes[s.nodeId]:undefined;
 return !!(n&&s.selectedConfirmed===true&&exact(s.source)&&n.kind===kind&&n.skill===h?.src&&Number.isSafeInteger(s.rank)&&s.rank>=1&&s.rank<=n.maxRank&&text(h.id)&&point(h.target)&&num(h.time)&&num(h.loggedRawDamage)&&(h.part===null||text(h.part)));
};
function query(q:Query,center:Point,r:number,time:number){
 if(!q||q.completeAndOrdered!==true||q.at!==time||!Array.isArray(q.orderedTargets)||!num(r))return null;
 const visited=new Set<string>();for(const t of q.orderedTargets){if(!point(t)||visited.has(t.id)||!num(t.radius)||typeof t.dead!=='boolean'||!xy(t.hiddenUntil))return null;visited.add(t.id);}
 return q.orderedTargets.filter(t=>!t.dead&&t.hiddenUntil<=time&&Math.hypot(t.x-center.x,t.y-center.y)<r+t.radius*.6);
}
function child(h:Hit,part:string,targetId:string,time:number,rawInput:number,receipt?:Settlement,observedTime?:number):ChildEvent|Unknown{
 if(!num(rawInput))return unknown('子事件輸入不完整');
 if(receipt&&(receipt.targetId!==targetId||!num(receipt.eventTime)||receipt.eventTime<time-1e-9||observedTime!==undefined&&Math.abs(receipt.eventTime-observedTime)>1e-9||!num(receipt.loggedRawDamage)||(receipt.hpBefore!==undefined&&!num(receipt.hpBefore))))return unknown('實際子擊與預定事件不符');
 const finalRaw=receipt?.loggedRawDamage??null;
 return {id:h.id+':'+part+':'+time+':'+targetId,parentId:h.id,src:h.src,part,targetId,scheduledAt:time,time:receipt?.eventTime??observedTime??time,rawInput,finalRaw,effectiveDamage:receipt&&receipt.hpBefore!==undefined?Math.min(receipt.loggedRawDamage,receipt.hpBefore):null,settled:!!receipt};
}
export function resolveTalentBounce(s:TalentSelection,h:Hit,input:{query:Query;targetAliveAtExecution?:boolean;settlement?:Settlement}){
 if(!selection(s,h,'chain'))return unknown('彈跳天賦/版本/原擊未核對');
 if(h.part!==null)return {status:'known' as const,events:[],reason:'子來源不重觸共用天賦'};
 const candidates=query(input.query,h.target,220,h.time);if(!candidates)return unknown('原擊位置與完整查詢順序未核對');
 const target=candidates.find(x=>x.id!==h.target.id);
 if(!target)return input.settlement?unknown('沒有合法跳擊目標'):{status:'known' as const,events:[],reason:'沒有另一名敵人'};
 if(input.targetAliveAtExecution===false)return input.settlement?unknown('目標死亡與結算矛盾'):{status:'known' as const,events:[],reason:'排程目標已死亡，無重選'};
 if(input.settlement&&input.targetAliveAtExecution!==true)return unknown('需確認排程目標在執行時仍存活');
 const event=child(h,'Rebote',target.id,h.time+.12,h.loggedRawDamage,input.settlement);
 return 'status'in event?event:{status:'known' as const,events:[event],reason:'100%父擊是第二管線輸入；子擊最終傷害只來自實際結算'};
}
export type FieldTick={tick:number;query:Query;settlements?:readonly Settlement[]};
export function resolveTalentField(s:TalentSelection,h:Hit,input:{previousFieldAt:number|null;areaMultiplier:number;ticks:readonly FieldTick[]}){
 if(!selection(s,h,'field'))return unknown('區域天賦/版本/原擊未核對');
 if(h.part!==null)return {status:'known' as const,events:[],pendingTicks:[],reason:'子來源不重觸共用天賦'};
 if(!num(input.areaMultiplier)||input.areaMultiplier<=0||input.previousFieldAt!==null&&(!num(input.previousFieldAt)||input.previousFieldAt>h.time))return unknown('區域倍率或前次生成時間未核對');
 if(input.previousFieldAt!==null&&h.time-input.previousFieldAt<.6-1e-9)return input.ticks.length?unknown('生成間隔未到，不接受區域命中'):{status:'known' as const,events:[],pendingTicks:[],reason:'每技能0.6秒生成限制'};
 const events:ChildEvent[]=[],seen=new Set<number>();
 for(const t of input.ticks){
  if(!Number.isSafeInteger(t.tick)||t.tick<1||t.tick>4||seen.has(t.tick))return unknown('區域傷害時點重複或無效');
  seen.add(t.tick);const time=h.time+t.tick;if(!num(t.query?.at)||t.query.at<time-1e-9)return unknown('區域實際查詢早於排程');const candidates=query(t.query,h.target,80*input.areaMultiplier,t.query.at);
  if(!candidates)return unknown('區域當下目標未核對');
  const receipts=t.settlements??[],receiptIds=new Set(receipts.map(x=>x.targetId));
  if(receiptIds.size!==receipts.length||receipts.some(x=>!candidates.some(y=>y.id===x.targetId)))return unknown('區域結算對象不符');
  for(const target of candidates){const event=child(h,'Zona',target.id,time,.2*h.loggedRawDamage,receipts.find(x=>x.targetId===target.id),t.query.at);if('status'in event)return event;events.push(event);}
 }
 return {status:'known' as const,events,pendingTicks:[1,2,3,4].filter(x=>!seen.has(x)),reason:'4個排程時點；未提供的命中查詢不是零傷害'};
}
export type BleedEntry={parentId:string;src:string;part:string;targetId:string;createdAt:number;expiresAt:number;dps:number};
export type BleedState={targetId:string;entries:readonly BleedEntry[];lastSource:{src:string;part:string;parentId:string}|null;lastApplyAt:number|null};
export const emptyBleed=(targetId:string):BleedState=>({targetId,entries:[],lastSource:null,lastApplyAt:null});
function validState(z:BleedState){
 return !!z&&text(z.targetId)&&Array.isArray(z.entries)&&z.entries.length<=40&&(z.lastApplyAt===null||num(z.lastApplyAt))&&z.entries.every(e=>e.targetId===z.targetId&&text(e.parentId)&&text(e.src)&&text(e.part)&&num(e.createdAt)&&e.expiresAt===e.createdAt+3&&num(e.dps))&&z.entries.every((e,i)=>i===0||e.createdAt>=z.entries[i-1].createdAt)&&(!z.entries.length?z.lastApplyAt===null&&z.lastSource===null:!!z.lastSource&&z.lastApplyAt===z.entries.at(-1)?.createdAt&&z.lastSource.src===z.entries.at(-1)?.src&&z.lastSource.part===z.entries.at(-1)?.part&&z.lastSource.parentId===z.entries.at(-1)?.parentId);
}
export function addTalentBleed(s:TalentSelection,h:Hit,z:BleedState,input:{dotBonusPercent:number;otherBleedConfirmedAbsent:true;observedSourcePart:string}){
 if(!selection(s,h,'bleed')||!validState(z)||z.targetId!==h.target.id||z.lastApplyAt!==null&&z.lastApplyAt>h.time||!num(input.dotBonusPercent)||input.otherBleedConfirmedAbsent!==true||!text(input.observedSourcePart)||!input.observedSourcePart.startsWith('Sangrado'))return unknown('出血天賦/來源/其他疊加條件未核對');
 if(h.loggedRawDamage===0)return {status:'known' as const,state:z,added:null};
 const entry:BleedEntry={parentId:h.id,src:h.src,part:input.observedSourcePart,targetId:h.target.id,createdAt:h.time,expiresAt:h.time+3,dps:h.loggedRawDamage*(s.nodeId==='assassin.0.s2a2'?.2:.15)*s.rank*(1+input.dotBonusPercent/100)/3};
 if(!num(entry.dps))return unknown('出血數值溢位');
 const entries=[...z.entries.filter(e=>e.expiresAt>h.time),entry].slice(-40);
 return {status:'known' as const,state:{targetId:z.targetId,entries,lastSource:{src:entry.src,part:entry.part,parentId:entry.parentId},lastApplyAt:h.time},added:entry};
}
export function settleTalentBleedTick(z:BleedState,input:{time:number;tickConfirmed:true;targetAlive:true;petrifiedMultiplier:number;settlement?:Settlement}){
 if(!validState(z)||!num(input.time)||z.lastApplyAt!==null&&input.time<z.lastApplyAt||input.tickConfirmed!==true||input.targetAlive!==true||!num(input.petrifiedMultiplier))return unknown('出血 tick 時間或條件未核對');
 const active=z.entries.filter(e=>e.createdAt<=input.time&&e.expiresAt>input.time);
 if(!active.length||!z.lastSource)return unknown('沒有可核對的活躍出血條目');
 const source=z.lastSource,synthetic:Hit={id:source.parentId,src:source.src,part:null,target:{id:z.targetId,x:0,y:0},time:input.time,loggedRawDamage:0};
 const raw=Math.max(1,Math.round(active.reduce((a,b)=>a+b.dps,0)*.5*input.petrifiedMultiplier));
 const event=child(synthetic,source.part,z.targetId,input.time,raw,input.settlement);
 if('status'in event)return event;
 return {status:'known' as const,events:[event],contributors:active.map(e=>({parentId:e.parentId,src:e.src,dps:e.dps})),reason:'合併活躍出血，戰報沿用最近一次來源，不按來源拆假數字；一律保留實際結算獨立'};
}
export type LedgerEvent={id:string;src:string;part:string;time:number;finalRaw:number|null;effectiveDamage:number|null};
export function summarizeTalentLedger(events:readonly LedgerEvent[],endTime:number,complete:boolean){
 if(!num(endTime)||typeof complete!=='boolean'||!Array.isArray(events)||new Set(events.map(e=>e.id)).size!==events.length||events.some(e=>!text(e.id)||!text(e.src)||!text(e.part)||!num(e.time)||e.time>endTime||e.finalRaw!==null&&!num(e.finalRaw)||e.effectiveDamage!==null&&(!num(e.effectiveDamage)||e.finalRaw===null||e.effectiveDamage>e.finalRaw)))return null;
 const settled=events.filter(e=>e.finalRaw!==null&&e.finalRaw>0),sources=new Map<string,number>();
 for(const e of settled)sources.set(e.src,Math.min(sources.get(e.src)??Infinity,e.time));
 const observedTotal=settled.reduce((a,e)=>a+e.finalRaw!,0),fullyKnown=complete&&events.every(e=>e.finalRaw!==null);
 const groups=new Map<string,LedgerEvent[]>();
 for(const e of events){const key=JSON.stringify([e.src,e.part]);const list=groups.get(key)??[];list.push(e);groups.set(key,list);}
 const rows=[...groups.values()].map(list=>{
  const known=list.filter(e=>e.finalRaw!==null&&e.finalRaw>0),unknownCount=list.filter(e=>e.finalRaw===null).length,subtotal=known.reduce((a,e)=>a+e.finalRaw!,0);
  const srcSince=sources.get(list[0].src)??null,firstEventTime=known.length?Math.min(...known.map(e=>e.time)):null;
  return {src:list[0].src,part:list[0].part,knownSubtotal:subtotal,unknownCount,srcSince,firstEventTime,total:fullyKnown?subtotal:null,dps:fullyKnown&&srcSince!==null?subtotal/Math.max(1,endTime-srcSince):null,maxHit:fullyKnown&&known.length?Math.max(...known.map(e=>e.finalRaw!)):null,sharePercent:fullyKnown&&observedTotal>0?subtotal/observedTotal*100:null,effectiveDamage:fullyKnown&&list.every(e=>e.effectiveDamage!==null)?list.reduce((a,e)=>a+e.effectiveDamage!,0):null};
 });
 return {rows,complete:fullyKnown,total:fullyKnown?observedTotal:null,knownSubtotal:observedTotal};
}
