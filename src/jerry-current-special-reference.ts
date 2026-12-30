import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';

const archiveSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
type Kind='melee'|'ranged'|'magic';
type Reference={kind:Kind;base:number;sourceVersion:string;notes:string};
type Entry={kind:Kind;reason:string};
const ownedJobs=new Set(['bard','minstrel','monk','sura','taekwon','star_gladiator','star_emperor','ninja','kagerou_rank3','gunslinger','rebellion_rank3','super_novice']);
const melee=(reason:string):Entry=>({kind:'melee',reason});
const ranged=(reason:string):Entry=>({kind:'ranged',reason});
/**
 * Descriptor-only, scoped to archived JERRY baseline inputs. No current-HANS
 * simulator rows, no new job balance tables and no damage engine here.
 *
 * The archive has old explicit melee tags for the monk/star routes. Where
 * labels omit a range tag, explicit arrows/guns/throwing projectiles plus the
 * physical skill and weapon family are a provisional ranged-power model.
 * Do not infer power from a target's distance or from a projectile tag alone.
 * Uncertain hybrid/stat paths and conditional base hits are deliberately absent.
 */
const direct:Readonly<Record<string,Entry>>={
 arrow_vulcan:ranged('舊技能圖鑑五箭物理投射；依弓樂系遠程威力估算'),
 // Musical auras/echoes have no explicit ranged or melee damage path in archive.
 severe_rainstorm:ranged('舊技能圖鑑箭雨物理地面傷害；依弓樂系遠程威力估算'),
 call_spirits:melee('舊圖鑑近戰標籤；只估環繞氣彈單次接觸，不算頻率'),
 finger_offensive:melee('舊圖鑑近戰標籤；只估單顆氣彈'),
 chain_combo:melee('舊圖鑑近戰物理標籤；只估單次拳擊'),
 combo_finish:melee('舊圖鑑近戰範圍物理標籤'),
 asura_strike:melee('舊圖鑑近戰技傷標籤；估單擊，不估距離或詠唱增益'),
 skynet_blow:melee('舊圖鑑近戰物理標籤；只估一波'),
 knuckle_arrow:melee('舊圖鑑近戰標籤，即使可飛行；只估單擊'),
 solar_burst:melee('舊圖鑑近戰範圍物理標籤'),
 full_moon_kick:melee('舊圖鑑近戰範圍物理標籤'),
 falling_star:melee('舊圖鑑近戰多段物理標籤；只估單顆'),
 prominence_kick:melee('舊圖鑑近戰範圍物理標籤'),
 star_emperor_advent:melee('舊圖鑑近戰地面物理標籤；只估單顆'),
 huuma:ranged('舊圖鑑風魔手裏劍去回飛行；依遠程投擲武器威力估算'),
 swirling_petal:ranged('舊圖鑑風魔手裏劍在敵群迴旋的物理傷害；依遠程投擲武器威力估算'),
 kunai_explosion:ranged('舊圖鑑遠程打擊標籤、投擲苦無物理傷害'),
 kunai_splash:ranged('舊圖鑑投射物與物理標籤、投擲苦無；只估單把'),
 triple_action:ranged('舊圖鑑槍械扇形射擊；只估單發'),
 rapid_shower:ranged('舊圖鑑槍械連射；只估單發'),
 spread_attack:ranged('舊圖鑑霰彈槍物理攻擊'),
 desperado:ranged('舊圖鑑槍械多方向射擊；只估單發'),
 ground_drift:ranged('舊圖鑑槍手榴彈範圍攻擊；依遠程武器威力估算'),
 tracking:ranged('舊圖鑑槍手精準射擊'),
 fire_dance:ranged('舊圖鑑雙輪槍械物理射擊；只估單發'),
 round_trip:ranged('舊圖鑑去回槍械子彈物理傷害；只估單發'),
 crimson_marker:ranged('舊圖鑑遠程槍械物理初始一擊；後續標記增益另計'),
 howling_mine:ranged('舊圖鑑遠程槍械地雷物理傷害；只估單次爆炸')
};
export function jerryCurrentSpecialReference(catalog:SkillCatalog,job:string,skill:string):Reference|null{
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.sha256!==archiveSha||catalog.source.version!=='0.28.31'||!Object.hasOwn(direct,skill))return null;
 const groups=jobSkillReference(catalog,job);
 // Use exact archived owner and registry ancestry. The parent calculation uses
 // the actual character profession for the existing legacy job factors.
 const entries=groups?.flatMap(g=>ownedJobs.has(g.job.id)?g.entries.filter(e=>e.id===skill&&e.skill?.id===skill).map(e=>e.skill!):[])??[];
 if(entries.length!==1)return null;
 const base=entries[0].baseDamage;
 if(typeof base!=='number'||!Number.isFinite(base)||base<=0)return null;
 const descriptor=direct[skill];
 return {kind:descriptor.kind,base,sourceVersion:'0.28.31',notes:'JERRY 舊版單次命中推估：'+descriptor.reason+'；技能等級成長、觸發、暴擊、雙重、總命中與實戰待核。'};
}
