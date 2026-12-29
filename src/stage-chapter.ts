import type {Source,Stage} from './types';

export type StageChapter='all'|'60'|'1'|'2'|'3'|'4'|'5';

export const stageChapterOrder = [1,2,3,4,5,60] as const;
export const stageChapterLabels = {60:'無際篇章',1:'第一章',2:'第二章',3:'第三章',4:'第四章',5:'第五章'} as const;

export function parseStageChapter(value:string|null):StageChapter {
 return value==='60'||value==='1'||value==='2'||value==='3'||value==='4'||value==='5'?value:'all';
}

/** Show chapter progression from first to last, with Boundless last in the combined list.
 * The source catalog stays unchanged (including stage IDs and order).
 */
export function stageChapterGroups(stages:Stage[],chapter:StageChapter,matches:(stage:Stage)=>boolean){
 const filtered=stages.filter(stage=>
  (chapter==='all'||String(stage.chapter)===chapter)&&matches(stage)
 );
 return stageChapterOrder.map(number=>({
  chapter:number,
  stages:filtered.filter(stage=>Number(stage.chapter)===number)
 })).filter(group=>group.stages.length>0);
}

export function sourceChapterMatches(source:Source,chapter:StageChapter,stages:ReadonlyMap<string,Stage>){
 return chapter==='all'||source.stageRefs.some(ref=>ref.verified&&String(stages.get(ref.stageId)?.chapter)===chapter);
}
