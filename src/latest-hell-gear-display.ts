import type {Equipment} from './types.ts';
import type {ReleaseBundle} from './game-release-data.ts';
const ids=new Set([18691,15014,2532,2483,2779,2780,5227,15008,2568,2469,2861,2894,5138,15055,2589,2447,2891,2858]);
const labels:Record<string,[string,number,string]>={
 dr:['減傷',100,'%'],hp:['HP',1,''],agi:['AGI',1,''],armor:['護甲',1,''],spd:['移動速度',100,'%'],luk:['LUK',1,'']
};
const num=(n:number)=>Number(n.toFixed(2)).toString();
const ordinal=(s:string)=>s==='agi'||s==='luk';
/** Display-only HANS registered 0.38 armor and fixed affixes; never used by the saved-role engine. */
export function latestHellGearDisplay(item:Equipment,bundle:ReleaseBundle){
 if(!ids.has(item.id)||item.sources.length!==8||item.sources.some(s=>!s.hell5||s.sourceType!=='raid'||s.sourceTier!==10||s.verificationState!=='official'))return null;
 const rules=bundle['src/data/hans-equipment-rules.json'] as {records:Record<string,{slot:string;fixed:string[]}>;fixedValues:Record<string,number>;defBySlot:Record<string,number>}|undefined;
 const rev=bundle['src/data/hans-v0370.json'] as {hell5Multipliers:{hell5:{after:number}}}|undefined;
 const record=rules?.records?.[String(item.id)],mult=rev?.hell5Multipliers?.hell5?.after;
 if(!rules||!record||record.slot!==item.slot||record.fixed.some(s=>!labels[s]||!Number.isFinite(rules.fixedValues[s]))||mult!==1.65)return null;
 const defence=rules.defBySlot[record.slot]??0;
 if(!Number.isFinite(defence)||defence<0)return null;
 const base=defence?['DEF +'+num(Math.round(defence*10*mult*10)/10)]:[];
 const fixed=record.fixed.map(key=>{const [label,scale,unit]=labels[key],raw=rules.fixedValues[key]*10*mult;return label+' +'+num((ordinal(key)?Math.round(raw):raw)*scale)+unit;});
 return {base,fixed,whole:mult,affix:2.3,affixDisplay:1.13};
}
