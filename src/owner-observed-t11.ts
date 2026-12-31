import type {GearTierOption} from './tier.ts';
export const OBSERVED_T11_LABELS={
 'obs11:11:1':'轉蛋 T11（實物）',
 'obs11:11:2':'副本 T11・地獄Ⅴ（已確認王掉落實物）',
 'obs11:11:3':'轉蛋神話 T11・地獄Ⅴ（已確認實物）',
 'obs11:11:4':'T11・地獄Ⅴ（實物／取得來源未確認）',
 'obsgear:8:6':'副本 T8・地獄Ⅴ（實物）',
 'obsgear:10:4':'副本 T10・地獄Ⅲ（實物）',
 'obsgear:10:60':'T10・無際 第1階（實物）',
} as const;
export type ObservedT11Key=keyof typeof OBSERVED_T11_LABELS;
export const PLAYER_OBSERVED_GEAR_LABELS:Record<ObservedT11Key,string>={
 'obs11:11:1':'轉蛋 T11','obs11:11:2':'副本 T11・地獄Ⅴ','obs11:11:3':'轉蛋神話 T11・地獄Ⅴ','obs11:11:4':'T11・地獄Ⅴ',
 'obsgear:8:6':'副本 T8・地獄Ⅴ','obsgear:10:4':'副本 T10・地獄Ⅲ','obsgear:10:60':'T10・無際 第1階'
};

export type OwnerObservedT11={itemId:number;key:ObservedT11Key;evidence:'individual';quality?:number;whole?:number;affixMultiplier?:number;difficultyAffix?:string;sourceLabel?:string};
const tierFor=(key:ObservedT11Key)=>key.startsWith('obsgear:8:')?8:key.startsWith('obsgear:10:')?10:11;
/** Only the exact individual observed affix can become a selectable numerical choice. */
export function ownerObservedGearEvidence(itemId:number,key:unknown,rows:readonly OwnerObservedT11[]){
 if(!isObservedT11Key(key))return null;
 const matching=rows.filter(row=>row.itemId===itemId&&row.key===key&&row.evidence==='individual');
 if(matching.length!==1)return null;
 const row=matching[0];
 if(row.quality!==undefined&&(!Number.isInteger(row.quality)||row.quality<0||row.quality>4))return null;
 if(row.difficultyAffix!==undefined&&!/^(STR|AGI|VIT|INT|DEX|LUK|最大 HP|護甲) \+\d+(?:\.\d+)?$/.test(row.difficultyAffix))return null;
 if([row.whole,row.affixMultiplier].some(n=>n!==undefined&&(!Number.isFinite(n)||n<=0)))return null;
 return row;
}
export const isObservedT11Key=(key:unknown):key is ObservedT11Key=>typeof key==='string'&&Object.hasOwn(OBSERVED_T11_LABELS,key);
export const isLinkedT11VersionKey=(key:unknown):key is 'gacha:11'|'gacha:11:6'|'raid:11:6'=>key==='gacha:11'||key==='gacha:11:6'||key==='raid:11:6';
export const isObservedT11Namespace=(key:unknown)=>typeof key==='string'&&(key.startsWith('obs11:')||key.startsWith('obsgear:'));
export const isStoredGearVersion=(key:unknown):key is string=>typeof key==='string'&&(!isObservedT11Namespace(key)||isObservedT11Key(key))&&(!key.startsWith('gacha:')||isLinkedT11VersionKey(key));
export function ownerObservedT11Options(itemId:number,records:readonly OwnerObservedT11[]):GearTierOption[]{
 if(!Number.isSafeInteger(itemId)||itemId<=0)return [];
 const keys=new Set<ObservedT11Key>();
 for(const row of records)if(row?.itemId===itemId&&row.evidence==='individual'&&isObservedT11Key(row.key))keys.add(row.key);
 // No raid, Hell V, enhanced, sourceTier or other flags: those would feed old models/sets.
 return [...keys].map(observedT11=>({tier:tierFor(observedT11),raid:false,observedT11}));
}
