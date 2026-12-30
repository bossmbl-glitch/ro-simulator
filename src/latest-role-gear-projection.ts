import type {Equipment,Stage} from './types.ts';
import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {isJerryReferenceCheckpoint,JERRY_REFERENCE_CHECKPOINT} from './jerry-reference-checkpoint.ts';
import {latestHellGearDisplay} from './latest-hell-gear-display.ts';
import {equipmentBaseValues,fixedEquipmentEffects,gearRecord,equipmentStatId} from './equipment-stats.ts';
import {BOUNDLESS_ENHANCED_PREVIEW,isBoundlessStage} from './equipment-difficulty.ts';
import legacyRules from './data/hans-equipment-rules.json' with {type:'json'};
import legacyDifficulty from './data/hans-equipment-difficulty.json' with {type:'json'};
import legacyTwoHand from './data/hans-two-handed.json' with {type:'json'};
import legacyShield from './data/hans-shield-onehand.json' with {type:'json'};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const amount=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e12;
const stable=(x:unknown):unknown=>Array.isArray(x)?x.map(stable):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const equal=(x:unknown,y:unknown)=>JSON.stringify(stable(x))===JSON.stringify(stable(y));
const slots:Record<string,string>={'head-top':'head_top','head-mid':'head_mid','head-low':'head_low',armor:'armor',garment:'garment',shoes:'shoes','accessory-left':'acc','accessory-right':'acc',main:'weapon','off:weapon':'weapon','off:shield':'shield'};
const stats:Record<string,'point'|'percent'|'hp-per-second'>={str:'point',agi:'point',vit:'point',int:'point',dex:'point',luk:'point',atk:'point',matk:'point',def:'point',maxHp:'point',armor:'point',haste:'point',castHaste:'point',regen:'hp-per-second',critChance:'percent',critMult:'percent',damageReduction:'percent',areaMult:'percent',pierceChance:'percent',flee:'percent',speedMult:'percent',bossUndeadMult:'percent',dotDmg:'percent',stunChance:'percent',projSpeedMult:'percent',zenyMult:'percent',potionMult:'percent',lowHpDamage:'percent',reachMult:'percent',pickupRadius:'percent'};
export type ObservedGearAffix={lineId:string;source:'ordinary'|'difficulty'|'seal';basis:'individual-final-display';confirmed:true;stat:string;unit:'point'|'percent'|'hp-per-second';value:number};
export type LatestRoleGearInput={checkpointId:string;itemId:number;version:'raid:10:6'|'bd1:10:6';physicalSlot:string;quality:number;originConfirmed:true;enhancement:'unrefined-unstarred';observedAffixes?:readonly ObservedGearAffix[];observedAffixesComplete?:boolean};
const unknown=(reason:string)=>({status:'unknown' as const,reason,actualGs:null,actualDamage:null,dps:null});
/** Read-only equipment component selection. Caller verifies raw archive packs via loadReleasePack. */
export function createLatestRoleGearProjection(s:GameReleaseSnapshot,c:ReleaseBundle,m:ReleaseBundle){
 if(!isJerryReferenceCheckpoint(s))return null;
 const catalog=c['public/data/catalog.json'],rules=m['src/data/hans-equipment-rules.json'];
 if(!object(catalog)||!Array.isArray(catalog.items)||catalog.items.length!==878||!Array.isArray(catalog.stages)||!object(rules)||!object(rules.records)||!object(rules.fixedValues)||!object(rules.defBySlot))return null;
 const records=rules.records;
 const otherRules=Object.fromEntries(Object.entries(rules).filter(([k])=>k!=='records'));
 const oldRules=Object.fromEntries(Object.entries(legacyRules).filter(([k])=>k!=='records'));
 if(!equal(otherRules,oldRules)||!equal(m['src/data/hans-equipment-difficulty.json'],legacyDifficulty)||!equal(m['src/data/hans-two-handed.json'],legacyTwoHand)||!equal(m['src/data/hans-shield-onehand.json'],legacyShield))return null;
 const items=catalog.items as Equipment[],stages=new Map((catalog.stages as Stage[]).map(x=>[x.id,x]));
 if(new Set(items.map(x=>x.id)).size!==878)return null;
 const hell=items.filter(x=>latestHellGearDisplay(x,m)!==null),boundless=items.filter(x=>x.sources.some(z=>z.sourceType==='monsterDrop'&&z.verificationState==='official'&&z.stageRefs.some(r=>r.verified&&r.verificationState==='official'&&stages.get(r.stageId)?.chapter===60&&isBoundlessStage(r.stageId))));
 if(hell.length!==18||boundless.length!==276||boundless.some(x=>!gearRecord(x)||!equal(records[String(x.id)],gearRecord(x))))return null;
 const hellById=new Map(hell.map(x=>[x.id,x])),boundlessById=new Map(boundless.map(x=>[x.id,x]));
 function project(i:LatestRoleGearInput){
  if(!i||i.checkpointId!==JERRY_REFERENCE_CHECKPOINT.id||!Number.isSafeInteger(i.itemId)||!Number.isInteger(i.quality)||i.quality<0||i.quality>4||i.originConfirmed!==true||i.enhancement!=='unrefined-unstarred'||!Object.hasOwn(slots,i.physicalSlot)||!['raid:10:6','bd1:10:6'].includes(i.version))return unknown('裝備版本、部位、品質、來源或強化狀態待核');
  const isHell=i.version==='raid:10:6',item=(isHell?hellById:boundlessById).get(i.itemId);
  if(!item||item.slot!==slots[i.physicalSlot])return unknown('裝備來源或實體部位不相容');
  const raw=records[String(item.id)];
  if(!object(raw)||!Array.isArray(raw.fixed)||raw.fixed.some(k=>typeof k!=='string'))return unknown('固定詞綴登錄待核');
  const gear=latestHellGearDisplay(item,m);
  const base=isHell?(gear?{atk:0,matk:0,def:Number((gear.base[0]??'DEF +0').slice(5))}:null):equipmentBaseValues(item,BOUNDLESS_ENHANCED_PREVIEW,i.quality);
  const lines=isHell?gear?.fixed:fixedEquipmentEffects(item,BOUNDLESS_ENHANCED_PREVIEW);
  if(!base||!lines||lines.length!==raw.fixed.length||item.bonuses.length||!Object.values(base).every(amount))return unknown('固定能力資料未核');
  const fixed=raw.fixed.map((key,index)=>{
   const stat=equipmentStatId(key as string),match=/\+([0-9]+(?:\.\d+)?)(%| HP\/s)?$/.exec(lines[index]);
   if(!match||!amount(Number(match[1])))return null;
   return {stat,value:Number(match[1]),unit:match[2]==='%'?'percent':match[2]===' HP/s'?'hp-per-second':'point',label:lines[index]};
  });
  if(fixed.some(x=>x===null))return unknown('固定詞綴數值或單位待核');
  if(i.observedAffixes!==undefined&&!Array.isArray(i.observedAffixes)||i.observedAffixesComplete===true&&!Array.isArray(i.observedAffixes))return unknown('已觀測詞綴格式待核');
  const observed=i.observedAffixes??null,seen=new Set<string>();
  if(observed?.some(a=>!a||typeof a.lineId!=='string'||!a.lineId.trim()||seen.has(a.lineId)||!seen.add(a.lineId)||a.basis!=='individual-final-display'||a.confirmed!==true||!['ordinary','difficulty','seal'].includes(a.source)||!Object.hasOwn(stats,a.stat)||stats[a.stat]!==a.unit||!amount(a.value)))return unknown('觀測詞綴必須是個別獨立已確認顯示值，單位及來源正確');
  return {status:'known' as const,checkpointId:JERRY_REFERENCE_CHECKPOINT.id,itemId:item.id,version:i.version,physicalSlot:i.physicalSlot,quality:i.quality,base,fixed,wholeMultiplier:isHell?1.65:1.08,difficultyAffixScale:isHell?2.3:1.3,difficultyAffixDisplayMultiplier:isHell?1.13:null,observedAffixes:observed?structuredClone(observed):null,randomRollsKnown:i.observedAffixesComplete===true,enhancement:i.enhancement,actualGs:null,actualDamage:null,dps:null,referenceOnly:true as const,note:isHell?'地獄Ⅴ整件與固定能力以圖鑑現行 Tier10 顯示口徑；品質不改非武器基礎能力。非實際角色公式。':'無際精良品有效 Tier11；基礎及固定能力以同登錄規則顯示口徑。個別實測詞綴不重乘整件或額外倍率。'};
 }
 return {project,hellIds:hell.map(x=>x.id),boundlessIds:boundless.map(x=>x.id)};
}
