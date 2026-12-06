import data from './data/hans-v0220.json' with {type:'json'};
import v0221 from './data/hans-v0221.json' with {type:'json'};
export const V0220=data;
export const V0221=v0221;
export const OPENING_SKILL=data.openingSkill;
export const PORING_ABILITY_TEXT=OPENING_SKILL.title+'：進場時額外獲得 1 次技能選擇。多張波利卡不疊加，改造及合成不增加次數；10 轉以上再加 1 次，最多 2 次。';
export const OPENING_SKILL_LIMIT_TEXT=`${V0221.openingSkillModes.included.join('、')}適用。${V0221.openingSkillModes.excluded.join('、')}排除。重新連線與無限塔續關都不會重複發放。`;
export const CHAPTER4_V0220_TEXT='V0.22.0：建議第四章先使用難度 ×1；已修正重新連線或重新登入後戰利品可能未計入該場的問題。';
export const FESTIVAL_V0220_TEXT='第四章節慶抽獎的卡片機率已調降；官方未公開調降後的確切機率。';
export function openingSkillPicks(rebirth:number,poringCount:number,eligible=true):number{
 if(!eligible)return 0;
 return Math.min(OPENING_SKILL.maxPicks,Number(rebirth>=OPENING_SKILL.minRebirth)+Number(poringCount>0));
}
