import {CURRENT_MODEL} from './equipment-comparison.ts';
import {resolveDifficultyForModel} from './difficulty-rule-comparison.ts';
import {cardOptions,characterCardMetrics} from './card-loadout.ts';
import {evaluateLoadoutGear,loadoutGearScores,totalGearMetrics} from './loadout-equipment.ts';
import {isStatPlan,liveStatPlan,projectedPanel,type StatPlan} from './loadout-attributes.ts';
import {loadoutTalentEffects} from './loadout-talents.ts';
import type {TalentCatalog} from './talents.ts';
import {cutterDirect,cutterRecord} from './rolling-cutter.ts';
import {isRecordedSkillLevels,type RecordedSkillLevels} from './recorded-skill-levels.ts';
import {isDummyPreferences,type DummyPreferences} from './dummy-preferences.ts';
import {resolveEquipment,weaponCandidates,type WeaponPlan,type WeaponPlans} from './weapon-plans.ts';
import type {Card,Equipment,LapRules,Stage} from './types.ts';
import type {VersionRegistry} from './version-core.ts';
type RoleVersionScheme=WeaponPlan&{job:string;statPlan?:StatPlan;talentBuilds?:Record<string,string>;
 recordedSkillLevels?:RecordedSkillLevels;dummyPreferences?:DummyPreferences};
export type RoleVersionDraft=RoleVersionScheme&{weaponPlans?:WeaponPlans<RoleVersionScheme>};
type NumericComparison={a:number;b:number;delta:number};
type PanelComparison={status:'unknown';reason:string}|{status:'modeled';values:Record<string,NumericComparison>;
 conditional:number;direct:{status:'unknown';reason:string}|{status:'modeled';level:number;mode:'raid'|'expedition';boss:boolean;normal:NumericComparison;critical:NumericComparison}};
const pair=(a:number,b:number):NumericComparison=>({a,b,delta:b-a});
const projected=(p:ReturnType<typeof projectedPanel>)=>({'近戰 ATK':p.meleeAtk,'遠程 ATK':p.rangedAtk,'MATK':p.matk,'DEF':p.def,
 'STR':p.stats.str,'AGI':p.stats.agi,'VIT':p.stats.vit,'INT':p.stats.int,'DEX':p.stats.dex,'LUK':p.stats.luk,
 '傷害加成 %':p.damageBonus,'暴擊率 %':p.crit,'暴擊倍率':p.critMult,'雙重施放 %':p.doubleCast,'急速':p.haste});
function panelImpact(draft:RoleVersionDraft,current:ReturnType<typeof resolveEquipment>,effectsA:string[][],effectsB:string[][],catalog:TalentCatalog|null):PanelComparison{
 if(!isStatPlan(draft.statPlan))return {status:'unknown',reason:'未保存可核對的素質配置'};
 const packed=draft.talentBuilds?.[draft.job]??'';
 if(packed&&(!catalog||!catalog.jobs.some(job=>job.job===draft.job)))return {status:'unknown',reason:'已保存天賦配置，但現行天賦資料尚無法核對'};
 const talents=loadoutTalentEffects(catalog,draft.job,packed);
 if(talents.error)return {status:'unknown',reason:'已保存天賦配置無法核對'};
 const cards=characterCardMetrics(current.slots.map(slot=>slot.current));
 const plan=liveStatPlan(draft.statPlan,draft.job);
 const a=projectedPanel(plan,cards,totalGearMetrics([...effectsA,...current.setEffects]),talents.totals,draft.job);
 const b=projectedPanel(plan,cards,totalGearMetrics([...effectsB,...current.setEffects]),talents.totals,draft.job);
 const left=projected(a),right=projected(b),values=Object.fromEntries(Object.keys(left).map(key=>[key,pair(left[key as keyof typeof left],right[key as keyof typeof right])]));
 if(!Object.values(values).every(v=>[v.a,v.b,v.delta].every(Number.isFinite)))return {status:'unknown',reason:'面板模型數值超出可核對範圍'};
 let direct:Extract<PanelComparison,{status:'modeled'}>['direct']={status:'unknown',reason:'此職業／技能或明確等級／木樁情境未接入；不以零代替'};
 const p=draft.dummyPreferences,recorded=isRecordedSkillLevels(draft.recordedSkillLevels)&&cutterRecord({modelId:CURRENT_MODEL,job:draft.job,skill:'rolling_cutter'},draft.recordedSkillLevels);
 if(recorded&&'level' in recorded&&recorded.level!==undefined&&isDummyPreferences(p)&&!p.signature){
  const bonus=current.gearSkillDamage.filter(effect=>effect.id==='rolling_cutter').reduce((sum,effect)=>sum+effect.bonus,0)+(talents.totals.get('skillDamage:rolling_cutter')??0);
  const hit=(stats:typeof a)=>cutterDirect({modelId:CURRENT_MODEL,job:draft.job,skill:'rolling_cutter',level:recorded.level!,mode:p.mode,stats,bonus,signature:1,boss:p.boss,measuredHit:0});
  const x=hit(a),y=hit(b),normal=pair(x.direct(0,false),y.direct(0,false)),critical=pair(x.direct(0,true),y.direct(0,true));
  if([normal,critical].every(v=>[v.a,v.b,v.delta].every(Number.isFinite)))direct={status:'modeled',level:recorded.level,mode:p.mode,boss:p.boss,normal,critical};
 }
 return {status:'modeled',values,conditional:talents.conditional.length,direct};
}
type Row={plan:number;status:'unconfigured'|'no-versioned-gear'|'unknown';reason:string}|{
 plan:number;status:'modeled';a:number;b:number;delta:number;knownGear:number;slots:number;partial:boolean;manual:boolean;tracked:number;panel:PanelComparison;
};
/** Sensitivity model, not a validated full game version. Card GS and non-difficulty
 * rules stay pinned to the current catalog. Ignore measured GS overwrites; use
 * exact saved quality/refine/stars and shared gear/card GS, including grip. */
