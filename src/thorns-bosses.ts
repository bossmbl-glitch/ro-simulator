import v0282 from './data/hans-v0282.json' with {type:'json'};

/** V0.28.2 main RO_CHAPTER4BOSS.thorns：會反傷的小王與出場關卡（含英雄模式）。 */
export const THORNS=v0282.thorns;
export type ThornsBoss=(typeof THORNS.bosses)[number];

export function thornsBossForStage(stageId:string):ThornsBoss|undefined{
 return THORNS.bosses.find(boss=>boss.stageId===stageId||boss.heroStageIds.includes(stageId));
}

export function thornsNote(boss:ThornsBoss,hero=false):string{
 return `反傷小王「${boss.name}」${hero?'（英雄模式同樣）':''}於 ${THORNS.spawnAt} 出場：每次被打中，反彈 ${THORNS.damage} 點真實傷害給攻擊者（無視防禦，可能致死），同一隻怪觸發後冷卻 ${THORNS.cooldownSeconds} 秒；${THORNS.excludedModes.join('、')}不觸發。`;
}

export function thornsStageNote(stageId:string):string|undefined{
 const boss=thornsBossForStage(stageId);
 return boss?thornsNote(boss,boss.stageId!==stageId):undefined;
}
