/** Explicit isolated scenario form adapter. No storage, generated opportunities,
 * automatic current-profile damage or V2 results are accepted here. */
import type {CardOption} from './card-loadout.ts';
import {INDEPENDENT_ADDITIONS_IDS,INDEPENDENT_ADDITIONS_SCHEMA,INDEPENDENT_ADDITIONS_EXTENDED_IDS,INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA,independentAdditionConfigurationKey,extendedIndependentAdditionConfigurationKey,type IndependentAdditionManifest,type ExtendedIndependentAdditionManifest} from './independent-additional-damage.ts';
type Event=IndependentAdditionManifest['events'][number];
export type ExtendedAdditionEvent=ExtendedIndependentAdditionManifest['events'][number];
type Card=IndependentAdditionManifest['cards'][number];
export type AdditionCardId=typeof INDEPENDENT_ADDITIONS_IDS[number];
export type ExtendedAdditionCardId=typeof INDEPENDENT_ADDITIONS_EXTENDED_IDS[number];
export type AdditionDraft=Readonly<Record<string,string>>;
type Selection=Partial<Record<AdditionCardId,string>>;
type ExtendedSelection=Partial<Record<ExtendedAdditionCardId,string>>;
const scope={captureId:'manual-isolated-capture',roleId:'manual-isolated-role',schemeId:'manual-isolated-scheme',actorId:'manual-isolated-player',mode:'ordinary' as const};
const basisId='manual-common-average-hit';
const fail=(message:string):never=>{throw Error(message)};
const exactCard=(slotId:string,card:CardOption):Card=>({slotId,catalogId:card.card.id,key:card.key,lap:card.lap,plus:card.plus});
export function legalAdditionVersions(options:readonly CardOption[],id:AdditionCardId,cardStep:number):readonly CardOption[]{
 if(cardStep!==1_000_000)return [];
 const seen=new Set<string>();
 return options.filter(option=>{
  if(option.card.id!==id||option.card.raidVariant||seen.has(option.key))return false;
  try{independentAdditionConfigurationKey({...scope,cards:[exactCard('manual-slot-'+id,option)]});seen.add(option.key);return true;}catch{return false;}
 });
}
export function selectedAdditionCards(options:readonly CardOption[],selected:Selection,cardStep:number):readonly Card[]{
 if(cardStep!==1_000_000)fail('卡片目錄版本無法核對。');
 const cards:Card[]=[];
 for(const key of Object.keys(selected))if(!INDEPENDENT_ADDITIONS_IDS.includes(Number(key) as AdditionCardId))fail('只允許指定三張獨立特效。');
 for(const id of INDEPENDENT_ADDITIONS_IDS){
  const key=selected[id];if(!key)continue;
  const card=legalAdditionVersions(options,id,cardStep).find(c=>c.key===key);
  if(!card)fail('所選精確普通卡片階級不合法。');
  cards.push(exactCard('manual-slot-'+id,card!));
 }
 return cards;
}
export function legalExtendedAdditionVersions(options:readonly CardOption[],id:ExtendedAdditionCardId,cardStep:number):readonly CardOption[]{
 if(id!==4372)return legalAdditionVersions(options,id,cardStep);
 if(cardStep!==1_000_000)return [];
 const seen=new Set<string>();
 return options.filter(option=>{
  if(option.card.id!==id||option.card.raidVariant||seen.has(option.key))return false;
  try{extendedIndependentAdditionConfigurationKey({...scope,cards:[exactCard('manual-slot-'+id,option)]});seen.add(option.key);return true;}catch{return false;}
 });
}
/** Original v1 forms still use selectedAdditionCards; v2 is explicit only when
 * the additional ordinary 4372 version is chosen. */
