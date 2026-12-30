import {JERRY_REFERENCE_CHECKPOINT,frozenJerryCatalogBundle} from './jerry-reference-checkpoint.ts';
import type {GameReleaseSnapshot,ReleaseBundle,ReleaseRecord} from './game-release-data.ts';
import {releaseEquipmentRules,releaseHell5AffixExample,releaseT11Sources} from './game-release-rules.ts';
import {releaseHellSetBonusExample,type HellSetCounts,type HellSetId} from './game-release-effect-rules.ts';
const c=JERRY_REFERENCE_CHECKPOINT;
const hellIds=['hell_dragon','hell_crimson','hell_abyss'] as const;
const physicalSlots=['head_top','armor','garment','shoes','acc_left','acc_right'] as const;
type PhysicalSlot=typeof physicalSlots[number];
type Slot= 'head_top'|'armor'|'garment'|'shoes'|'acc';
type Piece={id:number;name:string;slot:Slot;setId:HellSetId};
type VerifiedHellPiece={checkpointId:string;itemId:number;referenceVersionKey:string;physicalSlot:PhysicalSlot;origin:'hell-v-boss-converted'|'hell-v-set-exchange';originConfirmed:true};
const obj=(v:unknown):v is ReleaseRecord=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const text=(v:unknown):v is string=>typeof v==='string'&&!!v.trim();
const key=(id:number)=>c.id+':equipment:'+id+':t10-hell-v';
// No legacy raid:10 or raid:10:5 key ever generated here; these are only
// catalog reference identities and must not be used as saved loadout keys.
const sourceIdentity={checkpointId:c.id,version:c.version,sourceCommit:c.sourceCommit,terminologyCommit:c.terminologyCommit,catalogSha:c.catalogSha,professionSha:c.professionSha,mechanicsSha:c.mechanicsSha,referenceOnly:true as const,runtimeVerified:false as const};
const unknown=(reason:string)=>({status:'unknown' as const,reason,referenceOnly:true as const,source:sourceIdentity,actualDamage:null,dps:null});
/** Read only exact frozen reference packs, whose decompressed SHA was verified
 * by loadReleasePack. Never receives a role, save, inventory or legacy model. */
