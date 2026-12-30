import {JERRY_REFERENCE_CHECKPOINT,frozenJerryCatalogBundle,isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
import {isSimulationWorkspace,type SimulationWorkspace} from './simulation-workspace.ts';
import {assertKey,canonicalJson} from './version-core.ts';
import {routeForJob,type SkillCatalog} from './skills.ts';
import {decodeCareer,type TalentCatalog} from './talents.ts';
import type {GameReleaseSnapshot,ReleaseBundle,ReleaseRecord} from './game-release-data.ts';
/** The target is a READ-ONLY reference draft. Deliberately not CURRENT_MODEL;
 * no runtime resolver or formula engine accepts it. */
export const LEGACY_JERRY_ROLE_MODEL='jerry:legacy-baseline-d744708' as const;
export const FROZEN_JERRY_REFERENCE_DRAFT='jerry:reference-draft:20261230:0.38.0' as const;
export const REFERENCE_MIGRATION_SOURCE=Object.freeze({
 branch:'dev/jw-rc27-frozen-reference',commit:'a5839c01385c17487d48a163833ed7db9d774d2d',tree:'0a943baa40236ccdbc186a14f9169dc4da2ffe96',
 ...JERRY_REFERENCE_CHECKPOINT,targetModel:FROZEN_JERRY_REFERENCE_DRAFT,calculatorAvailable:false as const
});
type Issue={path:string;severity:'block'|'review';reason:string};
type Audit={status:'ready-reference-clone'|'needs-review'|'blocked';issues:readonly Issue[];checkedSchemes:number;runtimeVerified:false;calculatorAvailable:false;actualGs:null;actualDamage:null;dps:null};
type Request={sourceProfileId:string;newProfileId:string;newName:string;sourceSavedDraftConfirmed:true;targetModel:typeof FROZEN_JERRY_REFERENCE_DRAFT;targetCheckpointId:string};
type Confirm={confirmed:true;referenceOnly:true;acceptReview:boolean;sourceSavedDraftConfirmed:true};
type Preview={request:Request;audit:Audit;/** exact JSON snapshot, keep private */ baselineJson:string;sourceDraftJson:string;targetModel:typeof FROZEN_JERRY_REFERENCE_DRAFT;checkpointId:string};
const obj=(x:unknown):x is ReleaseRecord=>!!x&&typeof x==='object'&&!Array.isArray(x);
const token=(x:unknown):x is string=>typeof x==='string'&&!!x.trim()&&x.trim()===x&&!['__proto__','constructor','prototype'].includes(x);
const n=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const clone=<T>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;
const result=(issues:Issue[],checkedSchemes:number):Audit=>({status:issues.some(x=>x.severity==='block')?'blocked':issues.length?'needs-review':'ready-reference-clone',issues,checkedSchemes,runtimeVerified:false,calculatorAvailable:false,actualGs:null,actualDamage:null,dps:null});
const slots:Readonly<Record<string,string>>={ 'head-top':'headgear','head-low':'headgear','head-mid':'headgear',main:'weapon',armor:'armor','off:weapon':'weapon','off:shield':'shield',garment:'garment',shoes:'shoes','accessory-left':'accessory','accessory-right':'accessory'};
/** Caller obtains three exact packs through loadReleasePack, which verifies
 * decompressed digest. Gate then rejects future/mismatching checkpoint metadata.
 * No legacy equipment calculator, card GS scorer, or formula is imported. */
export function createReferenceRoleMigrationGate(snapshot:GameReleaseSnapshot,catalogPack:ReleaseBundle,mechanicsPack:ReleaseBundle,professionPack:ReleaseBundle){
 if(!isJerryReferenceCheckpoint(snapshot))return null;
 const bundle=frozenJerryCatalogBundle(snapshot,catalogPack,mechanicsPack);if(!bundle)return null;
 const catalog=bundle['public/data/catalog.json'],fusion=bundle['src/data/hans-card-fusion.json'],skillsRaw=professionPack['public/data/skills.json'],talentsRaw=professionPack['public/data/talents.json'];
 if(!obj(catalog)||!Array.isArray(catalog.items)||!Array.isArray(catalog.cards)||!obj(catalog.lapRules)||catalog.lapRules.cardStep!==1_000_000||catalog.lapRules.max!==6||!Array.isArray(catalog.lapRules.jobs)||!obj(fusion)||!Array.isArray(fusion.notFusable)||!obj(skillsRaw)||!Array.isArray(skillsRaw.jobs)||!Array.isArray(skillsRaw.skills)||!obj(talentsRaw)||!Array.isArray(talentsRaw.jobs))return null;
 // At this checkpoint the skill/talent archival catalog is identical to the
 // previous registration. Exact source version gates prevent name aliases.
 if(!obj(skillsRaw.source)||skillsRaw.source.version!=='0.28.31'||skillsRaw.source.sha256!=='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c'||talentsRaw.sourceCommit!=='1b3ae686'||talentsRaw.sha256!=='0201182d55c963b52c029016dd74651640e02c783d487f9077a7cd92ce5bf600')return null;
 const items=new Map<number,ReleaseRecord>(),cards=new Map<number,ReleaseRecord>(),jobs=new Set<string>();
 for(const row of catalog.items)if(obj(row)&&n(row.id))items.set(row.id,row);else return null;
 for(const row of catalog.cards)if(obj(row)&&n(row.id))cards.set(row.id,row);else return null;
 for(const row of catalog.lapRules.jobs)if(obj(row)&&token(row.id))jobs.add(row.id);else return null;
 const skills=clone(skillsRaw) as unknown as SkillCatalog,talents=clone(talentsRaw) as unknown as TalentCatalog;
 const notFusable=new Set(fusion.notFusable);
 function auditDraft(draft:unknown):Audit {
  const issues:Issue[]=[];let checkedSchemes=0;
  const block=(path:string,reason:string)=>issues.push({path,severity:'block',reason});
  const review=(path:string,reason:string)=>issues.push({path,severity:'review',reason});
  const card=(path:string,value:unknown,expectedType?:string)=>{
   if(value==='')return; // Empty, explicitly saved socket, preserve as-is.
   if(typeof value!=='string'){block(path,'卡片版本格式不符');return;}
   const m=/^([1-9]\d*):([0-5])(?::([1-6]))?$/.exec(value);if(!m){block(path,'卡片版本鍵格式不符，不自動修補或改版');return;}
   const id=Number(m[1]),plus=Number(m[2]),lap=m[3]===undefined?null:Number(m[3]);
   if(!Number.isSafeInteger(id)){block(path,'卡片ID無法核對');return;}
   const base=id%1_000_000,row=cards.get(base);
   if(!row){block(path,'歷史參考缺少此卡片ID，不以相近卡代替');return;}
   if(expectedType&&row.equipSlot!==expectedType){block(path,'精確卡片與已保存孔位類別不符');return;}
   if(id===base){
    if(obj(row.raid)&&Array.isArray(row.sources)&&row.sources.length&&row.sources.every(s=>obj(s)&&s.sourceType==='raid')){block(path,'此卡只有副本來源，普通版本未登錄');return;}
    if(plus===0&&lap===null||plus>0&&lap!==null){block(path,'普通卡缺正確階級；不推測');return;}
    if(plus>0&&notFusable.has(base)){block(path,'此階級與凍結登錄衝突');return;}
    // Identity is retained exactly; no implicit rank multiplier or GS.
    return;
   }
   if(lap!==null||!obj(row.raid)){block(path,'副本卡原型或階級不符');return;}
   // Archived rank mapping is not a complete permission/transfer table.
   const offset=Math.floor(id/1_000_000);
   if(![6,30,31,32,33,34,35].includes(offset)||(offset!==6&&plus!==0)){block(path,'副本版本階級識別不符');return;}
   review(path,'保留精確副本版本鍵；新版難度與合法合成階級尚待核對，不重算');
  };
  const cardId=(path:string,value:unknown)=>{if(!n(value)||!cards.has(value%1_000_000))block(path,'卡片原型ID無法核對');};
  const gearSlot:Readonly<Record<string,string>>={'head-top':'head_top','head-low':'head_low','head-mid':'head_mid',main:'weapon',armor:'armor','off:weapon':'weapon','off:shield':'shield',garment:'garment',shoes:'shoes','accessory-left':'acc','accessory-right':'acc'};
  const socketType=(slot:string)=>slots[slot.slice(0,slot.lastIndexOf(':'))];
  const selections=(path:string,values:unknown)=>{
   if(values===undefined)return;
   if(!obj(values)){block(path,'孔位格式不符');return;}
   for(const [k,v] of Object.entries(values)){
    const type=socketType(k),index=k.slice(k.lastIndexOf(':')+1);
    if(!type||!/^(0|[1-9]\d*)$/.test(index)||Number(index)>80){block(path+'.'+k,'孔位識別不符');continue;}
    card(path+'.'+k,v,type);
   }
  };
  const career=(path:string,job:unknown)=>{
   if(!token(job)||!jobs.has(job))block(path,'職業未登錄，不改用相近職業');return token(job)?job:null;
  };
  const scheme=(s:unknown,path:string,defaultJob?:string)=>{
   if(!obj(s)){block(path,'方案資料無效');return;}
   checkedSchemes++;
   const job=career(path+'.job',s.job??defaultJob);
   selections(path+'.selected',s.selected);selections(path+'.required',s.required);
   if(obj(s.settings)){selections(path+'.settings.baselineCards',s.settings.baselineCards);if(Array.isArray(s.settings.bannedCards))s.settings.bannedCards.forEach((id,i)=>cardId(path+'.settings.bannedCards.'+i,id));if(s.settings.baselineCardGs!==undefined&&s.settings.baselineCardGs!==null)review(path+'.settings.baselineCardGs','舊模型參考數值僅存留；不可拿來當新版計算基礎');}
   if(s.preserve!==undefined){if(!Array.isArray(s.preserve))block(path+'.preserve','保留卡片格式不符');else s.preserve.forEach((v,i)=>card(path+'.preserve.'+i,v));}
   if(s.gearLoadout!==undefined){
    if(!obj(s.gearLoadout))block(path+'.gearLoadout','裝備配置格式不符');
    else for(const [part,g] of Object.entries(s.gearLoadout)){
     const p=path+'.gearLoadout.'+part;
     if(!slots[part]||!obj(g)||!n(g.itemId)||!items.has(g.itemId)||typeof g.version!=='string'||!/^([a-z0-9]+)(?::[0-9]+)+$/i.test(g.version)){block(p,'裝備ID或原本版本鍵未知，不改填相近裝備');continue;}
     const item=items.get(g.itemId)!;
     if(item.slot!==gearSlot[part])review(p,'原裝備與保存部位需要核對；未改變部位或裝備');
     if(Array.isArray(item.sources)&&item.sources.length&&item.sources.every(z=>obj(z)&&z.hell5===true)){review(p,'已知地獄Ⅴ部件，但舊鍵不可代替固定版專屬身分；保留原值，待人工核對');}
     else review(p,'保存原裝備ID及版本鍵；新版難度、詞綴、品質與GS不自動重算');
    }
   }
   if(s.talentBuilds!==undefined){
    if(!obj(s.talentBuilds))block(path+'.talentBuilds','天賦格式不符');
    else for(const [id,packed] of Object.entries(s.talentBuilds)){
     const p=path+'.talentBuilds.'+id;
     if(typeof packed!=='string'||!jobs.has(id)){block(p,'天賦職業或代碼無法核對');continue;}
     if(packed){const decoded=decodeCareer(talents,packed);if(decoded.error||!decoded.career||!decoded.career.jobs.includes(id))review(p,'原天賦代碼保留，未通過同版完整配點驗證');}
    }
   }
   if(s.recordedSkillLevels!==undefined){
    if(!obj(s.recordedSkillLevels))block(path+'.recordedSkillLevels','技能紀錄格式不符');
    else for(const [id,levels] of Object.entries(s.recordedSkillLevels)){
     const p=path+'.recordedSkillLevels.'+id,route=routeForJob(skills.jobs,id);
     if(!route||!obj(levels)){block(p,'技能職業或記錄格式不符');continue;}
     for(const [skill,level] of Object.entries(levels)){if(!n(level)||!route.jobs.some(j=>j.skills.includes(skill)))review(p+'.'+skill,'保留原技能等級，身分或等級待核；不可自動學習／計算');}
    }
   }
   if(obj(s.ascensionTargets)){if(obj(s.ascensionTargets.byCard))for(const id of Object.keys(s.ascensionTargets.byCard))cardId(path+'.ascensionTargets.byCard.'+id,Number(id));if(obj(s.ascensionTargets.bySlot))for(const [slot,v] of Object.entries(s.ascensionTargets.bySlot))if(obj(v))cardId(path+'.ascensionTargets.bySlot.'+slot,v.cardId);else block(path+'.ascensionTargets.bySlot.'+slot,'升階目標格式不符');}
   if(s.statPlan!==undefined||s.equipmentGs!==undefined||s.ascensionTargets!==undefined||s.dummyPreferences!==undefined)review(path,'已保存角色觀測、升階目標與木樁偏好原封保留；新版不可直接使用舊公式或估值');
   if(s.job!==undefined&&job===null)block(path+'.job','方案職業無效');
  };
  if(!obj(draft))return result([{path:'draft',severity:'block',reason:'角色資料無效'}],0);
  scheme(draft,'draft');
  if(draft.weaponPlans!==undefined){
   const w=draft.weaponPlans;
   if(!obj(w)||!Array.isArray(w.stored)||w.stored.length!==4||!n(w.active)||w.active>3)block('draft.weaponPlans','四方案結構無法核對');
   else {
    if(w.scope!=='full-v1')review('draft.weaponPlans','舊武器方案共享欄位保留原樣；參考副本不自動展開或切換');
    for(let i=0;i<4;i++)if(w.stored[i]!==null){if(i===w.active)block('draft.weaponPlans.stored.'+i,'使用中方案重複保存');else scheme(w.stored[i],'draft.weaponPlans.stored.'+i,typeof draft.job==='string'?draft.job:undefined);}
   }
  }
  return result(issues,checkedSchemes);
 }
 function preview<T>(workspace:SimulationWorkspace<T>,request:Request,validDraft:(v:unknown)=>v is T):Preview|null{
  try{
   if(request.targetModel!==FROZEN_JERRY_REFERENCE_DRAFT||request.targetCheckpointId!==JERRY_REFERENCE_CHECKPOINT.id||request.sourceSavedDraftConfirmed!==true||!token(request.sourceProfileId)||!token(request.newProfileId)||/^\d+$/.test(request.newProfileId)||request.sourceProfileId===request.newProfileId||!token(request.newName)||request.newName.length>80||/[\u0000-\u001f\u007f]/u.test(request.newName)||!isSimulationWorkspace(workspace,(v):v is T=>validDraft(clone(v))))return null;
   assertKey(request.newProfileId);
   if(Object.hasOwn(workspace.profiles,request.newProfileId))return null;
   const source=workspace.profiles[request.sourceProfileId];
   if(!source||source.rulesVersionId!==LEGACY_JERRY_ROLE_MODEL)return null;
   return {request:clone(request),audit:auditDraft(source.draft),baselineJson:JSON.stringify(workspace),sourceDraftJson:JSON.stringify(source.draft),targetModel:FROZEN_JERRY_REFERENCE_DRAFT,checkpointId:c.id};
  }catch{return null;}
 }
 const c=JERRY_REFERENCE_CHECKPOINT;
 function prepareAdditiveClone<T>(workspace:SimulationWorkspace<T>,proposed:Preview,confirmation:Confirm,validDraft:(v:unknown)=>v is T){
  try{
  if(!proposed||!confirmation||confirmation.confirmed!==true||confirmation.referenceOnly!==true||confirmation.sourceSavedDraftConfirmed!==true||typeof confirmation.acceptReview!=='boolean'||JSON.stringify(workspace)!==proposed.baselineJson)return null;
  const nextPreview=preview(workspace,proposed.request,validDraft);
  if(!nextPreview||canonicalJson(nextPreview)!==canonicalJson(proposed)||nextPreview.audit.status==='blocked'||nextPreview.audit.status==='needs-review'&&!confirmation.acceptReview)return null;
  const source=workspace.profiles[proposed.request.sourceProfileId],id=proposed.request.newProfileId;
  // Keep all pre-existing object references and property order untouched. Do
  // not use saveSimulationProfile: that helper changes activeId and canonicalizes.
  const draft=clone(source.draft);
  if(JSON.stringify(draft)!==proposed.sourceDraftJson)return null;
  const profile={id,name:proposed.request.newName,rulesVersionId:FROZEN_JERRY_REFERENCE_DRAFT,draft,snapshots:[]};
  const next:SimulationWorkspace<T>={...workspace,profiles:{...workspace.profiles,[id]:profile}};
  if(!isSimulationWorkspace(next,(v):v is T=>validDraft(clone(v)))||next.activeId!==workspace.activeId||Object.keys(workspace.profiles).some(k=>JSON.stringify(next.profiles[k])!==JSON.stringify(workspace.profiles[k])))return null;
  return {workspace:next,profile,model:REFERENCE_MIGRATION_SOURCE,actualGs:null,dps:null,requiresNewCalculator:true as const};
  }catch{return null;}
 }
 return {source:REFERENCE_MIGRATION_SOURCE,auditDraft,preview,prepareAdditiveClone};
}
