import type {Card,LapRules} from './types';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
export const CARD_VERSIONS=['normal','raid','hard'] as const;
export type CardVersion=(typeof CARD_VERSIONS)[number];
export type CardRank='all'|'normal'|'mini'|'mvp';
export type CardQuickMode='list'|'gs';
export interface CardQuickFilters {cardVersions:readonly CardVersion[];cardRank:CardRank;cardUnique:boolean;raidDifficulty:string}
export const DEFAULT_GS_VERSIONS:readonly CardVersion[]=['normal','raid'];
export const defaultCardQuick=(mode:CardQuickMode):CardQuickFilters=>({cardVersions:mode==='gs'?DEFAULT_GS_VERSIONS:CARD_VERSIONS,cardRank:'all',cardUnique:false,raidDifficulty:'all'});
export function parseVersions(raw:string|null,fallback:readonly CardVersion[]):readonly CardVersion[]{
 if(raw==='all')return CARD_VERSIONS;
 if(raw==='none')return [];
 if(raw===null)return fallback;
 const valid=CARD_VERSIONS.filter(v=>raw.split(',').includes(v));
 return valid.length?valid:fallback;
}
export function writeVersions(versions:readonly CardVersion[]):string{
 const valid=CARD_VERSIONS.filter(v=>versions.includes(v));
 return valid.length===CARD_VERSIONS.length?'all':valid.join(',')||'none';
}
export function parseCardRank(raw:string|null):CardRank{
 return raw==='normal'||raw==='mini'||raw==='mvp'?raw:'all';
}
const highDifficulty=(raw:string|null):string=>RAID_DIFFICULTIES.some(d=>d.id>0&&String(d.id)===raw)?raw!:'all';
export function readCardQuick(q:URLSearchParams,mode:CardQuickMode,saved?:CardQuickFilters):CardQuickFilters{
 const defaults=defaultCardQuick(mode),fallback=saved??defaults,rd=q.get('rd');
 // Legacy exact difficulty links must remain reachable. Explicit URL settings outrank local preferences.
 const explicit=['cv','cr','cu','rd'].some(k=>q.has(k));
 const base=explicit?defaults:fallback;
 // Preserve legacy mixed-source links as well as raid-only links.
 const legacySources=q.get('sources');
 const mixed=legacySources==='all'||['monsterDrop','bossDrop','event'].some(s=>(legacySources??q.get('source')??'').split(',').includes(s));
 const legacyVersions:readonly CardVersion[]=rd==='0'?(mixed?['normal','raid']:['raid']):(mixed?['normal','hard']:['hard']);
 const versions=q.has('cv')?parseVersions(q.get('cv'),base.cardVersions):
  rd==='0'||highDifficulty(rd)!=='all'?legacyVersions:base.cardVersions;
 return {cardVersions:versions,cardRank:q.has('cr')?parseCardRank(q.get('cr')):base.cardRank,
  cardUnique:q.has('cu')?q.get('cu')==='1':base.cardUnique,
  raidDifficulty:q.has('rd')?highDifficulty(rd):base.raidDifficulty};
}
export function cardVersion(card:Card):CardVersion{
 return !card.raidVariant?'normal':(card.raidDifficulty??0)>0?'hard':'raid';
}
export function matchesCardQuick(card:Card,filters:CardQuickFilters):boolean{
 const version=cardVersion(card);
 return filters.cardVersions.includes(version)&&(filters.cardRank==='all'||card.bossRank===filters.cardRank)&&
  (version!=='hard'||filters.raidDifficulty==='all'||String(card.raidDifficulty)===filters.raidDifficulty);
}
export const baseCardId=(card:Card,rules:LapRules)=>card.raidVariant?card.id%rules.cardStep:card.id;
/** Apply after filtering and descending score sort, never before. IDs, not translated names. */
export function highestCardVersions<T extends {card:Card}>(rows:readonly T[],rules:LapRules):T[]{
 const seen=new Set<number>();
 return rows.filter(row=>{const id=baseCardId(row.card,rules);if(seen.has(id))return false;seen.add(id);return true});
}
const storageKey=(mode:CardQuickMode)=>'hans-card-quick-v1:'+mode;
export function loadCardQuick(mode:CardQuickMode):CardQuickFilters{
 try{const value=localStorage.getItem(storageKey(mode));if(value)return readCardQuick(new URLSearchParams(value),mode)}catch{}
 return defaultCardQuick(mode);
}
export function writeCardQuick(q:URLSearchParams,filters:CardQuickFilters){
 q.set('cv',writeVersions(filters.cardVersions));q.set('cr',filters.cardRank);q.set('cu',filters.cardUnique?'1':'0');
 if(filters.raidDifficulty!=='all')q.set('rd',filters.raidDifficulty);
}
export function saveCardQuick(mode:CardQuickMode,filters:CardQuickFilters){
 try{const q=new URLSearchParams();writeCardQuick(q,filters);localStorage.setItem(storageKey(mode),q.toString())}catch{}
}
