import type {V2Run,V2Report} from './dummy-v2-scene.ts';
import {OPENING_SKILL,PORING_ABILITY_TEXT} from './v0220.ts';

// Only the registered selection itself is support. Keep any other text unknown.
export function excludedEffects(id:number,special:readonly string[]){
 const support=id===OPENING_SKILL.cardId&&special.includes(PORING_ABILITY_TEXT);
 return {support,unknown:special.some(line=>!support||line!==PORING_ABILITY_TEXT)};
}

// The live engine increments hits only inside deal() for positive damage.
export function sourceStatus(run:V2Run,key:keyof V2Report,format:(n:number)=>string){
 const {hits,damage}=run.report[key];
 if(hits>0&&damage>0)return format(damage)+'（正傷害 '+hits+' 次）';
 if(key!=='direct'&&!run.scene.abilities.some(a=>a.effect===(key==='pillarBurn'?'pillar':key)))return '未配置';
 return '無正傷害事件，觸發原因未知';
}
