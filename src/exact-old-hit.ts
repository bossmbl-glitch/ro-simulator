/** Owner-private same-source 0.28.31 baseline midpoint, not server actual DPS.
 * Independent from JERRY legacy estimator; never stack both arithmetic paths. */
import layers from './old-client-job-factors.json' with {type:'json'};
import magic from './old-client-magic-values.json' with {type:'json'};
const soulSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
type Power='melee'|'ranged'|'magic'|'hybrid'|'max-melee-magic'|'max-all'|'max-melee-ranged';
type Descriptor={version:'0.28.31';soulSha:string;skill:string;owner:string;prePowerComponent:number;powerSelection:Power;area:boolean};
type Panel={meleeAtk?:number;rangedAtk?:number;matk?:number;damageBonus:number;bossUndead?:number;bossElite?:number;areaSkillDmgPct?:number;hybridDmgPct?:number;skillBonusPct:number};
type Context={version:'0.28.31';mainSha:string;job:string;rank:1|2|3;mode:'expedition'|'raid';target:'normal'|'elite'|'boss';undead:boolean;
 /* Baseline is a selected scenario, not inferred runtime state. Explicitly
  * confirm no active bonus buffs, target status modifiers, card/extra hook,
  * unmodeled talent area hook or charge/mirror effect; CB explicit. */
 scenario:'unmodified-direct-midpoint';cb:number;advanced:boolean;skillConditionMultiplier:number};
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const lookup=(t:unknown,j:string):number|undefined=>(t as Record<string,number>)[j];
const skillLookup=(t:unknown,j:string,s:string):number|undefined=>(t as Record<string,Record<string,number>>)[j]?.[s];
const pair=(t:unknown,j:string,s:string):number[]|undefined=>(t as Record<string,Record<string,number[]>>)[j]?.[s];
const jobId=(j:string)=>j==='kagerou_rank3'?'kagerou':j==='rebellion_rank3'?'rebellion':j;
export function exactOldAttackPower(atk:number,rank:number){
 if(!finite(atk)||![1,2,3].includes(rank))return null;
 const x=atk/15.46,first=1+.045*x*x;
 return rank===1?first:Math.max(1+.0075*x*x*x,1.5*first);
}
type KnownMagic=keyof typeof magic;
export function exactOldMagicDescriptor(skill:string):Descriptor|null{
 if(!Object.hasOwn(magic,skill))return null;
 const row=magic[skill as KnownMagic];
 if(!finite(row.prePowerReferenceComponent)||!row.powerSelection||!['melee','ranged','magic','hybrid','max-melee-magic','max-all','max-melee-ranged'].includes(row.powerSelection))return null;
 // Heal requires grace explicit, Ruwach requires hit event, all condition
 // multipliers are handled only through explicit scenario arguments below.
 return {version:'0.28.31',soulSha,skill,owner:row.owner,prePowerComponent:row.prePowerReferenceComponent,powerSelection:row.powerSelection as Power,area:row.areaSkillDamageFactorApplies};
}
/** Caller must pass exact verified skill descriptor and actual job ancestry.
 * Descriptor can come from other independently SHA-pinned physical families.
 * Do not pass a JERRY legacy base or complete calculated hit. */
