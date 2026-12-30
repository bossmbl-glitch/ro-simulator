import type {GearTierOption} from './tier.ts';
export const OBSERVED_T11_LABELS={
 'obs11:11:1':'轉蛋 T11（實物）',
 'obs11:11:2':'副本 T11・地獄Ⅴ（已確認王掉落實物）',
 'obs11:11:3':'轉蛋神話 T11・地獄Ⅴ（已確認實物）',
 'obs11:11:4':'T11・地獄Ⅴ（實物／取得來源未確認）',
} as const;
export type ObservedT11Key=keyof typeof OBSERVED_T11_LABELS;
export type OwnerObservedT11={itemId:number;key:ObservedT11Key;evidence:'individual'};
export const isObservedT11Key=(key:unknown):key is ObservedT11Key=>typeof key==='string'&&Object.hasOwn(OBSERVED_T11_LABELS,key);
export const isObservedT11Namespace=(key:unknown)=>typeof key==='string'&&key.startsWith('obs11:');
export const isStoredGearVersion=(key:unknown):key is string=>typeof key==='string'&&(!isObservedT11Namespace(key)||isObservedT11Key(key));
export function ownerObservedT11Options(itemId:number,records:readonly OwnerObservedT11[]):GearTierOption[]{
 if(!Number.isSafeInteger(itemId)||itemId<=0)return [];
 const keys=new Set<ObservedT11Key>();
 for(const row of records)if(row?.itemId===itemId&&row.evidence==='individual'&&isObservedT11Key(row.key))keys.add(row.key);
 // No raid, Hell V, enhanced, sourceTier or other flags: those would feed old models/sets.
 return [...keys].map(observedT11=>({tier:11,raid:false,observedT11}));
}
