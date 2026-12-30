import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
// Independent evidence constant: the common condition registry may import
// this module as a fallback without introducing a circular import.
export const HANS_PUBLIC_MAGIC_CONDITION_SOURCE=Object.freeze({
 url:'https://ro-hans-calculator.pages.dev/#jobs',
 frame:'https://ro-hans-calculator.pages.dev/jobs?ui=9d8e1fac3179',
 checkedDate:'2026-12-30',
 sourceVersion:'HANS 公開職業技能參考（2026-12-30；頁首公告 V0.39.0）',
 channel:'hans-preview' as const
});

const ARCHIVE_SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
type Owner='warlock'|'sorcerer'|'soul_reaper';
type Element={value:'weapon'|'fire'|'water'|'wind'|'ghost'|null;source:'explicit'|'fallback'|'dynamic'|'not-applicable'};
type BaseScope='single-hit'|'one-summon-attack'|'per-tick'|'conditional'|'uncertain'|'non-damaging';
type ExplicitFlag={key:'frozen'|'cursed';multiplier:number}|{key:'souls';minimum:number;maximum:number}|{key:'target';options:readonly ('primary'|'nearby')[]}|{key:'element';options:readonly ('fire'|'water'|'wind'|'earth')[]}|{key:'orb-event';options:readonly ('contact'|'launch')[]}|{key:'target-is-boss';controlOnly:true};
type Link={name:string;availability:'same-branch'|'cross-branch-blocked'|'explicit-event-required'|'support-only';notes:string};
type Fact={
 owner:Owner;critical:boolean;double:boolean;pierce:boolean;cast:boolean;castDexThreshold:100|150|null;castOverflowPerPoint:number|null;
 mainStat:'INT'|null;element:Element;cooldown:number;
 shownBase:number|null;baseScope:BaseScope;mainBase:number|null;secondaryBase:number|null;additionalBases:readonly {label:string;value:number}[];
 nominalHitCount:number|null;description:string;conditions:readonly string[];conditionFlags:readonly ExplicitFlag[];links:readonly Link[];
};
const explicit=(value:Element['value']):Element=>({value,source:'explicit'});
const fallback=(value:Element['value']):Element=>({value,source:'fallback'});
const blocked=(name:string,notes:string):Link=>({name,availability:'cross-branch-blocked',notes});
const linked=(name:string,notes:string):Link=>({name,availability:'same-branch',notes});
const event=(name:string,notes:string):Link=>({name,availability:'explicit-event-required',notes});
const factor=(key:'frozen'|'cursed',multiplier:number):ExplicitFlag=>({key,multiplier});
const mystical=(owner:Owner,element:Element,cooldown:number,shownBase:number,baseScope:BaseScope,description:string,
 extras:{mainBase?:number;secondaryBase?:number;nominalHitCount?:number;cast?:100|150;double?:boolean;conditions?:readonly string[];additionalBases?:Fact['additionalBases'];conditionFlags?:readonly ExplicitFlag[];links?:readonly Link[]}={}):Fact=>({
 owner,critical:true,double:extras.double??true,pierce:false,cast:extras.cast!==undefined,castDexThreshold:extras.cast??null,castOverflowPerPoint:extras.cast!==undefined?.02:null,mainStat:'INT',element,cooldown,
 shownBase,baseScope,mainBase:extras.mainBase??null,secondaryBase:extras.secondaryBase??null,
 additionalBases:extras.additionalBases??(baseScope==='uncertain'?[{label:'公開基傷（每擊／整招待核）',value:shownBase}]:baseScope==='per-tick'?[{label:'每跳基傷',value:shownBase}]:[]),
 nominalHitCount:extras.nominalHitCount??null,description,conditions:extras.conditions??[],conditionFlags:extras.conditionFlags??[],links:extras.links??[]
});
const cometLink=blocked('元素法球 → 彗星術','法球實際生效後下一次彗星詠唱 −50%，但兩招分屬互斥三轉專精，正常配點不能同裝；一般、英雄、無際、單人有程式條件，團隊副本／世界王不啟用。');
const spiritLink=event('元素精靈輪替','每次實際召喚輪替火→水→風→地，12 秒、每 0.3 秒刷新。通常／英雄／單人同元素已裝備技能 ×1.03；無際動態、團隊副本 ×1.5 為另外的模式規則，不能任意選元素或相乘。');
const esLink=event('艾斯換招／靈魂收割','實際換不同艾斯技能，原生命中同一主目標後可向最多 3 個其他目標連鎖（原始 35%）；窗口 0.4–1.5 秒、最多 8 次命中。頭目靈魂疊層每 0.3 秒最多 1 層，每層 +21%，8 秒，最高 5 層 ×2.05；有已裝備艾斯帕及實際命中資料才消耗五層、按既有基準補傷。收割原始 ×7 需除職業強化倍率，並另受模式衰減；不可與 ×2.05 或一般單次值直接重乘。');
const facts:Readonly<Record<string,Fact>>={
 comet:mystical('warlock',fallback('weapon'),30,391,'single-hit','彗星命中大型敵群範圍。',{mainBase:391,nominalHitCount:1,cast:150,conditions:['範圍內實際目標另計。'],links:[cometLink]}),
 crimson_rock:mystical('warlock',explicit('fire'),9,205,'single-hit','巨岩打擊主敵群，附帶擊退及機率暈眩。',{mainBase:205,cast:100,conditions:['面板標為單體詠唱 DEX 100，但技能具範圍碰撞；周圍敵人額度未明示。']}),
 summon_spheres:mystical('warlock',explicit('fire'),10,46,'uncertain','法球環繞、接觸爆裂，終止時射向強敵。',{double:false,conditions:['三球環繞 8 秒，接觸後 1.5 秒重生；終止發射 150%，該比例的具體基準與 46 屬每次或整招皆未核對。','實際法球元素構成及擊中次數未核對。'],conditionFlags:[{key:'orb-event',options:['contact','launch']}],links:[cometLink]}),
 tetra_vortex:mystical('warlock',fallback('weapon'),10,51,'uncertain','四類元素順序打擊最強敵人並波及旁邊。',{cast:100,nominalHitCount:4,conditions:['公開基傷 51 的每段／整招層及各段元素、周圍額度未知；不可直接 ×4。'],links:[event('四重漩渦自身補傷','實際命中累計原始 5/4 段數補傷，1.3 秒後結算仍存活目標；一般、英雄、無際、單人啟用，團隊副本／世界王不啟用。非招牌增幅的額外乘數，且不需要法球或彗星。')]}),
 jack_frost:mystical('warlock',explicit('water'),9,43,'uncertain','冰霜打擊敵群三次，對已凍結者倍率提高。',{cast:100,nominalHitCount:3,conditionFlags:[factor('frozen',2)],conditions:['目標已凍結時 ×2；43 的每擊／整招未明示，條件倍率不是確定全段傷害。'],links:[linked('冰霜之霧 → 傑克冰霜','同一冰系專精可同裝；仍須確認目標實際凍結，首領免疫冰霧凍結。')]}),
 frost_misty:mystical('warlock',explicit('water'),14,10,'single-hit','冰霧直接命中並施加控制。',{mainBase:10,conditionFlags:[{key:'target-is-boss',controlOnly:true}],conditions:['凍結 1.8 秒（首領免疫），削弱 25% 五秒；不代表首領免疫直接傷害。'],links:[linked('冰霜之霧 → 傑克冰霜','可同裝，凍結結果須另查。')]}),
 elemental_spirit:mystical('sorcerer',{value:'fire',source:'dynamic'},20,68,'one-summon-attack','元素精靈跟随角色，逐次攻擊最近敵人，其他敵人受半傷。',{mainBase:68,secondaryBase:34,conditionFlags:[{key:'element',options:['fire','water','wind','earth']},{key:'target',options:['primary','nearby']}],conditions:['每次攻擊 68／附近 34；12 秒每秒攻擊，首擊時點未知，不能假設 12 擊全部命中。','圖示火元素只代表預設欄，實際元素按召喚次序。','團隊副本另有 ×1.5 動態，無須指定召喚元素、公開副本頭目係數 0；每 0.3 秒刷新、保留 0.6 秒，不當成每次精靈攻擊的固定額外增幅。'],links:[spiritLink]}),
 varetyr_spear:mystical('sorcerer',explicit('wind'),8,86,'uncertain','三支雷矛打向敵群附近。',{cast:100,nominalHitCount:3,conditions:['三支碰撞與重疊皆應逐次觀察；86 每支／整招待核。'],links:[linked('元素精靈風元素 → 瓦雷特之矛','同一專精可同裝，但必須實際召喚風元素及已裝備技能，同元素 ×1.03 只限核對模式。')]}),
 psychic_wave:mystical('sorcerer',fallback('ghost'),12,14,'uncertain','念力波持續四秒並脈衝八次。',{cast:150,nominalHitCount:8,conditions:['14 屬單跳或整招未明示，勿乘八；首擊時點、實際間隔未明示。','念屬性不屬火水風地輪替，不能自行套同元素精靈。'],links:[linked('真空極限 → 念力波','同一專精可同裝，聚怪非保證所有脈衝全中。')]}),
 vacuum_extreme:mystical('sorcerer',fallback('wind'),13,8,'single-hit','真空直接命中並聚集敵人。',{mainBase:8,conditionFlags:[{key:'target-is-boss',controlOnly:true}],conditions:['首領不受吸引；不表示免疫直接傷害。緩速 2 秒。'],links:[linked('真空極限 → 念力波','同一專精可同裝。')]}),
 fire_walk:mystical('sorcerer',explicit('fire'),10,11,'per-tick','移動路徑留下持續灼燒。',{conditions:['四秒留焰，每團火焰三次灼燒；每跳 11，火焰團數、實際停留與總命中未知。'],links:[blocked('元素精靈火元素 → 火焰步道','分屬互斥三轉專精，正常配點不可同裝；不自動套用。')]}),
 diamond_dust:mystical('sorcerer',explicit('water'),10,32,'uncertain','五次冰晶打擊範圍敵人。',{cast:150,nominalHitCount:5,conditions:['32 每擊／整招未明示；實際重疊與冰凍另核對。'],links:[blocked('元素精靈水元素 → 鑽石星塵','不同三轉專精，正常配點不可同裝；不自動套用。')]}),
 espa:mystical('soul_reaper',fallback('ghost'),6,200,'single-hit','魂槍單一直接打擊最強敵人。',{mainBase:200,nominalHitCount:1,conditionFlags:[factor('cursed',1.3)],conditions:['已詛咒目標 ×1.3；艾斯帕與靈魂詛咒分屬互斥三轉專精，須實際外部來源，不假設自己已詛咒。'],links:[esLink,blocked('靈魂詛咒 → 艾斯帕','不可正常自上詛咒；隊友／其他來源須明示。')]}),
 eswhoo:mystical('soul_reaper',fallback('ghost'),9,22,'uncertain','三波靈魂旋渦各自打擊範圍敵人。',{nominalHitCount:3,conditions:['22 每波／整招待核，不能直接乘三。'],links:[esLink]}),
 soul_curse:mystical('soul_reaper',fallback('ghost'),14,8,'single-hit','施放時直接命中並附加詛咒。',{mainBase:8,conditions:['詛咒六秒承傷 +15%，不是自身直接命中已加成。'],links:[linked('靈魂詛咒 → 詛咒爆炸','同一咒怨分支可同裝；仍須確定目標已詛咒。')]}),
 curse_explosion:mystical('soul_reaper',fallback('ghost'),10,61,'single-hit','單次爆炸造成範圍命中。',{mainBase:61,conditionFlags:[factor('cursed',1.6)],conditions:['詛咒已存在時 ×1.6；其他目標各自判斷，不將詛咒倍率誤算為整場加成。'],links:[linked('靈魂詛咒 → 詛咒爆炸','同一分支可同裝，不自動視為觸發。')]}),
 soul_collect:{owner:'soul_reaper',critical:false,double:false,pierce:false,cast:false,castDexThreshold:null,castOverflowPerPoint:null,mainStat:null,element:{value:null,source:'not-applicable'},cooldown:22,shownBase:null,baseScope:'non-damaging',mainBase:null,secondaryBase:null,additionalBases:[],nominalHitCount:null,description:'收集靈魂與角色增益，無獨立傷害。',conditions:['施放取得五魂、12 秒傷害 +10%，擊殺增兩魂，最多十魂；不自動生成傷害。'],conditionFlags:[],links:[linked('靈魂收集 → 靈魂爆炸','同一分支可搭配，爆炸實際魂數仍需明示。')]},
 soul_explosion:mystical('soul_reaper',fallback('ghost'),8,133,'conditional','消耗身上魂數攻擊最強敵人，周圍半額。',{conditionFlags:[{key:'souls',minimum:0,maximum:10},{key:'target',options:['primary','nearby']}],conditions:['圖示 133 是零魂主目標的先行基傷；0–10 魂逐格查詢，不以 133+31×魂數近似。','技能描述 30+7×魂數是另一基數層；×4.42 已計入先行版，不重乘、不倒灌 JERRY。'],additionalBases:[{label:'0 魂主目標',value:133},{label:'10 魂主目標',value:442},{label:'0 魂周圍目標',value:66.5},{label:'10 魂周圍目標',value:221}],links:[linked('靈魂收集 → 靈魂爆炸','只消耗明確記錄的靈魂數；不假設滿魂。')]})
};
/** Exact identity/ancestry gate; public notes are explanatory, never a JERRY
 * ruleset and never an inferred event, final damage, or DPS. */
