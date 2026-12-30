import type {Card,LapRules} from './types';
import {cardStatValue} from './laps.ts';
import {displayCardStatValue} from './latest-card-math.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {sortStatsFor} from './search.ts';

/** auto＝選了可比較數值的屬性就依該屬性高→低，否則依 GS 高→低。 */
export type CardSort='auto'|'gs'|'gs-asc'|'attr'|'attr-asc';
const SORTS:readonly CardSort[]=['auto','gs','gs-asc','attr','attr-asc'];
export const parseCardSort=(raw:string|null):CardSort=>SORTS.includes(raw as CardSort)?raw as CardSort:'auto';
export function effectiveCardSort(sort:CardSort,attr:string):Exclude<CardSort,'auto'>{
 const sortable=sortStatsFor(attr)!==null;
 if(sort==='auto')return sortable?'attr':'gs';
 return !sortable&&sort.startsWith('attr')?'gs':sort;
}
type SortableRow={card:Card;lap:number;plus:number;score:number|null};
/**
 * rows 進來時已依 GS 高→低排好（「同卡只留最高 GS」也已在這個順序上套用），這裡只換成使用者選的順序。
 * 沒有該數值的卡片不論高→低或低→高都排最後；同值再依 GS 高→低、卡片 ID。
 */
export function sortCardRows<T extends SortableRow>(rows:readonly T[],sort:CardSort,attr:string,rules:LapRules,latestMechanics?:ReleaseBundle):T[]{
 const mode=effectiveCardSort(sort,attr);
 if(mode==='gs')return [...rows];
 const byScore=(a:T,b:T)=>(b.score??-Infinity)-(a.score??-Infinity)||a.card.id-b.card.id;
 const nullsLast=(a:number|null,b:number|null,asc:boolean)=>a===null||b===null?Number(a===null)-Number(b===null):asc?a-b:b-a;
 if(mode==='gs-asc')return [...rows].sort((a,b)=>nullsLast(a.score,b.score,true)||a.card.id-b.card.id);
 const stats=sortStatsFor(attr)!,asc=mode==='attr-asc';
 const values=new Map<T,number|null>(rows.map(row=>[row,latestMechanics?displayCardStatValue(row.card,rules,row.lap,row.plus,stats,latestMechanics):cardStatValue(row.card,rules,row.lap,row.plus,stats)]));
 return [...rows].sort((a,b)=>nullsLast(values.get(a)!,values.get(b)!,asc)||byScore(a,b));
}
