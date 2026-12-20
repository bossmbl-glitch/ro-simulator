import {parseStageChapter,stageChapterLabels,type StageChapter} from './stage-chapter.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {CHAPTER4_ENHANCED_TEXT,CHAPTER4_LOOT,CHAPTER5_LOOT,isChapter4FestivalStage,isChapter5Festival} from './equipment-difficulty.ts';
import type {Source} from './types.ts';

export const dropOptions:ReadonlyArray<readonly [string,string]>=[
 ['all','全部來源'],
 ...Object.entries(stageChapterLabels).map(([id,label])=>['ch:'+id,label] as const),
 ...RAID_DIFFICULTIES.map(({id,name})=>['rd:'+id,'副本・'+name] as const)
];

export function dropValueFor({stageChapter,raidDifficulty,source}:{stageChapter:StageChapter;raidDifficulty:string;source:string}){
 if(RAID_DIFFICULTIES.some(d=>String(d.id)===raidDifficulty))return 'rd:'+raidDifficulty;
 if(stageChapter!=='all')return 'ch:'+stageChapter;
 return source==='raid'?'raid':'all';
}

export function dropPatch(value:string,source:string){
 const [kind,id]=value.split(':');
 const reset={stage:null,raid:null};
 if(kind==='rd')return {...reset,raidDifficulty:id,source:'raid',stageChapter:'all' as const};
 return {...reset,raidDifficulty:'all',source:source==='raid'?'all':source,stageChapter:parseStageChapter(id)};
}

export const gearDropRules={
 chapter4:['1–3 週目 T9（2–3 週目小機率升 T10）｜4–6 週目 T10','第四章二、三週目 T9 裝備分別有 1%、3% 升為 T10，每場與每日各限 1 件。'+CHAPTER4_ENHANCED_TEXT],
 festival4:['1–3 週目 T9｜4–6 週目 T10','第四章節慶關卡不升階，也不掉落強化版。'],
 chapter5:['全週目 T10（機率升級為 T10・第五章精良品）','第五章主線全週目皆有機會升級。'],
 festival5:['全週目 T10（4 週目起機率升級為 T10・第五章精良品）','第五章節慶關卡從第 4 週目起才有機會升級。']
};
export function gearDropKeys(source:Source){
 const keys=new Set<keyof typeof gearDropRules>();
 if(source.sourceType==='monsterDrop'&&source.verificationState==='official'){
  for(const ref of source.stageRefs){
   if(!ref.verified)continue;
   const id=ref.stageId;
   if(isChapter4FestivalStage(id))keys.add('festival4');
   else if(CHAPTER4_LOOT.stages.includes(id))keys.add('chapter4');
   else if(isChapter5Festival(id))keys.add('festival5');
   else if(CHAPTER5_LOOT.stages.includes(id))keys.add('chapter5');
  }
 }
 return [...keys];
}
