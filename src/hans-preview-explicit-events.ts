import type {SkillCatalog} from './skills.ts';
import {hansPublicSkillConditionReference} from './hans-public-skill-condition-reference.ts';

/** Isolated HANS public base-event scenario only. This is not actual damage,
 * not a cast scheduler, not an inferred count and not a JERRY formula. */
export type HansPreviewEventMechanic='landing-kick'|'falcon-dive'|'normal-trap'|'timed-trap'|'warg-bite';
export type HansPreviewExplicitEventInput={
 version:'hans-preview';
 job:string;
 skill:string;
 mechanic:HansPreviewEventMechanic;
 /** Number of targets explicitly represented, including the primary
  * target even when it receives zero hits. */
 targetCount:number;
 primaryHits:number;
 /** One explicit hit count per secondary target in display order. */
 secondaryHits:readonly number[];
};
type EventShape={skill:string;maxHits:number;label:string;role:'distinct'|'area'};
const shapes:Readonly<Record<HansPreviewEventMechanic,EventShape>>={
 'landing-kick':{skill:'new_moon_kick',maxHits:1,label:'朔月腳・單次落地踢擊',role:'distinct'},
 'falcon-dive':{skill:'blitz_beat',maxHits:3,label:'閃電衝擊・普通俯衝',role:'distinct'},
 'normal-trap':{skill:'claymore_trap',maxHits:1,label:'爆散陷阱・單個普通陷阱爆炸',role:'area'},
 'timed-trap':{skill:'claymore_trap',maxHits:1,label:'爆散陷阱・單個定時陷阱爆炸',role:'area'},
 'warg-bite':{skill:'warg_strike',maxHits:2,label:'座狼突襲・咬擊',role:'distinct'}
};
/** The target limit is an application input bound, not a gameplay rule. */
export const HANS_PREVIEW_EXPLICIT_TARGET_LIMIT=12;
const isHit=(value:unknown,max:number):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=max;
const isBase=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>0;
/** The published values here are exact to <=2 decimal places. Accumulate in
 * integer hundredths to avoid floating artifacts e.g. 23.1 * 3. */
const baseUnits=(base:number)=>Math.round(base*100);
export function hansPreviewExplicitEvents(catalog:SkillCatalog,input:HansPreviewExplicitEventInput){
 if(!input||input.version!=='hans-preview'||typeof input.job!=='string'||typeof input.skill!=='string'||
  typeof input.mechanic!=='string'||!Object.hasOwn(shapes,input.mechanic))return null;
 const shape=shapes[input.mechanic];
 if(shape.skill!==input.skill||!Number.isSafeInteger(input.targetCount)||input.targetCount<1||
  input.targetCount>HANS_PREVIEW_EXPLICIT_TARGET_LIMIT||!Array.isArray(input.secondaryHits)||
  input.secondaryHits.length!==input.targetCount-1||!isHit(input.primaryHits,shape.maxHits))return null;
 // Array.from makes sparse arrays fail validation rather than skipping holes.
 const secondary=Array.from(input.secondaryHits);
 if(secondary.some(hits=>!isHit(hits,shape.maxHits)))return null;
 const ref=hansPublicSkillConditionReference(catalog,input.job,input.skill);
 if(!ref)return null;
 let primaryBase=ref.mainBase,secondaryBase=ref.secondaryBase;
 if(input.mechanic==='timed-trap'){
  const named=ref.additionalBases.filter(b=>b.label==='定時陷阱基傷');
  if(named.length!==1)return null;
  primaryBase=named[0].value;
 }
 if(shape.role==='area')secondaryBase=primaryBase;
 if(!isBase(primaryBase)||!isBase(secondaryBase))return null;
 const p=baseUnits(primaryBase),q=baseUnits(secondaryBase);
 // Explicit defense against treating rounded/truncated unknown source values as exact.
 if(Math.abs(p/100-primaryBase)>1e-10||Math.abs(q/100-secondaryBase)>1e-10)return null;
 const targets=[{targetIndex:0,role:'primary' as const,hits:input.primaryHits,basePerHit:primaryBase,baseTotal:input.primaryHits*p/100},
  ...secondary.map((hits,i)=>({targetIndex:i+1,role:'secondary' as const,hits,basePerHit:secondaryBase!,baseTotal:hits*q/100}))];
 const primaryBaseTotal=input.primaryHits*p/100;
 const secondaryUnits=secondary.reduce((sum,hits)=>sum+hits*q,0);
 return {channel:'hans-preview' as const,jobId:input.job,owner:ref.owner,skillId:input.skill,mechanic:input.mechanic,mechanicLabel:shape.label,
  targetCount:input.targetCount,targets,primaryBaseTotal,secondaryBaseTotal:secondaryUnits/100,
  allBaseTotal:(input.primaryHits*p+secondaryUnits)/100,
  source:ref.source,conditions:ref.conditions.slice(),
  limitation:'Lv.1 公開基傷 × 明確輸入命中次數；不含角色威力、職業、暴擊、卡片、技能成長、減傷、額外事件或時間，不能當實戰傷害／DPS。',
  fullDamage:null as null,dps:null as null};
}