export function selectedExtendedAdditionCards(options:readonly CardOption[],selected:ExtendedSelection,cardStep:number):readonly Card[]{
 if(cardStep!==1_000_000)fail('卡片目錄版本無法核對。');
 for(const key of Object.keys(selected))if(!INDEPENDENT_ADDITIONS_EXTENDED_IDS.includes(Number(key) as ExtendedAdditionCardId))fail('只允許指定四張獨立特效。');
 const cards:Card[]=[];
 for(const id of INDEPENDENT_ADDITIONS_EXTENDED_IDS){
  const key=selected[id];if(!key)continue;
  const card=legalExtendedAdditionVersions(options,id,cardStep).find(c=>c.key===key);
  if(!card)fail('所選精確普通卡片階級不合法。');
  cards.push(exactCard('manual-slot-'+id,card!));
 }
 return cards;
}
const number=(raw:string|undefined,label:string,min:number,max:number,inclusiveMax=true)=>{
 if(raw===undefined||!raw.trim())fail('請填寫'+label+'。');
 const value=Number(raw);
 if(!Number.isFinite(value)||value<min||(inclusiveMax?value>max:value>=max))fail(label+'超出合法範圍。');
 return value;
};
const identity=(raw:string|undefined,label:string)=>{
 const value=raw?.trim();
 if(!value||value.length>160||['__proto__','prototype','constructor'].includes(value))fail('請填寫合法'+label+'。');
 return value!;
};
const targetKind=(v:string|undefined):'normal'|'elite'|'boss'=>v==='normal'||v==='elite'||v==='boss'?v:fail('請選擇明確目標種類。');
const yesNo=(v:string|undefined,label:string)=>v==='yes'?true:v==='no'?false:fail('請確認'+label+'。');
function commonEvent(draft:AdditionDraft,index:number){
 if(!Number.isSafeInteger(index)||index<1||index>40)fail('事件數超出此簡易輸入口上限。');
 if(draft.eventConfirmed!=='yes')fail('請確認這是一筆明示的情境來源事件。');
 const time=number(draft.time,'事件時點',0,7200,false);
 if(draft.targetListConfirmed!=='yes')fail('請確認單一／無目標為本事件完整候選清單。');
 let targets:Event['targets'];
 if(draft.targetMode==='none')targets=[];
 else if(draft.targetMode==='single')targets=[{id:identity(draft.targetId,'候選目標 ID'),kind:targetKind(draft.targetKind),distance:number(draft.distance,'距離',0,1e30),alive:yesNo(draft.alive,'候選目標是否存活')}];
 else return fail('請明確選擇候選目標數。');
 return {id:'manual-event-'+index,time,evidence:'scenario' as const,confirmed:true as const,basisId,targetListConfirmed:true as const,targets};
}
/** Create exactly one user-entered event. Empty fields and unconfirmed target
 * list are never interpreted as actual zero or a successful event. */
