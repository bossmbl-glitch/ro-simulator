import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';

const archiveSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
/** Independently observed public HANS #jobs cards, 2026-12-30. The page
 * announces V0.39.0, which is not proof of actual game-runtime equivalence.
 * Never import these facts into JERRY or assume a generic event count. */
export const HANS_PUBLIC_SPECIAL_CONDITION_SOURCE=Object.freeze({
 url:'https://ro-hans-calculator.pages.dev/#jobs',
 frame:'https://ro-hans-calculator.pages.dev/jobs?ui=9d8e1fac3179',
 checkedDate:'2026-12-30',
 sourceVersion:'HANS 公開職業技能參考（2026-12-30；頁首公告 V0.39.0）',
 channel:'hans-preview' as const
});
type Flag=boolean|null;
type NamedBase={label:string;value:number};
type BaseUnit='reference-hit'|'wave'|'projectile'|'explosion'|'selected-branch'|'per-talent-level-tick'|'none';
type PowerType='ranged'|'ranged-plus-magic'|'conditional-ranged'|'none';
type Branch={id:string;label:string;base:number|null;condition:string;target:'primary'|'secondary'|'area'|'unknown';valueBasis:'displayed-base'|'derived-reference'|'not-verified'};
type Fact={
 owner:string;critical:Flag;double:Flag;pierce:Flag;cast:Flag;
 mainBase:number|null;secondaryBase:number|null;additionalBases:readonly NamedBase[];
 description:string;conditions:readonly string[];
 baseUnit:BaseUnit;powerType:PowerType;castDex:number|null;
 branches:readonly Branch[];
};
type Params=Partial<Pick<Fact,'critical'|'double'|'pierce'|'cast'|'secondaryBase'|'additionalBases'|'baseUnit'|'powerType'|'castDex'|'branches'>>;
const attack=(owner:string,mainBase:number|null,description:string,conditions:readonly string[]=[],p:Params={}):Fact=>({
 owner,critical:true,double:true,pierce:false,cast:false,mainBase,secondaryBase:null,additionalBases:[],description,conditions,baseUnit:'reference-hit',powerType:'ranged',castDex:null,branches:[],...p
});
const support=(owner:string,description:string):Fact=>({
 owner,critical:false,double:false,pierce:false,cast:false,mainBase:null,secondaryBase:null,additionalBases:[],description,conditions:[],baseUnit:'none',powerType:'none',castDex:null,branches:[]
});
const facts:Readonly<Record<string,Fact>>={
 fire_dance:attack('rebellion_rank3',54,'旋轉向四周開槍。',['描述兩輪，公開試算器的兩次全中僅為假設；不當作保證命中。']),
 round_trip:attack('rebellion_rank3',57,'子彈向外射出再返回。',['12 發子彈，各有貫穿及擊退；去程、回程實際命中待核。'],{pierce:true,baseUnit:'projectile'}),
 crimson_marker:attack('rebellion_rank3',311,'先對最強敵人射擊並留下標記。',['標記十秒且承傷 +15%；龍尾可引爆。承傷增益不自動套回初始一擊。']),
 dragon_tail:attack('rebellion_rank3',null,'引爆標記敵人或在未標記時攻擊最強敵人。',['最多 3 名標記敵人；四種分支擇一計單次，不可混作同一目標全部命中。','無標記主目標為已標記的 60%，各自周圍為對應主基傷的 40%。'],{
  baseUnit:'selected-branch',
  additionalBases:[{label:'未標記主目標基傷',value:295.8},{label:'已標記主目標基傷',value:493},{label:'未標記濺射基傷',value:118.32},{label:'已標記濺射基傷',value:197.2}],
  branches:[
   {id:'unmarked-primary',label:'無標記主目標',base:295.8,condition:'沒有標記',target:'primary',valueBasis:'displayed-base'},
   {id:'marked-primary',label:'已標記主目標',base:493,condition:'已標記',target:'primary',valueBasis:'displayed-base'},
   {id:'unmarked-splash',label:'無標記濺射',base:118.32,condition:'未標記主目標的周圍',target:'secondary',valueBasis:'displayed-base'},
   {id:'marked-splash',label:'已標記濺射',base:197.2,condition:'已標記主目標的周圍',target:'secondary',valueBasis:'displayed-base'}
  ]}),
 hammer_of_god:attack('rebellion_rank3',1200,'雷擊最強敵人並波及附近。',['一般主基傷 1200，附近為 40%。','命中被標記的敵人 ×1.5，且只算一次；未核對標記倍率是否傳至濺射。','暈眩 1 秒。'],{
  baseUnit:'selected-branch',
  additionalBases:[{label:'未標記周圍基準（40% 推算）',value:480},{label:'已標記主命中基準（×1.5）',value:1800}],
  branches:[
   {id:'unmarked-primary',label:'主目標一般雷擊',base:1200,condition:'沒有額外標記',target:'primary',valueBasis:'displayed-base'},
   {id:'marked-primary',label:'主目標已標記雷擊',base:1800,condition:'已標記且倍率只計一次',target:'primary',valueBasis:'derived-reference'},
   {id:'unmarked-splash',label:'一般周圍雷擊',base:480,condition:'未標記分支，1200×0.4',target:'secondary',valueBasis:'derived-reference'},
   {id:'marked-splash',label:'已標記周圍雷擊',base:null,condition:'來源尚未說明標記是否影響周圍',target:'secondary',valueBasis:'not-verified'}
  ]}),
 howling_mine:attack('rebellion_rank3',83,'將地雷射向敵人並延遲爆炸。',['描述 3 名隨機敵人；附近可能受波及，重疊與命中數不推定。'],{baseUnit:'explosion'}),
 swirling_petal:attack('kagerou_rank3',50,'風魔手裏劍在聚集敵群上方旋轉。',['描述迴旋五圈，公開試算的五次全中僅為假設。']),
 spirit_charm:attack('kagerou_rank3',291,'火符施放時周身爆炸。',['半徑 110；之後十二秒傷害 +15%、急速 +10，後續增益另計。','遠程 ATK＋MATK 混合，兩者合成公式未核對。'],{double:false,baseUnit:'explosion',powerType:'ranged-plus-magic'}),
 kunai_explosion:attack('kagerou_rank3',83,'苦無延遲引爆並擊退周圍敵人。',[],{baseUnit:'explosion'}),
 kunai_splash:attack('kagerou_rank3',88,'從八方向擲出苦無。',['共 16 把、每方向 2 把；每把可貫穿一個敵人，不保證 16 次命中。'],{pierce:true,baseUnit:'projectile'}),
 cross_slash:attack('kagerou_rank3',90,'對最強敵人十字連斬。',['描述兩刀；五秒承傷 +15%，後續承傷增益另計。']),
 shadow_warrior:attack('kagerou_rank3',65,'影分身對最強敵人連斬。',['65 是影子每次命中基傷；描述三刀，之後八秒暴擊 +10%。']),
 severe_rainstorm:attack('minstrel',49,'聚集敵群上方降下多波箭雨。',['描述十波，圓形範圍命中分開；公開十次全中結果僅為假設。'],{baseUnit:'wave'}),
 windmill_rush:support('minstrel','輔助歌曲，公開卡片不列直接基傷。'),
 great_echo:attack('minstrel',11,'周身三道聲波。',['每波獨立命中；四秒內承傷 +10%。公開三次全中僅為假設。'],{baseUnit:'wave'}),
 frigg_song:support('minstrel','治療及防禦輔助歌，公開卡片不列直接基傷。'),
 reverberation:attack('minstrel',57,'樂器放下後引發範圍聲波。',['57 是音波每次命中基傷；描述兩次爆炸，首爆有暈眩機率。']),
 metallic_sound:attack('minstrel',170,'最強敵人受到兩段聲波。',['事前已暈眩才增傷 50%，與命中後造成暈眩不同。']),
 triple_action:attack('gunslinger',20,'扇形三發射擊。',['實際彈道命中數待核。'],{pierce:true,baseUnit:'projectile'}),
 rapid_shower:attack('gunslinger',10,'朝最近敵人連續開槍。',['公開卡片未提供可直接代入的全中段數。'],{pierce:true,baseUnit:'projectile'}),
 spread_attack:attack('gunslinger',26,'向周身敵人霰彈轟擊。'),
 desperado:attack('gunslinger',18.4,'朝周圍多方向射擊。',['不自動推定每輪或各方向命中。']),
 ground_drift:attack('gunslinger',34,'敵群中引爆榴彈。',['範圍詠唱，公開施法速度 DEX 門檻 150。'],{cast:true,castDex:150,baseUnit:'explosion'}),
 tracking:attack('gunslinger',105,'瞄準最強敵人射擊。',['單體詠唱，公開施法速度 DEX 門檻 100。'],{cast:true,castDex:100}),
 shuriken:attack('ninja',27.5,'投擲可貫穿的手裏劍。',[],{pierce:true,baseUnit:'projectile'}),
 kunai:attack('ninja',15,'扇形擲出苦無。',['投射數與實際命中數待核。'],{pierce:true,baseUnit:'projectile'}),
 huuma:attack('ninja',37,'巨大手裏劍往返，原生可貫穿。',['原生貫穿不等同穿透溢出適用；單體詠唱 DEX 100。'],{cast:true,castDex:100}),
 flaming_petals:attack('ninja',20,'敵群上方落下火焰花瓣。',['遠程 ATK＋MATK 混合，合成公式未核對；範圍詠唱 DEX 150。'],{cast:true,castDex:150,powerType:'ranged-plus-magic'}),
 lightning_strike:attack('ninja',32,'周身風屬性電擊。',['遠程 ATK＋MATK 混合，合成公式未核對；範圍詠唱 DEX 150。'],{cast:true,castDex:150,powerType:'ranged-plus-magic'}),
 arrow_vulcan:attack('bard',27,'對最近敵人快速射出箭矢。',['描述五箭，實際命中數待核。'],{pierce:true,baseUnit:'projectile'}),
 dissonance:attack('bard',36,'周身多波不協和音符。',['描述四波；公開四次全中僅為假設。'],{baseUnit:'wave'}),
 lullaby:support('bard','控制敵人的歌曲，公開卡片無直接基傷。'),
 lokis_veil:attack('bard',null,'帷幕使範圍內敵人致盲及虛弱；傷害須另點天賦。',['利刃面紗才啟用遠程傷害；天賦每級基傷 5，每半秒命中一次。','公開暴擊及雙重顯示 △（條件適用）；未選天賦不算傷害。'],{
  critical:null,double:null,powerType:'conditional-ranged',baseUnit:'per-talent-level-tick',
  additionalBases:[{label:'利刃面紗每級、每半秒基傷',value:5}]
 }),
 drum_battlefield:support('bard','戰鼓增益，公開卡片無直接基傷。'),
 siegfried:support('bard','防禦增益，公開卡片無直接基傷。')
};
/** Overflow threshold and integer step are visible public reference labels,
 * not server-confirmed outcome. Unknown/conditional flags are not enabled. */