export function hansPublicMagicSkillConditionReference(catalog:SkillCatalog,job:string,skill:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.sha256!==ARCHIVE_SHA||catalog.source.version!=='0.28.31'||!Object.hasOwn(facts,skill))return null;
 const fact=facts[skill],groups=jobSkillReference(catalog,job);
 const matches=groups?.flatMap(g=>g.job.id===fact.owner?g.entries.filter(e=>e.id===skill&&e.skill?.id===skill):[])??[];
 if(matches.length!==1)return null;
 return {...fact,jobId:job,skillId:skill,source:HANS_PUBLIC_MAGIC_CONDITION_SOURCE,fullDamage:null as null,dps:null as null};
}
// Directly transcribed from public #damage controls on 2026-12-30, Lv1,
// 100% power, damage/crit ×1; not a linear interpolation. 11/11 both targets.
const SOUL_MAIN=[133,164,194,225,256,287,318,349,380,411,442] as const;
const SOUL_NEARBY=[66.5,82,97,112.5,128,143.5,159,174.5,190,205.5,221] as const;
export function hansPublicSoulExplosionBase(catalog:SkillCatalog,job:string,souls:unknown,target:unknown){
 const ref=hansPublicMagicSkillConditionReference(catalog,job,'soul_explosion');
 if(!ref||typeof souls!=='number'||!Number.isSafeInteger(souls)||souls<0||souls>10||(target!=='primary'&&target!=='nearby'))return null;
 return {souls,target,base:(target==='primary'?SOUL_MAIN:SOUL_NEARBY)[souls],source:ref.source,level:1,
  baseScope:'explicit-conditional-base' as const,limitations:'公開先行單一目標基數已含基傷調整；不再乘 4.42，非實戰命中或 DPS。',fullDamage:null as null,dps:null as null};
}
