import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';

/** Independently transcribed public job-page facts, not game logic. No raw
 * third-party program, private telemetry, Coffee or JERRY parameter is copied.
 * The version marker is the site's public boost table rather than game proof. */
export const HANS_PUBLIC_MELEE_CONDITION_SOURCE=Object.freeze({
 url:'https://ro-hans-calculator.pages.dev/#jobs',
 frame:'https://ro-hans-calculator.pages.dev/jobs?ui=9d8e1fac3179',
 checkedDate:'2026-12-30', sourceVersion:'HANS 公開職業技能參考（2026-12-30；增幅表 V0.37.0）',
 channel:'hans-preview' as const,
 snapshots:Object.freeze({
  pageSha256:'9d8e1fac31796ccb19064d20d4ad7627069d484712a46c15610ca8ffa5fa7ec4',
  weaponDataSha256:'b6a591e1e98f539d3b7e2a978a76eda08046a73de24a787c08cec909ba1e0fcc',
  jobPageSha256:'9dd9e0339490cc4e281649a8ce0a5697d09f0ed7ff26c0d33cc5f0069afbc6a9',
  overflowSha256:'3ef8c2e298223b7ae71fad60fcc6654b3627f377f7a2e17686b6bbed75d34514'
 })
});
const archiveSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
type Owner='rune_knight'|'royal_guard'|'mechanic';
type Element='weapon'|'fire'|'wind'|'earth'|'holy'|'water';
type Scope='single-hit'|'conditional-hit'|'per-shot'|'unspecified'|'support';
export type HansMeleeConditionFact=Readonly<{
 owner:Owner;critical:boolean;double:boolean;pierce:boolean;cast:boolean;
 mainBase:number|null;secondaryBase:null;additionalBases:readonly {label:string;value:number}[];
 description:string;conditions:readonly string[];
 primaryStat:'STR'|null;attackElement:Element|null;elementSource:'declared'|'fallback'|null;
 baseScope:Scope;observedLv1Base:number|null;declaredEvents:number|null;secondaryRatio:number|null;
}>;
const elementLabel:Record<Element,string>={weapon:'沿用武器／轉換後屬性',fire:'火',water:'水',wind:'風',earth:'地',holy:'聖'};
function damage(owner:Owner,base:number,scope:Exclude<Scope,'support'>,element:Element,description:string,notes:readonly string[]=[],o:{fallback?:boolean;events?:number;pierce?:boolean;secondaryRatio?:number}={}):HansMeleeConditionFact{
 const fallback=!!o.fallback;
 const extra=scope==='unspecified'?[{label:'Lv.1 公開基傷欄（每段或整招口徑待核）',value:base}]:scope==='per-shot'?[{label:'每次攻擊基傷',value:base}]:[];
 return {owner,critical:true,double:true,pierce:!!o.pierce,cast:false,
  mainBase:scope==='unspecified'||scope==='per-shot'?null:base,secondaryBase:null,additionalBases:extra,description,
  conditions:[`近戰威力（STR）；攻擊屬性：${fallback?'公開站預設推定，':''}${elementLabel[element]}。`,...notes],
  primaryStat:'STR',attackElement:element,elementSource:fallback?'fallback':'declared',
  baseScope:scope,observedLv1Base:base,declaredEvents:o.events??null,secondaryRatio:o.secondaryRatio??null};
}
function support(owner:Owner,description:string,notes:readonly string[]=[]):HansMeleeConditionFact{
 return {owner,critical:false,double:false,pierce:false,cast:false,mainBase:null,secondaryBase:null,additionalBases:[],description,conditions:notes,
  primaryStat:null,attackElement:null,elementSource:null,baseScope:'support',observedLv1Base:null,declaredEvents:null,secondaryRatio:null};
}
const royalExclusion='加農矛、盾壓、大地衝擊是三轉不同互斥專精；公開程式存在連動條件，但正常配點不可同時裝備，故不列為可自動觸發。';
const mechanicExclusion='機關砲臂、臂砲位於三轉不同互斥專精；即使公開條件提到有效命中疊熱度，正常配點也不可同時裝備，不自動觸發。';
const rkExclusion='百槍刺與龍息屬三轉互斥專精；衝鋒攻擊與連刺／互擊亦為二轉互斥專精，不能假設同時裝備。';
/** Structurally compatible with existing public-condition Fact registry.
 * Unknown multi-hit base units remain extra labeled facts, never mainBase.
 * Event count is a description/registration count, not actual hits. */