export function explicitAdditionEvent(draft:AdditionDraft,cards:readonly Card[],index:number):Event{
 const ids=new Set(cards.map(c=>c.catalogId));
 const kind=draft.kind;
 if(kind!=='kill'&&kind!=='revive')fail('請選擇明確事件類型。');
 const shared=commonEvent(draft,index),targets=shared.targets;
 if(kind==='revive'){
  if(!ids.has(4144)||draft.firstRevival!=='yes')fail('需選擇 4144 並明確確認首次復活。');
  return {...shared,kind,originId:scope.actorId,checks:{'4144':{firstRevivalConfirmed:true}}};
 }
 if(!ids.has(4318)&&!ids.has(4994))fail('至少選擇一張擊殺追加卡片。');
 const victim=identity(draft.victimId,'擊殺目標 ID'),victimKind=targetKind(draft.victimKind);
 if(draft.ordinaryKill!=='yes')fail('需確認非連鎖或不明來源的普通來源擊殺。');
 if(ids.has(4994)&&victimKind!=='normal')fail('此隔離入口不計精英／首領的大爆竹。');
 if(targets.some(t=>t.id===victim&&t.alive))fail('當次被擊殺目標不可同時標為存活。');
 const checks={...(ids.has(4318)?{'4318':{frozenAtDeath:yesNo(draft.frozen,'死亡前冰凍狀態')}}:{}),
  ...(ids.has(4994)?{'4994':{roll:number(draft.roll,'爆竹機率擲值',0,1,false)}}:{})};
 return {...shared,kind:'kill',targetId:victim,targetKind:victimKind,cause:'ordinary',originId:victim,checks};
}
export function isolatedAdditionManifest(cards:readonly Card[],durationRaw:string,averageRaw:string,events:readonly Event[],confirmed:boolean):IndependentAdditionManifest{
 if(!confirmed)fail('請核對隔離配置、共用基準、明示事件及不回饋條件。');
 if(!cards.length||!events.length)fail('至少選擇一張卡片與一筆明示事件。');
 const duration=number(durationRaw,'測試時間',Number.MIN_VALUE,7200),amount=number(averageRaw,'平均命中',Number.MIN_VALUE,1e30);
 const configurationKey=independentAdditionConfigurationKey({...scope,cards});
 return {...scope,cards,schema:INDEPENDENT_ADDITIONS_SCHEMA,duration,evidence:'scenario',completeSpecialRosterConfirmed:true,
  explicitRelevantEventStreamConfirmed:true,noFeedbackConfirmed:true,basis:{id:basisId,configurationKey,amount,kind:'average-hit',unit:'damage',confirmedPreEffects:true},events};
}

/** 4372 needs an explicitly entered health check, no inferred hurt event,
 * health threshold, shield, cooldown or protection priority. */
export function explicitExtendedAdditionEvent(draft:AdditionDraft,cards:readonly Card[],index:number):ExtendedAdditionEvent{
 if(draft.kind!=='health-check')return explicitAdditionEvent(draft,cards,index);
 if(!cards.some(c=>c.catalogId===4372))fail('需先選擇 4372 水漫金山。');
 const shared=commonEvent(draft,index);
 if(draft.playerOrigin!=='yes')fail('請確認效果中心為角色自身。');
 const maxHp=number(draft.maxHp,'最大 HP',Number.MIN_VALUE,1e30);
 const hpAtCheck=number(draft.hpAtCheck,'判定當下 HP',0,maxHp);
 const readyBefore=yesNo(draft.readyBefore,'4372 觸發前冷卻是否就緒');
 if(draft.independentBurst!=='yes')fail('請確認大水為獨立追加傷害規則，而非替代主傷害。');
 if(draft.protectionResolved!=='yes')fail('請確認當下護盾／免疫及其他保護競合條件已核對。');
 return {...shared,kind:'health-check',originId:scope.actorId,checks:{'4372':{confirmedCheck:true,hpAtCheck,maxHp,readyBefore,independentBurstRuleConfirmed:true,protectionResolved:true}}};
}
export function extendedIsolatedAdditionManifest(cards:readonly Card[],durationRaw:string,averageRaw:string,events:readonly ExtendedAdditionEvent[],confirmed:boolean):ExtendedIndependentAdditionManifest{
 if(!confirmed)fail('請核對隔離配置、共用基準、明示事件及不回饋條件。');
 if(!cards.some(c=>c.catalogId===4372))fail('只有選擇 4372 才使用此 v2 入口。');
 if(!events.some(e=>e.kind==='health-check'))fail('4372 需至少一筆明示的低血量判定，不自動產生。');
 const duration=number(durationRaw,'測試時間',Number.MIN_VALUE,7200),amount=number(averageRaw,'平均命中',Number.MIN_VALUE,1e30);
 const configurationKey=extendedIndependentAdditionConfigurationKey({...scope,cards});
 return {...scope,cards,schema:INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA,duration,evidence:'scenario',completeSpecialRosterConfirmed:true,
  explicitRelevantEventStreamConfirmed:true,noFeedbackConfirmed:true,basis:{id:basisId,configurationKey,amount,kind:'average-hit',unit:'damage',confirmedPreEffects:true},events};
}
