export const CARD_SOURCES=['monsterDrop','bossDrop','event','raid'] as const;
export type CardSource=(typeof CARD_SOURCES)[number];

export function readCardSources(value:string|null,legacy:string,difficulty:string):readonly CardSource[]{
 if(value==='none')return [];
 if(value==='all')return CARD_SOURCES;
 if(value){
  const selected=CARD_SOURCES.filter(source=>value.split(',').includes(source));
  if(selected.length)return selected;
 }
 const legacySource=CARD_SOURCES.find(source=>source===legacy);
 return legacySource?[legacySource]:difficulty!=='all'?['raid']:CARD_SOURCES;
}

export function writeCardSources(sources:readonly CardSource[],difficulty:string):string|null{
 if(sources.length===CARD_SOURCES.length)return difficulty==='all'?null:'all';
 return CARD_SOURCES.filter(source=>sources.includes(source)).join(',')||'none';
}
