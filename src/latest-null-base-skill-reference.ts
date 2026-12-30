import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
const definitions={
 bowling_bash:{job:'knight',cooldown:6,source:'wiki-review',text:'用巨劍連擊最近敵人兩次並擊飛。後方敵人也會被擊退，並受到該次打擊 60% 的傷害。',kind:'relative-damage',coefficient:.6},
 charge_attack:{job:'knight',cooldown:9,source:'wiki-review',text:'騎乘時衝向約 6 公尺內最強的敵人，命中後使其暈眩。衝鋒距離越長，傷害越高，最高為 2 倍。',kind:'maximum-only',maxMultiplier:2},
 heal:{job:'acolyte',cooldown:5.5,source:'wiki-review',text:'釋放光波傷害周圍敵人，對不死系造成 2 倍傷害。同時治癒自己與畫面內隊友，並各自額外回復最大 HP 的 5%。溢出的治療可存為恩典，讓下一次治癒術造成額外傷害，基礎上限為 +100%。',kind:'mixed-relative',undeadMultiplier:2,extraHpFraction:.05,overflowCap:1},
 auto_guard:{job:'crusader',cooldown:26,source:'hans-registered',text:'12 秒內，盾牌會格擋 25% 受到的攻擊（完全無傷）。需要盾牌。',kind:'support',duration:12,blockChance:.25},
 chemical_protection:{job:'alchemist',cooldown:26,source:'hans-registered',text:'15 秒內受到的傷害減少 12%，並獲得 +1 護甲。',kind:'support',duration:15,incomingReduction:.12,armor:1},
 concentration:{job:'archer',cooldown:20,source:'hans-registered',text:'10 秒內：AGI（敏捷） 與 DEX（靈巧） +12%。',kind:'support',duration:10,agiBonus:.12,dexBonus:.12},
 endure:{job:'swordsman',cooldown:18,source:'wiki-review',text:'8 秒內受到的傷害降低 24%。',kind:'support',duration:8,incomingReduction:.24},
 impositio:{job:'priest',cooldown:24,source:'hans-registered',text:'持續 15 秒，傷害增加 10%。',kind:'support',duration:15,damageBonus:.10},
 detecting:{job:'hunter',cooldown:15,source:'hans-registered',text:'你的獵鷹標記視野內最強的 3 名敵人：6 秒內受到的傷害提高 20%。',kind:'support',duration:6,targets:3,incomingIncrease:.20},
 divest_weapon:{job:'rogue',cooldown:13,source:'hans-registered',text:'卸除附近最強的 2 名敵人的武器：8 秒內造成的傷害減少 35%。',kind:'support',duration:8,targets:2,outgoingReduction:.35},
 cloaking:{job:'assassin',cooldown:18,source:'hans-registered',text:'隱形 4 秒：敵人碰不到你，移動速度提高 20%，傷害提高 20%。',kind:'support',duration:4,moveBonus:.2,damageBonus:.2},
 fear_breeze:{job:'ranger',cooldown:22,source:'hans-registered',text:'10 秒內：急速 +15（所有技能冷卻變快）、暴擊 +6%。',kind:'support',duration:10,haste:15,critChance:.06},
 sn_limit_break:{job:'super_novice',cooldown:40,source:'hans-registered',text:'10 秒內所有技能傷害 +20%、急速 +10 點（冷卻 −10%）。',kind:'support',duration:10,skillDamageBonus:.2,haste:10,displayedCooldownNote:'急速+10（冷卻−10%），不可另重複計入'},
 weapon_perfection:{job:'blacksmith',cooldown:24,source:'hans-registered',text:'14 秒內傷害提高 12%，對頭目與菁英怪再提高 20%。',kind:'support',duration:14,damageBonus:.12,bossEliteBonus:.2},
 oratio:{job:'arch_bishop',cooldown:12,source:'hans-registered',text:'對最大的一群敵人祈禱：範圍內全部 6 秒內受到的傷害 +20%（任何人打都算）、緩速 2 秒，並受到少量聖屬性傷害。',kind:'mixed-relative',duration:6,incomingIncrease:.20,slowDuration:2},
 soul_curse:{job:'soul_reaper',cooldown:14,source:'hans-registered',text:'詛咒最大的一群敵人 6 秒：他們受到的所有傷害 +15%（詛咒爆炸、艾斯帕 打他們更痛），並立刻受到少量傷害。',kind:'mixed-relative',duration:6,incomingIncrease:.15},
 auto_shadow_spell:{job:'shadow_chaser',cooldown:22,source:'hans-registered',text:'10 秒內，你的技能每次打中敵人都有 20% 機率追加一發抄來的火箭術、冰箭術或雷擊術。',kind:'candidate-proc',duration:10,chance:.20},
 hindsight:{job:'sage',cooldown:22,source:'hans-registered',text:'10 秒內，每次普通攻擊有 45% 機率對目標施放火箭術、冰箭術或雷擊術（隨 MATK（魔法攻擊力） 提升）。',kind:'candidate-proc',duration:10,chance:.45},
 elemental_spirit:{job:'sorcerer',cooldown:20,source:'hans-registered',text:'召喚一隻元素精靈跟著你 12 秒，每秒攻擊最近的敵人（旁邊的敵人受到一半傷害）。每次施放換下一種元素：火、水（緩速）、風（機率暈眩）、地（擊退）。',kind:'relative-damage',duration:12,adjacentMultiplier:.5},
 dragon_breath:{job:'rune_knight',cooldown:9,source:'hans-registered',text:'你的龍朝最大的一群敵人噴出扇形火焰。你的 HP 越滿火越猛（滿血 +30% 傷害）。',kind:'relative-damage',fullHpMultiplier:1.3}
} as const;
type Id=keyof typeof definitions;const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const unknown=(reason:string)=>({status:'unknown' as const,reason,actualDamage:null,dps:null});
/** Explicit role skill conditions from the verified checkpoint containing archived 0.28.31 skill registrations.
 * No reconstruction of missing base damage, no learned-state guesses or automatic runtime. */
