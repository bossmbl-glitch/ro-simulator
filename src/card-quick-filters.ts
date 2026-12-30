import type {Card,LapRules} from './types';
import type {ReleaseBundle} from './game-release-data.ts';
import {latestCardRank,latestIsHero} from './latest-card-math.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {chapter4CardClass} from './chapter4-live.ts';
import fusionData from './data/hans-card-fusion.json' with {type:'json'};
export const CARD_VERSIONS=['normal','raid','hard'] as const;
export type CardVersion=(typeof CARD_VERSIONS)[number];
export type CardRank='all'|'normal'|'mini'|'mvp';
/** 副本卡：none＝不顯示，其餘為「此難度以下」（0＝普通，6＝地獄Ⅴ）。 */
export type CardRaidMax='none'|'0'|'1'|'2'|'3'|'4'|'5'|'6';
export const RAID_MAX_VALUES:readonly CardRaidMax[]=['none','0','1','2','3','4','5','6'];
export interface CardQuickFilters {cardNormal:boolean;cardRaidMax:CardRaidMax;cardRank:CardRank;cardUnique:boolean;cardNoHero:boolean}
export const defaultCardQuick=():CardQuickFilters=>({cardNormal:true,cardRaidMax:'0',cardRank:'all',cardUnique:false,cardNoHero:true});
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
export const parseRaidMax=(raw:string|null):CardRaidMax|null=>RAID_MAX_VALUES.includes(raw as CardRaidMax)?raw as CardRaidMax:null;
const highDifficulty=(raw:string|null):string=>RAID_DIFFICULTIES.some(d=>d.id>0&&String(d.id)===raw)?raw!:'all';
/** 舊網址的版本勾選（cv）與難度（rd）換算成「以下」：只勾惡夢以上且指定難度＝該難度以下。 */
function legacyRaidMax(versions:readonly CardVersion[],rd:string):CardRaidMax{
 if(versions.includes('hard'))return rd!=='all'?rd as CardRaidMax:'6';
 return versions.includes('raid')?'0':'none';
}
export function readCardQuick(q:URLSearchParams,saved?:CardQuickFilters):CardQuickFilters{
 const defaults=defaultCardQuick(),rd=q.get('rd');
 // Explicit URL settings outrank local preferences.
 const explicit=['cv','cr','cu','nh','hc','rd','rm'].some(k=>q.has(k));
 const base=explicit?defaults:saved??defaults;
 // Preserve legacy mixed-source links as well as raid-only links.
 const legacySources=q.get('sources');
 const mixed=legacySources==='all'||['monsterDrop','bossDrop','event'].some(s=>(legacySources??q.get('source')??'').split(',').includes(s));
 const legacyVersions:readonly CardVersion[]=rd==='0'?(mixed?['normal','raid']:['raid']):(mixed?['normal','hard']:['hard']);
 const versions=q.has('cv')?parseVersions(q.get('cv'),[]):rd==='0'||highDifficulty(rd)!=='all'?legacyVersions:null;
 const raidMax=parseRaidMax(q.get('rm'))??(versions?legacyRaidMax(versions,highDifficulty(rd)):base.cardRaidMax);
 return {cardNormal:versions?versions.includes('normal'):base.cardNormal,cardRaidMax:raidMax,
  cardRank:q.has('cr')?parseCardRank(q.get('cr')):base.cardRank,
  cardUnique:q.has('cu')?q.get('cu')==='1':base.cardUnique,
  // hc＝英雄卡獨立開關（1 顯示、0 隱藏）。舊網址的 nh 時期英雄卡還算「一般卡片」，沒勾一般卡片就不會出現。
  cardNoHero:q.has('hc')?q.get('hc')!=='1':q.has('nh')?q.get('nh')==='1'||!(versions?versions.includes('normal'):base.cardNormal):base.cardNoHero};
}
export function cardVersion(card:Card):CardVersion{
 return !card.raidVariant?'normal':(card.raidDifficulty??0)>0?'hard':'raid';
}
/** 小怪／小王／MVP 依用戶端卡片等級表（合成也用同一份）；隱藏王算 MVP。不在表內的沿用怪物分類。 */
const RANK_MVP=new Set<number>([...fusionData.tiers.mvp,...fusionData.tiers.hidden]),RANK_MINI=new Set<number>(fusionData.tiers.mini);
export function cardRankOf(card:Card):Exclude<CardRank,'all'>{
 const id=card.id%1000000;
 return RANK_MVP.has(id)?'mvp':RANK_MINI.has(id)?'mini':card.bossRank==='mini'||card.bossRank==='mvp'?card.bossRank:'normal';
}
export const isHeroCard=(id:number):boolean=>/^c[45]h_/.test(chapter4CardClass(id)??'');
/** 英雄卡自成一個開關：開著就顯示（不受「一般卡片」影響），關著就整批藏起來。副本卡列出所選難度以下的每個版本。 */
export function matchesCardQuick(card:Card,filters:CardQuickFilters,latestMechanics?:ReleaseBundle):boolean{
 const hero=latestMechanics?latestIsHero(card.id,latestMechanics):isHeroCard(card.id);
 if(hero&&filters.cardNoHero)return false;
 const versionOk=card.raidVariant?filters.cardRaidMax!=='none'&&(card.raidDifficulty??0)<=Number(filters.cardRaidMax):hero||filters.cardNormal;
 return versionOk&&(filters.cardRank==='all'||(latestMechanics?latestCardRank(card,latestMechanics):cardRankOf(card))===filters.cardRank);
}
export const baseCardId=(card:Card,rules:LapRules)=>card.raidVariant?card.id%rules.cardStep:card.id;
/** Apply after filtering and descending score sort, never before. IDs, not translated names. */
export function highestCardVersions<T extends {card:Card}>(rows:readonly T[],rules:LapRules):T[]{
 const seen=new Set<number>();
 return rows.filter(row=>{const id=baseCardId(row.card,rules);if(seen.has(id))return false;seen.add(id);return true});
}
const STORAGE_KEY='hans-card-quick-v3';
/** 查卡片與 GS 排行合併後只存一份；第一次讀取時沿用 v2 的 GS 排行設定（不沿用查卡片的「全部版本」，更舊的 v1 不再沿用）。 */
export function loadCardQuick():CardQuickFilters{
 try{
  const value=localStorage.getItem(STORAGE_KEY);if(value)return readCardQuick(new URLSearchParams(value));
  const v2=localStorage.getItem('hans-card-quick-v2:gs');if(v2)return readCardQuick(new URLSearchParams(v2));
 }catch{}
 return defaultCardQuick();
}
export function writeCardQuick(q:URLSearchParams,filters:CardQuickFilters){
 const raid=filters.cardRaidMax!=='none',hard=raid&&filters.cardRaidMax!=='0';
 q.set('cv',writeVersions([...(filters.cardNormal?['normal' as const]:[]),...(raid?['raid' as const]:[]),...(hard?['hard' as const]:[])]));
 q.set('rm',filters.cardRaidMax);q.set('cr',filters.cardRank);q.set('cu',filters.cardUnique?'1':'0');q.set('hc',filters.cardNoHero?'0':'1');
}
export function saveCardQuick(filters:CardQuickFilters){
 try{const q=new URLSearchParams();writeCardQuick(q,filters);localStorage.setItem(STORAGE_KEY,q.toString())}catch{}
}
export const CARD_QUICK_KEYS=['cardNormal','cardRaidMax','cardRank','cardUnique','cardNoHero'] as const;
/** 手機版把版本、類型與「同卡只留最高 GS」收進篩選面板；與預設不同的條件在首屏列成可清除的膠囊。 */
export function quickFilterChips(f:CardQuickFilters,raidLabel:(value:CardRaidMax)=>string):{key:string;label:string;patch:Partial<CardQuickFilters>}[]{
 const d=defaultCardQuick();
 const ranks:Record<CardRank,string>={all:'全部',normal:'小怪',mini:'小王',mvp:'MVP'};
 return [
  ...(f.cardNormal!==d.cardNormal?[{key:'normal',label:'不含一般卡片',patch:{cardNormal:d.cardNormal}}]:[]),
  ...(f.cardNoHero!==d.cardNoHero?[{key:'hero',label:'含英雄卡',patch:{cardNoHero:d.cardNoHero}}]:[]),
  ...(f.cardRaidMax!==d.cardRaidMax?[{key:'raid',label:'副本卡：'+raidLabel(f.cardRaidMax),patch:{cardRaidMax:d.cardRaidMax}}]:[]),
  ...(f.cardRank!==d.cardRank?[{key:'rank',label:'類型：'+ranks[f.cardRank],patch:{cardRank:d.cardRank}}]:[]),
  ...(f.cardUnique!==d.cardUnique?[{key:'unique',label:'同卡只留最高 GS',patch:{cardUnique:d.cardUnique}}]:[]),
 ];
}