export function estimateExactOldClientHit(desc:Descriptor,panel:Panel,ctx:Context,ownerInAncestry:boolean){
 if(desc.version!=='0.28.31'||desc.soulSha!==soulSha||ctx.version!=='0.28.31'||ctx.mainSha!==layers.sourceSHA||ownerInAncestry!==true||
  ctx.scenario!=='unmodified-direct-midpoint'||!['expedition','raid'].includes(ctx.mode)||!['normal','elite','boss'].includes(ctx.target)||
  typeof ctx.undead!=='boolean'||typeof ctx.advanced!=='boolean'||!finite(ctx.cb)||ctx.cb<1||ctx.cb>2.5||
  !finite(ctx.skillConditionMultiplier)||!finite(desc.prePowerComponent)||desc.prePowerComponent<=0||
  !finite(panel.damageBonus)||!finite(panel.skillBonusPct))return null;
 const boss=ctx.target==='boss',elite=ctx.target==='elite',needUndead=boss||ctx.undead,needElite=boss||elite;
 if(needUndead&&!finite(panel.bossUndead)||needElite&&!finite(panel.bossElite)||desc.area&&!finite(panel.areaSkillDmgPct))return null;
 const atk=desc.powerSelection==='melee'?panel.meleeAtk:desc.powerSelection==='ranged'?panel.rangedAtk:desc.powerSelection==='magic'?panel.matk:
  desc.powerSelection==='max-melee-magic'&&finite(panel.meleeAtk)&&finite(panel.matk)?Math.max(panel.meleeAtk,panel.matk):
  desc.powerSelection==='max-melee-ranged'&&finite(panel.meleeAtk)&&finite(panel.rangedAtk)?Math.max(panel.meleeAtk,panel.rangedAtk):
  desc.powerSelection==='max-all'&&finite(panel.meleeAtk)&&finite(panel.rangedAtk)&&finite(panel.matk)?Math.max(panel.meleeAtk,panel.rangedAtk,panel.matk):
  desc.powerSelection==='hybrid'&&finite(panel.rangedAtk)&&finite(panel.matk)&&finite(panel.hybridDmgPct)?panel.rangedAtk+panel.matk:undefined;
 if(!finite(atk))return null;
 const power=exactOldAttackPower(atk,ctx.rank);if(power===null)return null;
 const powerFactor=power*(desc.powerSelection==='hybrid'?1+panel.hybridDmgPct!/100:1)*(desc.area?1+panel.areaSkillDmgPct!/100:1);
 const j=jobId(ctx.job),idx=ctx.mode==='raid'?0:1,co=lookup(ctx.mode==='raid'?layers.ER:layers.ES,j)??lookup(layers.M,j)??1;
 const skillFactor=pair(layers.K,j,desc.skill)?.[idx]??1,bossTable=needElite?skillLookup(layers.S,j,desc.skill)??1:1;
 const advanced=ctx.advanced?(pair(layers.A,j,desc.skill)?.[idx]??1):1;
 const basicFactor=skillLookup(layers.B,j,desc.skill)??1;
 const bossUndead=needUndead?1+panel.bossUndead!/100:1,bossElite=needElite?1+panel.bossElite!/100:1;
 const factors={power:powerFactor,skillBonus:1+panel.skillBonusPct/100,roleDamage:1+panel.damageBonus/100,jobGlobal:co,jobSkill:skillFactor,jobBoss:bossTable,jobAdvanced:advanced,jobBasic:basicFactor,runtimeCB:ctx.cb,bossUndead,bossElite,skillCondition:ctx.skillConditionMultiplier,randomMidpoint:1};
 const numeric=desc.prePowerComponent*Object.values(factors).reduce((a,b)=>a*b,1);
 if(!Number.isFinite(numeric))return null;
 return {normal:Math.max(1,Math.round(numeric)),unrounded:numeric,prePowerComponent:desc.prePowerComponent,factors,sourceVersion:'0.28.31',soulSha,mainSha:layers.sourceSHA,scope:'explicit-old-client-baseline-midpoint-not-live',fullDps:null as null};
}

/** Record exactly the arithmetic already used at native historical settlement.
 * The caller can persist these plain operands without running a second model. */
export function historicalNativeOperand(hit:NonNullable<ReturnType<typeof estimateExactOldClientHit>>){
 return {sourceVersion:hit.sourceVersion,sourceSha:hit.mainSha,baseComponent:hit.prePowerComponent,factors:hit.factors,unrounded:hit.unrounded,rounding:'nearest-min-one' as const};
}