export const HANS_PUBLIC_MELEE_CONDITION_FACTS:Readonly<Record<string,HansMeleeConditionFact>>=Object.freeze({
 ignition_break:damage('rune_knight',78,'single-hit','weapon','以角色為中心引發符文範圍爆炸。',['公開登錄一段；只按實際命中目標處理，未預設天賦追加區域。'],{events:1}),
 giant_growth:support('rune_knight','使用符文提供角色增益，並非獨立傷害事件。',['維持10秒：傷害 +15%、承傷 −10%；冷卻24秒。']),
 dragon_breath:damage('rune_knight',78,'conditional-hit','fire','扇形龍息攻擊最大的敵群。',['基傷欄78，按目前 HP／最大 HP 比例增傷，滿血 +30%，相同 HP 比例不直接吃 VIT。','衝鋒攻擊須有效命中、龍息已學且裝備；衝鋒間隔至少0.5秒，龍息延遲0.3秒，距前次直接龍息不足1秒會再延遲1秒一次。團隊副本、世界王不觸發。',rkExclusion]),
 dragon_howling:damage('rune_knight',10,'unspecified','weapon','周圍敵人受咆哮控制，公開基傷欄另列10。',['僵直1秒、敵方造成傷害降低20%維持5秒；公開未明示命中單位，不能自補總量。'],{fallback:true}),
 hundred_spear:damage('rune_knight',76,'unspecified','weapon','連刺最強敵人，旁邊敵人承受每槍一半傷害。',['描述五槍；50% 是主、副目標比例，76 的每槍或整招口徑未核對，不以五倍或 38 當確定基傷。','衝鋒有效命中且百槍刺裝備時立即連動；團隊副本禁用，世界王單次，一般模式頭目1.05秒後另補一槍。連續頭目命中每5次可追加2槍（相鄰命中逾0.3秒重計），須遵守實際命中／模式限制。',rkExclusion],{events:5,secondaryRatio:.5}),
 wind_cutter:damage('rune_knight',32,'single-hit','wind','旋轉武器攻擊四周敵人。',['公開登錄一段；範圍目標按實際命中，不預設全場。'],{events:1}),
 cannon_spear:damage('royal_guard',66,'single-hit','weapon','光矛穿過整排敵人。',['天生貫穿屬命中型態，公開站機率穿透溢出不適用。',royalExclusion]),
 inspiration:support('royal_guard','消耗目前 HP 5% 的角色增益。',['12秒內傷害 +12%、急速 +15；固定效果不按 VIT 放大，冷卻30秒。']),
 shield_press:damage('royal_guard',483,'single-hit','weapon','盾牌單次重擊最強敵人。',['暈眩1.2秒；無已知副目標基傷。',royalExclusion],{fallback:true,events:1}),
 prestige:support('royal_guard','防禦類角色增益。',['10秒內承傷 −20%、護甲 +1；冷卻22秒。']),
 earth_drive:damage('royal_guard',26,'unspecified','earth','圍繞角色震地並擊退命中敵人。',['公開描述、登錄均為三段；26 的每震或整招口徑不明，不自行乘三。',royalExclusion],{events:3}),
 genesis_ray:damage('royal_guard',21,'unspecified','holy','聖光朝敵群落下五次。',['對不死 ×2；角色身邊每名敵人 +1.5%，上限 +15%；需實際確認敵人與不死狀態。','五次為描述與登錄段數；21 的每段或整招口徑不明，不直接乘五。'],{events:5}),
 arms_cannon:damage('mechanic',81,'single-hit','weapon','向最大的敵群發射臂砲，範圍爆炸。',[mechanicExclusion]),
 cold_slower:damage('mechanic',10,'single-hit','water','範圍緩速並可能凍結，另有單次命中傷害。',['緩速3秒、50% 凍結1.5秒；首領不凍結。公開單次命中基傷10，不能把控制成功率乘入此值。'],{events:1}),
 flame_launcher:damage('mechanic',54,'single-hit','fire','直線火焰連續三段。',['公開明示每次火焰命中54，三段是否均命中同一目標尚待場景確認，不能默認三倍。'],{events:3}),
 neutral_barrier:support('mechanic','防禦類角色增益。',['10秒內承傷 −15%、護甲 +1、急速 +10；冷卻24秒。']),
 silver_sniper:damage('mechanic',40,'per-shot','weapon','自走砲台朝最近敵人射擊。',['持續10秒、每0.8秒射擊，公開基傷為每次攻擊40；首發時點未知，不自行計算總發數。'],{fallback:true}),
 vulcan_arm:damage('mechanic',19,'unspecified','weapon','朝最近的敵人發射五顆高速子彈。',['公開描述五發，19 每發或整招口徑不明；不能直接乘五。機率穿透溢出適用。',mechanicExclusion],{events:5,pierce:true})
});
/** Same strict archive/ancestry gate as main HANS public skill reference. */
export function hansPublicMeleeSkillConditionReference(catalog:SkillCatalog,job:string,skill:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.sha256!==archiveSha||catalog.source.version!=='0.28.31'||!Object.hasOwn(HANS_PUBLIC_MELEE_CONDITION_FACTS,skill))return null;
 const fact=HANS_PUBLIC_MELEE_CONDITION_FACTS[skill];
 const matches=jobSkillReference(catalog,job)?.flatMap(g=>g.job.id===fact.owner?g.entries.filter(e=>e.id===skill&&e.skill?.id===skill):[])??[];
 if(matches.length!==1)return null;
 return {...fact,skillId:skill,jobId:job,source:HANS_PUBLIC_MELEE_CONDITION_SOURCE};
}
