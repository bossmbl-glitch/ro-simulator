/** Explicit isolated scenario form adapter. No storage, generated opportunities,
 * automatic current-profile damage or V2 results are accepted here. */
import type {CardOption} from './card-loadout.ts';
import {INDEPENDENT_ADDITIONS_IDS,INDEPENDENT_ADDITIONS_SCHEMA,independentAdditionConfigurationKey,type IndependentAdditionManifest} from './independent-additional-damage.ts';
type Event=IndependentAdditionManifest['events'][number];
type Card=IndependentAdditionManifest['cards'][number];
export type AdditionCardId=typeof INDEPENDENT_ADDITIONS_IDS[number];
export type AdditionDraft=Readonly<Record<string,string>>;
type Selection=Partial<Record<AdditionCardId,string>>;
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
/** Create exactly one user-entered event. Empty fields and unconfirmed target
 * list are never interpreted as actual zero or a successful event. */
export function explicitAdditionEvent(draft:AdditionDraft,cards:readonly Card[],index:number):Event{
 if(!Number.isSafeInteger(index)||index<1||index>40)fail('事件數超出此簡易輸入口上限。');
 const ids=new Set(cards.map(c=>c.catalogId));
 const kind=draft.kind;
 if(kind!=='kill'&&kind!=='revive')fail('請選擇明確事件類型。');
 if(draft.eventConfirmed!=='yes')fail('請確認這是一筆明示的情境來源事件。');
 const time=number(draft.time,'事件時點',0,7200,false);
 if(draft.targetListConfirmed!=='yes')fail('請確認單一／無目標為本事件完整候選清單。');
 let targets:Event['targets'];
 if(draft.targetMode==='none')targets=[];
 else if(draft.targetMode==='single')targets=[{id:identity(draft.targetId,'候選目標 ID'),kind:targetKind(draft.targetKind),distance:number(draft.distance,'距離',0,1e30),alive:yesNo(draft.alive,'候選目標是否存活')}];
 else return fail('請明確選擇候選目標數。');
 const shared={id:'manual-event-'+index,time,evidence:'scenario' as const,confirmed:true as const,basisId,targetListConfirmed:true as const,targets};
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