export function createJerryFrozenEquipmentReference(snapshot:GameReleaseSnapshot,catalogPack:ReleaseBundle,mechanicsPack:ReleaseBundle){
 const bundle=frozenJerryCatalogBundle(snapshot,catalogPack,mechanicsPack);
 if(!bundle)return null;
 const catalog=bundle['public/data/catalog.json'],rules=bundle['src/data/hans-equipment-rules.json'],sets=bundle['src/data/hans-gear-sets.json'];
 if(!obj(catalog)||!Array.isArray(catalog.items)||!obj(rules)||!obj(rules.records)||!Array.isArray(rules.qualityBase)||rules.qualityBase.length!==5||!rules.qualityBase.every(finite)||!obj(sets)||!Array.isArray(sets.sets)||!Array.isArray(sets.hellCap))return null;
 const pinnedBundle:ReleaseBundle=bundle;const registeredRules:ReleaseRecord=rules.records;
 const itemRows=new Map<number,ReleaseRecord>(),pieces=new Map<number,Piece>();
 for(const item of catalog.items){if(!obj(item)||!integer(item.id)||itemRows.has(item.id)||!text(item.name)||!Array.isArray(item.sources))return null;itemRows.set(item.id,item);}
 for(const setId of hellIds){
  const set=sets.sets.find(s=>obj(s)&&s.id===setId);
  if(!obj(set)||set.needH5!==true||set.tier!==10||!Array.isArray(set.pieces)||set.pieces.length!==6)return null;
  const slotCounts=new Map<string,number>();
  for(const group of set.pieces){
   // These exact 0.38 sets each register one item per slot.
   if(!Array.isArray(group)||group.length!==1)return null;
   const piece=group[0];if(!obj(piece)||!integer(piece.id)||pieces.has(piece.id)||!text(piece.name)||!['head_top','armor','garment','shoes','acc'].includes(String(piece.slot)))return null;
   const item=itemRows.get(piece.id),rule=rules.records[String(piece.id)];
   if(!item||item.name!==piece.name||!obj(rule)||rule.slot!==piece.slot||!Array.isArray(item.sources)||item.sources.length!==8||item.sources.some(s=>!obj(s)||s.sourceType!=='raid'||s.sourceTier!==10||s.hell5!==true||s.verificationState!=='official'||!text(s.raidId))||new Set(item.sources.map(s=>s.raidId)).size!==8)return null;
   pieces.set(piece.id,{id:piece.id,name:piece.name,slot:piece.slot as Slot,setId});
   slotCounts.set(String(piece.slot),(slotCounts.get(String(piece.slot))??0)+1);
  }
  if(slotCounts.size!==5||slotCounts.get('acc')!==2||['head_top','armor','garment','shoes'].some(s=>slotCounts.get(s)!==1))return null;
 }
 if(pieces.size!==18)return null;
 const difficultyRows=releaseEquipmentRules(c.version,bundle);
 const hell=difficultyRows.find(r=>r.name==='地獄Ⅴ');
 if(!hell||hell.whole!==1.65||hell.affix!==2.3||hell.affixScale!==1.13)return null;
 const t11=releaseT11Sources(c.version,bundle);
 const qualityFactors=(rules.qualityBase as number[]).map((factor,index)=>({index,label:['普通','優良','稀有','史詩','傳說'][index],factor,scope:'登錄品質基準；不直接乘入現行角色'}));
 function equipment(itemId:number){
  const item=itemRows.get(itemId);if(!item||!Array.isArray(item.sources))return null;
  const h5=pieces.get(itemId),gearRule=registeredRules[String(itemId)]??null;
  const recordedSources=item.sources.filter(obj).map(s=>({sourceType:s.sourceType,verificationState:s.verificationState,tier:integer(s.sourceTier)?s.sourceTier:null,raidId:text(s.raidId)?s.raidId:null,hell5:s.hell5===true,detail:text(s.detail)?s.detail:null,stageRefs:Array.isArray(s.stageRefs)?s.stageRefs:[]}));
  const versionRows=h5?[{referenceVersionKey:key(itemId),label:'T10・地獄Ⅴ',tier:10,difficulty:'hell-v' as const,wholeMultiplier:hell!.whole,affixMultiplier:hell!.affix,displayAffixScale:hell!.affixScale!,qualification:'地獄Ⅴ首領裝備換成部件，或遠征管理員兌換；非地獄Ⅳ。',dropChance:null,actualGs:null,actualDamage:null}]:[];
  return {source:sourceIdentity,item,gearRule,recordedSources,qualityFactors,versionRows,hellSet:h5??null,
    unresolvedReason:h5?null:'來源及階級可查；未登錄此件精確難度／升階資格，不產生推測版本或舊存檔鍵。',actualGs:null,actualDamage:null,dps:null};
 }
 function hellSetPieces(){return [...pieces.values()].map(p=>({source:sourceIdentity,...p,referenceVersionKey:key(p.id)}));}
 function evaluateHellSetSelection(input:readonly VerifiedHellPiece[]){
  if(!Array.isArray(input)||input.length>6)return unknown('最多六個不同的合格裝備部位');
  const ids=new Set<number>(),slots=new Set<PhysicalSlot>();
  const counts:Record<HellSetId,number>={hell_dragon:0,hell_crimson:0,hell_abyss:0};
  const supplied:readonly VerifiedHellPiece[]=input;
  for(const x of supplied){
   const piece=x&&pieces.get(x.itemId);
   if(!x||!piece||x.checkpointId!==c.id||x.referenceVersionKey!==key(x.itemId)||!physicalSlots.includes(x.physicalSlot)||!(piece.slot==='acc'?['acc_left','acc_right'].includes(x.physicalSlot):piece.slot===x.physicalSlot)||slots.has(x.physicalSlot)||ids.has(x.itemId)||x.originConfirmed!==true||!['hell-v-boss-converted','hell-v-set-exchange'].includes(x.origin))return unknown('套裝部件、固定歷史版本、實體部位或地獄Ⅴ來源未確認，未計入套裝');
   ids.add(x.itemId);slots.add(x.physicalSlot);counts[piece.setId]++;
  }
  const result=releaseHellSetBonusExample(c.version,pinnedBundle,counts as HellSetCounts);
  if(result.status!=='known')return unknown(result.reason);
  return {...result,source:sourceIdentity,counts,physicalSlots:[...slots],actualDamage:null,dps:null};
 }
 return {source:sourceIdentity,equipment,hellSetPieces,evaluateHellSetSelection,difficultyRows,qualityFactors,t11GeneralReference:t11,hell5AffixExample:(handMultiplier=1)=>releaseHell5AffixExample(c.version,pinnedBundle,10,handMultiplier),scope:'圖鑑登錄及明示合成套裝情境；不改角色、庫存、裝備GS、戰報或現行計算'};
}
