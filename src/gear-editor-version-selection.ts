import type {GearTierOption} from './tier.ts';
import {gearVersionKey,gearVersionLabel,raidGearDifficulty} from './equipment-difficulty.ts';
export function editorGearTiers(versions:readonly GearTierOption[]){return [...new Set(versions.map(v=>v.tier))].sort((a,b)=>a-b);}
export function editorGearVersions(versions:readonly GearTierOption[],tier:number){return versions.filter(v=>v.tier===tier);}
function family(v:GearTierOption){
 if(v.t11)return 't11:'+v.t11;
 if(v.observedT11)return 'observed:'+v.observedT11.split(':').at(-1);
 if(v.enhanced)return 'enhanced:'+v.enhancedChapter;
 if(v.raid)return 'raid:'+(v.hell5?6:v.difficulty??0);
 return 'normal';
}
/** Changing tier retains the exact type where available; otherwise prefer ordinary over harder variants. */
export function editorVersionForTier(versions:readonly GearTierOption[],current:string,tier:number){
 const rows=editorGearVersions(versions,tier);const before=versions.find(v=>gearVersionKey(v)===current);
 return (before?rows.find(v=>family(v)===family(before)):undefined)??rows.find(v=>family(v)==='normal')??rows.find(v=>family(v)==='raid:0')??rows.slice().sort((a,b)=>Number(!!a.observedT11)-Number(!!b.observedT11)||Number(!!a.enhanced)-Number(!!b.enhanced)||(a.difficulty??0)-(b.difficulty??0))[0]??null;
}
/** Tier already has its own control. Version labels must not repeat it. */
export function editorVersionLabel(v:GearTierOption){
 if(v.t11)return v.t11==='gacha'?'轉蛋':v.t11==='mythic'?'轉蛋神話・地獄Ⅴ':'副本・地獄Ⅴ';
 if(v.observedT11){const labels:Record<string,string>={'obs11:11:1':'轉蛋','obs11:11:2':'副本・地獄Ⅴ','obs11:11:3':'轉蛋神話・地獄Ⅴ','obs11:11:4':'地獄Ⅴ','obsgear:8:6':'地獄Ⅴ','obsgear:10:4':'地獄Ⅲ','obsgear:10:60':'無際 第1階'};return labels[v.observedT11]??gearVersionLabel(v);}
 if(v.enhanced)return v.enhancedChapter===60?'無際':v.enhancedChapter===5?'第五章精良品':'第四章強化';
 if(v.hell5)return '地獄Ⅴ';
 if(v.raid)return v.difficulty?raidGearDifficulty(v.difficulty)?.name??'副本難度待確認':'副本・普通';
 return '一般';
}