export function prepareLatestNullBaseSkills(snapshot:GameReleaseSnapshot,profession:ReleaseBundle){
 if(!isJerryReferenceCheckpoint(snapshot))return null;
 const data=profession['public/data/skills.json'];
 if(!object(data)||!object(data.source)||data.source.version!=='0.28.31'||data.source.sha256!=='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c'||!Array.isArray(data.skills)||data.skills.length!==246||!Array.isArray(data.jobs)||data.jobs.length!==40||data.skills.filter(x=>object(x)&&x.baseDamage===null).length!==113)return null;
 for(const [id,def] of Object.entries(definitions)){
  const skill=data.skills.filter(x=>object(x)&&x.id===id),job=data.jobs.filter(x=>object(x)&&x.id===def.job&&Array.isArray(x.skills)&&x.skills.includes(id));
  if(skill.length!==1||job.length!==1||!object(skill[0])||skill[0].baseDamage!==null||skill[0].cooldown!==def.cooldown||skill[0].description!==def.text||skill[0].descriptionSource!==def.source)return null;
 }
 return {
 ids:Object.keys(definitions) as Id[],
 describe(id:Id){const d=definitions[id];return d?{...d,sourceVersion:'0.28.31',registeredBase:null,actualDamage:null,dps:null,referenceOnly:true as const}:null;},
 evaluate(input:{id:Id;ownerJobConfirmed:true;eventConfirmed:true;ordinaryModeConfirmed:true;basis?:number;basisConfirmed?:true;targetConfirmed?:true;targetUndead?:boolean;maxHp?:number;shieldEquipped?:boolean;roll?:number;targetIds?:readonly string[];rideConfirmed?:true;activeWindowConfirmed?:true;targetBossOrElite?:boolean;eventKind?:'skill-hit'|'basic-attack';sourceEventConfirmed?:true;hpRatio?:number;primaryTargetId?:string;summonAttackConfirmed?:true}){
  const d=definitions[input?.id];if(!d||input.ownerJobConfirmed!==true||input.eventConfirmed!==true||input.ordinaryModeConfirmed!==true)return unknown('技能所屬職業、事件與模式待確認');
  let result:Record<string,unknown>;
  switch(input.id){
   case 'bowling_bash':
    if(input.basisConfirmed!==true||input.targetConfirmed!==true||!finite(input.basis))return unknown('需實測該次主打擊及後方實際命中的敵人');
    result={secondaryHit:input.basis*.6,documentedPrimaryHitCount:2};break;
   case 'charge_attack':
    if(input.rideConfirmed!==true)return unknown('需確認騎乘與實際衝鋒');
    result={maximumMultiplier:2,distanceCurve:null};break;
   case 'heal':
    if(input.basisConfirmed!==true||!finite(input.basis)||typeof input.targetUndead!=='boolean'||!finite(input.maxHp)||input.maxHp<=0)return unknown('需明確基礎傷害、敵人屬性、最大HP；治療量不可由傷害推得');
    result={relativeHit:input.basis*(input.targetUndead?2:1),extraHealGrant:input.maxHp*.05,graceCap:1};break;
   case 'auto_guard':
    if(input.shieldEquipped!==true||input.activeWindowConfirmed!==true||!finite(input.roll)||input.roll>=1)return unknown('需確認盾牌、格擋窗與機率樣本');
    result={blocked:input.roll<.25,documentedBlockChance:.25,duration:12};break;
   case 'detecting':
   case 'divest_weapon':{
    const targets=input.targetIds,cap=input.id==='detecting'?3:2;
    if(input.activeWindowConfirmed!==true||input.targetConfirmed!==true||!Array.isArray(targets)||targets.length>cap||targets.some(x=>typeof x!=='string'||!x.trim())||new Set(targets).size!==targets.length)return unknown('需確認技能作用窗和實際目標；不推定最強敵人選擇');
    result=input.id==='detecting'?{targets:[...targets],duration:6,incomingIncrease:.2}:{targets:[...targets],duration:8,outgoingReduction:.35};break;
   }
   case 'weapon_perfection':
    if(input.activeWindowConfirmed!==true||typeof input.targetBossOrElite!=='boolean')return unknown('需確認增益窗與是否頭目／菁英');
    result={damageBonus:.12,bossEliteBonus:input.targetBossOrElite?.2:0,combinedMultiplier:null,duration:14};break;
   case 'oratio':
   case 'soul_curse':{
    const targets=input.targetIds;
    if(input.activeWindowConfirmed!==true||input.targetConfirmed!==true||!Array.isArray(targets)||!targets.length||targets.some(x=>typeof x!=='string'||!x.trim())||new Set(targets).size!==targets.length)return unknown('需確認被標記的實際目標及有效期間');
    result=input.id==='oratio'?{targets:[...targets],duration:6,incomingIncrease:.2,slowDuration:2,initialDamage:null}:{targets:[...targets],duration:6,incomingIncrease:.15,initialDamage:null};break;}
   case 'auto_shadow_spell':
   case 'hindsight':{
    const required=input.id==='auto_shadow_spell'?'skill-hit':'basic-attack',chance=input.id==='auto_shadow_spell'?.2:.45;
    if(input.activeWindowConfirmed!==true||input.sourceEventConfirmed!==true||input.eventKind!==required||!finite(input.roll)||input.roll>=1)return unknown('需確認有效期間、確切來源事件、機率樣本；不推定衍生事件再次觸發');
    result={candidateTriggered:input.roll<chance,chance,duration:10,spellChoice:null,additionalDamage:null};break;}
   case 'elemental_spirit':{
    const targets=input.targetIds;
    if(input.activeWindowConfirmed!==true||input.summonAttackConfirmed!==true||input.targetConfirmed!==true||input.basisConfirmed!==true||!finite(input.basis)||typeof input.primaryTargetId!=='string'||!input.primaryTargetId.trim()||!Array.isArray(targets)||targets.some(t=>typeof t!=='string'||!t.trim()||t===input.primaryTargetId)||new Set(targets).size!==targets.length)return unknown('需確認召喚物實際攻擊、主目標與旁側目標及單次基準');
    result={adjacent:targets.map(targetId=>({targetId,damage:input.basis!*.5})),duration:12,attackInterval:1,actualCount:null};break;}
   case 'dragon_breath':
    if(input.targetConfirmed!==true||input.hpRatio!==1)return unknown('只有滿血加成已明示，非滿血曲線未知');
    result={fullHpMultiplier:1.3};break;
   default:
    if(input.activeWindowConfirmed!==true)return unknown('需確認技能增益仍有效');
    result={...d,actualDamage:null};break;
  }
  return {status:'reference' as const,id:input.id,result,actualDamage:null,dps:null,sourceVersion:'0.28.31',liveGameVerified:false as const};
 }};
}