export function compareRoleGs(draft:RoleVersionDraft,roleVersion:string,cards:Card[],rules:LapRules,items:ReadonlyMap<number,Equipment>,
 stages:ReadonlyMap<string,Stage>,registry:VersionRegistry<unknown>,from:string,to:string,talentCatalog:TalentCatalog|null=null):Row[]{
 const unknown=(plan:number,reason:string):Row=>({plan,status:'unknown',reason});
 if(roleVersion!==CURRENT_MODEL||!rules.jobs.some(x=>x.id===draft.job))return Array.from({length:4},(_,plan)=>unknown(plan,'保存角色規則或職業待核'));
 const itemMap=new Map(items),stageMap=new Map(stages);
 const plans=weaponCandidates(draft,draft.weaponPlans??{active:0,stored:[null,null,null,null]});
 return plans.map((plan,index):Row=>{
  if(!plan)return {plan:index,status:'unconfigured',reason:'未設定武器方案'};
  const job=rules.jobs.find(x=>x.id===plan.job);if(!job)return unknown(index,'方案職業待核');
  const cls=job.scaling==='magic'||job.scaling==='ranged'?job.scaling:'melee';
  const byKey=new Map(cardOptions(cards,rules,job.id).map(card=>[card.key,card]));
  const current=resolveEquipment(plan,itemMap,byKey,stageMap,cls);
  if(current.slots.some(slot=>plan.selected[slot.id]&&(!slot.current||slot.current.gs===null)))return unknown(index,'有效孔位有卡片版本或 GS 待核');
  let a=0,b=0,knownGear=0,tracked=0,partial=false,manual=false;
  const effectsA:string[][]=[],effectsB:string[][]=[];
  for(const part of current.equippedGear){
   if(part.blocked)continue;
   if(!part.gear){
    if(part.scores?.final!==undefined)manual=true;
    a+=part.cardGs;b+=part.cardGs;partial=true;continue;
   }
   const {item,gear,result}=part;
   if(!item||!result?.version)return unknown(index,'有效裝備 ID 或版本待核：'+part.partKey);
   manual||=!!(gear.actualGs||gear.panelStats||gear.panelVit!==undefined||gear.affixes.some(x=>!x.includes('|@')));
   const diffId=result.version.raid?result.version.difficulty:undefined;
   const left=diffId?resolveDifficultyForModel(registry,from,'difficulty:'+diffId):undefined;
   const right=diffId?resolveDifficultyForModel(registry,to,'difficulty:'+diffId):undefined;
   if(diffId){
    if(!left||!right)return unknown(index,'任一版本難度係數待核：'+diffId);
    tracked++;
   }
   const side=(coefficients:typeof left)=>{
    const evaluated=evaluateLoadoutGear(item,{...gear,panelStats:undefined,panelVit:undefined},stageMap,cls,current.grip,coefficients??undefined);
    if(evaluated.partial||!evaluated.scoreRule)return undefined;
    return {gs:loadoutGearScores(evaluated,undefined,part.cardGs).final,effects:evaluated.effects};
   };
   const x=side(left),y=side(right);
   if(x===undefined||y===undefined||!Number.isSafeInteger(x.gs)||!Number.isSafeInteger(y.gs))return unknown(index,'裝備或詞綴 GS 無法完整核對：'+part.partKey);
   a+=x.gs!;b+=y.gs!;knownGear++;effectsA.push(x.effects);effectsB.push(y.effects);
  }
  if(!tracked)return {plan:index,status:'no-versioned-gear',reason:'無已接入難度版本的有效裝備，不推定整體差額為零'};
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return unknown(index,'GS 超出可核對範圍');
  return {plan:index,status:'modeled',a,b,delta:b-a,knownGear,slots:current.equipmentCount,partial,manual,tracked,panel:panelImpact(plan,current,effectsA,effectsB,talentCatalog)};
 });
}