function overflow(flag:Flag,threshold:number,increment:number,unit:'percentage-point'|'dex-point'){
 return {applicable:flag,threshold:flag===false?null:threshold,increment:flag===false?null:increment,unit:flag===false?null:unit};
}
export function hansPublicSpecialSkillConditions(catalog:SkillCatalog,job:string,skill:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.sha256!==archiveSha||catalog.source.version!=='0.28.31'||!Object.hasOwn(facts,skill))return null;
 const fact=facts[skill], groups=jobSkillReference(catalog,job);
 const matches=groups?.flatMap(g=>g.job.id===fact.owner?g.entries.filter(e=>e.id===skill&&e.skill?.id===skill):[])??[];
 if(matches.length!==1)return null;
 return {...fact,skillId:skill,jobId:job,source:HANS_PUBLIC_SPECIAL_CONDITION_SOURCE,
  overflow:{
   critical:overflow(fact.critical,100,0.05,'percentage-point'),
   double:overflow(fact.double,100,0.05,'percentage-point'),
   pierce:overflow(fact.pierce,75,0.05,'percentage-point'),
   cast:fact.castDex!==null?overflow(fact.cast,fact.castDex,0.02,'dex-point'):{applicable:fact.cast,threshold:null,increment:null,unit:null}
  }
 };
}
