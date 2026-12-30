import type {SkillCatalog} from './skills.ts';
import type {projectedPanel} from './loadout-attributes.ts';
import {attackPower} from './damage-formula.ts';
import {estimatePublicCalculatorHit,supportedReferencePower,type PublicCalculatorCase} from './hans-public-calculator-model.ts';
import {hansPreviewExplicitEvents,HANS_PREVIEW_EXPLICIT_TARGET_LIMIT,type HansPreviewExplicitEventInput,type HansPreviewEventMechanic} from './hans-preview-explicit-events.ts';
import hunter from './hans-calculator-hunter-cases.json' with {type:'json'};
import special from './hans-calculator-special-cases.json' with {type:'json'};

const rows:readonly PublicCalculatorCase[]=[...hunter.cases,...special.cases] as PublicCalculatorCase[];
type MechanicOption={id:HansPreviewEventMechanic;label:string;maxHits:number};
const options:Readonly<Record<string,readonly MechanicOption[]>>={
 new_moon_kick:[{id:'landing-kick',label:'單次落地踢擊',maxHits:1}],
 blitz_beat:[{id:'falcon-dive',label:'普通獵鷹俯衝',maxHits:3}],
 claymore_trap:[{id:'normal-trap',label:'單個普通陷阱',maxHits:1},{id:'timed-trap',label:'單個定時陷阱',maxHits:1}],
 warg_strike:[{id:'warg-bite',label:'座狼咬擊',maxHits:2}]
};
export function hansExplicitMechanics(skill:string):readonly MechanicOption[]{
 return Object.hasOwn(options,skill)?options[skill]:[];
}
/** Reject blanks, unchosen mechanism and incomplete per-target input. Zero is
 * an explicit selection, never an inferred miss or placeholder. */
export function hansExplicitEventInput(job:string,skill:string,mechanic:string,targetCount:number,rawHits:readonly string[]):HansPreviewExplicitEventInput|null{
 const option=hansExplicitMechanics(skill).find(x=>x.id===mechanic);
 if(!option||!Number.isSafeInteger(targetCount)||targetCount<1||targetCount>HANS_PREVIEW_EXPLICIT_TARGET_LIMIT||
  !Array.isArray(rawHits)||rawHits.length!==targetCount)return null;
 const hits=Array.from(rawHits,h=>typeof h==='string'&&/^[0-3]$/.test(h)?Number(h):NaN);
 if(hits.some(h=>!Number.isSafeInteger(h)||h<0||h>option.maxHits))return null;
 return {version:'hans-preview',job,skill,mechanic:option.id,targetCount,primaryHits:hits[0],secondaryHits:hits.slice(1)};
}
type Panel=Pick<ReturnType<typeof projectedPanel>,'meleeAtk'|'rangedAtk'|'matk'|'damageBonus'|'critMult'|'haste'>;
type Context={panel:Panel;mode:'expedition'|'raid';boss:boolean;skillBonus?:number;signatureSelected?:boolean};
/** Existing public-calculator estimator plus exact per-target source ratios.
 * No generic coefficient fallback: exact actual character job and ordinary
 * selected branch must exist. Timed-trap branch without separate verified
 * multiplier remains base-only. Counts are inputs, not inferred segments. */
export function hansExplicitCharacterPreview(catalog:SkillCatalog,input:HansPreviewExplicitEventInput,context:Context){
 const base=hansPreviewExplicitEvents(catalog,input);
 if(!base)return null;
 const no=(reason:string)=>({base,character:null,reason});
 if(context.mode!=='expedition'||context.boss)return no('角色傷害參考目前僅支援一般遠征小怪；仍可查看獨立基傷。');
 if(context.signatureSelected)return no('此選定招牌的重疊係數尚未核對；仍可查看獨立基傷。');
 const rowMatches=rows.filter(r=>r.job===input.job&&r.skill===input.skill);
 if(rowMatches.length!==1)return no('此職業與技能缺少同一公開試算案例。');
 const row=rowMatches[0];
 if(base.targets[0].basePerHit!==row.base)return no('此觸發分支尚無獨立角色倍率案例；不套用其他分支倍率。');
 const rank=catalog.jobs.find(j=>j.id===input.job)?.rank,kind=supportedReferencePower(row);
 if(!rank||!kind||row.cooldownCorrection!==undefined&&context.panel.haste!==0)return no('此職業的威力來源或條件尚未核對。');
 const {panel}=context;
 const atk=kind==='melee'?panel.meleeAtk:kind==='ranged'?panel.rangedAtk:kind==='magic'?panel.matk:kind==='max-all'?Math.max(panel.meleeAtk,panel.rangedAtk,panel.matk):Math.max(panel.meleeAtk,panel.matk);
 const skillBonus=context.skillBonus??0;
 if(![atk,panel.damageBonus,panel.critMult,skillBonus].every(Number.isFinite)||atk<0||panel.critMult<0||skillBonus<0)return no('角色面板或專屬增傷尚未確認。');
 const powerPct=attackPower(atk,rank===1?1:2)*100,damageMultiplier=1+panel.damageBonus/100;
 const result=estimatePublicCalculatorHit(row,{job:input.job,skill:input.skill,level:1,mode:'expedition',target:'normal',signature:false,powerPct,damageMultiplier,skillBonusPct:skillBonus,criticalMultiplier:panel.critMult});
 if(!result)return no('角色面板無法套入公開單擊參考。');
 const targets=base.targets.map(t=>({...t,normalPerHit:result.normal*(t.basePerHit/row.base),normalTotal:result.normal*(t.baseTotal/row.base)}));
 const primaryTotal=targets[0].normalTotal,secondaryTotal=targets.slice(1).reduce((sum,t)=>sum+t.normalTotal,0),allTotal=primaryTotal+secondaryTotal;
 if(![primaryTotal,secondaryTotal,allTotal,...targets.flatMap(t=>[t.normalPerHit,t.normalTotal])].every(Number.isFinite))return no('角色傷害估算超出可表示範圍。');
 return {base,character:{normalPrimaryHit:result.normal,normalSecondaryHit:targets.length>1?targets[1].normalPerHit:null,targets,
  primaryTotal,secondaryTotal,allTotal,powerPct,damageMultiplier,skillBonusPct:skillBonus,publicFactor:result.factor,source:result.source,dps:null as null},reason:null};
}
