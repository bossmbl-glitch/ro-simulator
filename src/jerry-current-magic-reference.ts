import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';

const SOURCE_VERSION='0.28.31';
const CATALOG_SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const JERRY_MAGIC_REFERENCE_JOBS=['mage','wizard','warlock','sage','sorcerer','acolyte','priest','arch_bishop','soul_linker','soul_reaper'] as const;
type Descriptor={kind:'melee'|'ranged'|'magic';base:number;sourceVersion:string;notes:string};
type Row={owner:string;kind:Descriptor['kind'];base:number;notes:string};
const m=(owner:string,base:number,notes:string):Row=>({owner,kind:'magic',base,notes});
/**
 * Only the archived JERRY catalog, NOT 12/29 extracted components or external
 * HANS calculator. References represent an ordinary Lv.1 single damage unit,
 * without any assumption about actual hits per cast, crit, double, or DPS.
 * Explicit base values pin the accepted registry identities and protect
 * against mutated/updated catalogs accidentally being treated as legacy.
 */
const rows:Readonly<Record<string,Row>>={
 frost_diver:m('mage',20,'冰凍術的原目錄單位基傷，冰凍與實際冰痕撞擊另計。'),
 meteor_storm:m('wizard',186,'每顆隕石的基礎命中參考；隕石顆數、重疊及暈眩不計。'),
 fire_pillar:m('wizard',78,'單位灼燒參考；文字名義四次不自動乘入。'),
 frost_nova:m('wizard',64,'單位冰霜範圍打擊；不計凍結或額外命中。'),
 storm_gust:m('wizard',90,'單位多段冰擊；段數與重疊另計。'),
 jupitel_thunder:m('wizard',125,'單位雷球攻擊；穿透第二目標不自動加入。'),
 lord_of_vermilion:m('wizard',44,'單位範圍雷擊；多段與黑暗效果另計。'),
 heavens_drive:m('sage',74,'單位岩刺衝擊；文字名義五段不自動乘入。'),
 decrease_agi:m('acolyte',12.6,'緩速波動名義聖傷；後續神聖之光／光獵增傷不計。'),
 signum_crucis:m('acolyte',9,'單位聖圈傷害；標記與不死系標記加成非直接傷害倍率。'),
 aqua_benedicta:m('acolyte',8.1,'單位聖水傷害；治療、停留時間與重複命中不計。'),
 holy_smite:{owner:'acolyte',kind:'melee',base:340,notes:'物理重錘直接命中；需合法鈍器、拳套或書本。武器祝福與後續普攻波動不計。'},
 benedictio:m('priest',161,'單位祝福傷害；不死系與五秒承傷標記另外核對。'),
 magnus_exorcismus:m('priest',70,'單位聖十字打擊；六段與不死系倍率不自動套用。'),
 adoramus:m('arch_bishop',74,'單位聖光；四次範圍命中與不死系另計。'),
 judex:m('arch_bishop',75,'主目標單位審判；三段、周圍半傷及不死系倍率另計。'),
 varetyr_spear:m('sorcerer',86,'單位雷矛命中；三支與範圍重疊另計。'),
 psychic_wave:m('sorcerer',14,'單位念力脈衝；四秒八次的描述非確定實際命中。'),
 diamond_dust:m('sorcerer',32,'單位冰晶打擊；五次與冰凍另計。'),
 estin:m('soul_linker',90,'單位靈魂之風；範圍碰撞與擊退不計。'),
 estun:m('soul_linker',79,'單位靈魂打擊；暈眩不計。'),
 espa:m('soul_reaper',200,'未額外受到詛咒的名義命中；詛咒條件 30% 不計。'),
 eswhoo:m('soul_reaper',22,'單位靈魂漩渦；三波與其他目標另計。'),
 comet:m('warlock',391,'單位彗星爆炸；範圍其他目標不計。'),
 crimson_rock:m('warlock',205,'單位巨岩打擊；其他目標及控制不計。'),
 summon_spheres:m('warlock',46,'法球接觸爆裂的名義單位；重生與結束發射的 150% 另計。'),
 tetra_vortex:m('warlock',51,'單位四屬性轟擊；各元素克制、四段及副目標另計。'),
 jack_frost:m('warlock',43,'未額外凍結的普通冰霜打擊；三段及凍結×2不計。')
};

export function jerryCurrentMagicReference(catalog:SkillCatalog,job:string,skillId:string):Descriptor|null{
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.sha256!==CATALOG_SHA||catalog.source.version!==SOURCE_VERSION||!Object.hasOwn(rows,skillId))return null;
 const row=rows[skillId];
 const matches=jobSkillReference(catalog,job)?.flatMap(group=>group.entries.filter(entry=>entry.id===skillId&&entry.skill?.id===skillId).map(entry=>({owner:group.job.id,skill:entry.skill!})))??[];
 if(matches.length!==1||matches[0].owner!==row.owner||matches[0].skill.baseDamage!==row.base)return null;
 return {kind:row.kind,base:row.base,sourceVersion:SOURCE_VERSION,notes:row.notes+' 此為 JERRY 舊圖鑑單次參考估算，非實測。'};
}
