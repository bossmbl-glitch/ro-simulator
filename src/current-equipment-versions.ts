import type {Equipment,Source,Stage} from './types.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {equipmentVersionOptions,type GearTierOption} from './tier.ts';
import {gearVersionKey,raidGearDifficulty} from './equipment-difficulty.ts';
import {releaseEquipmentRules} from './game-release-rules.ts';
type CurrentRaidOption=GearTierOption&{hell5Exclusive?:true};
type RaidRow={id:string;tier:number;gear:number[]};
/** A verified archive registration supports a version-specific preview, not proof of live acquisition. */
export function currentGearVersions(item:Equipment,stages:Map<string,Stage>,bundle:ReleaseBundle|undefined,lap?:number,sourceFilter:(s:Source)=>boolean=()=>true,difficulty='all'):CurrentRaidOption[]{
 const original=equipmentVersionOptions(item,stages,lap,sourceFilter,difficulty);
 if(!bundle)return original;
 const rules=releaseEquipmentRules('0.38.0',bundle);
 const hell=rules.find(r=>r.name==='地獄Ⅴ');
 if(hell?.whole!==1.65||hell?.affix!==2.3)return difficulty==='6'?[]:original;
 const archive=bundle['src/data/hans-raids.json'] as {raids?:RaidRow[]}|undefined;
 const ra=archive?.raids;
 const ordinary:CurrentRaidOption[]=[];
 if(Array.isArray(ra)) for(const s of item.sources){
  if(s.hell5||s.sourceType!=='raid'||s.verificationState!=='official'||!sourceFilter(s)||![8,9,10].includes(s.sourceTier??0))continue;
  if(ra.some(row=>row.id===s.raidId&&row.tier===s.sourceTier&&Array.isArray(row.gear)&&row.gear.includes(item.id)))ordinary.push({tier:s.sourceTier!,raid:true,difficulty:6,hell5:true});
 }
 const existing=original.map(o=>o.hell5?{...o,hell5Exclusive:true as const}:o);
 const rows=difficulty==='6'?[...ordinary,...existing.filter(o=>o.hell5)]:difficulty==='all'?[...ordinary,...existing]:existing;
 return [...new Map(rows.map(o=>[gearVersionKey(o),o])).values()];
}
export type RaidVersionIdentity='raid-hell5'|'raid-t11-hell5'|'gacha-t11'|'gacha-t11-mythic'|'boundless-t10';
export function specialGearVersionKey(kind:RaidVersionIdentity,tier:number):string|null{
 if(kind==='raid-hell5')return [8,9,10].includes(tier)?'raid:'+tier+':6':null;
 if(kind==='boundless-t10')return tier===10?'bd1:10:6':null;
 if(tier!==11)return null;
 return kind==='gacha-t11'?'gacha:11':kind==='gacha-t11-mythic'?'gacha:11:6':kind==='raid-t11-hell5'?'raid:11:6':null;
}
export function archivedRaidRawRoll(tier:number,difficulty:number,stat:string,bundle:ReleaseBundle):number|null{
 const row=raidGearDifficulty(difficulty===6?5:difficulty);
 const source=releaseEquipmentRules('0.38.0',bundle).find(r=>r.name===(difficulty===6?'地獄Ⅴ':row?.name));
 if(!row||!source||source.affix!==row.affixMultiplier||!Number.isInteger(tier)||tier<1||tier>10)return null;
 const base=['str','agi','vit','int','dex','luk'].includes(stat)?1:stat==='hp'?5:stat==='armor'?.4:['crit','area','pierce','spd','flee'].includes(stat)?.01:null;
 if(base===null)return null;
 const n=(tier+1)*source.affix*base;
 return base===1||stat==='hp'?Math.round(n):Number(n.toFixed(4));
}
/** The version identity is known; gacha membership / individual acquisition is not inferred. */
export function archivedSpecialGearTerms(bundle:ReleaseBundle){
 const rows=releaseEquipmentRules('0.38.0',bundle);
 const old=bundle['src/data/hans-v0270.json'] as {gacha?:{t11?:{affixMultiplier?:number};mythic?:{affixMultiplier?:number}}}|undefined;
 const ordinary=rows.find(r=>r.name==='轉蛋 T11')?.whole,hell5=rows.find(r=>r.name==='T11・地獄Ⅴ')?.whole;
 const base=old?.gacha?.t11?.affixMultiplier,mythic=old?.gacha?.mythic?.affixMultiplier;
 if(ordinary!==2.44||hell5!==1.94||base!==1.3||mythic!==2.7)return [];
 return [{key:'gacha:11',label:'轉蛋 T11',whole:ordinary,affix:base,acquisition:'轉蛋限定'},{key:'gacha:11:6',label:'轉蛋神話 T11・地獄Ⅴ',whole:hell5,affix:mythic,acquisition:'轉蛋神話'},{key:'raid:11:6',label:'副本 T11・地獄Ⅴ',whole:hell5,affix:null,acquisition:'地獄Ⅴ首領升階參考（普通掉落詞綴待核）'}];
}
