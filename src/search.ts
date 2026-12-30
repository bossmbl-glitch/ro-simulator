import {cardAbilities} from './card-combat-score.ts';
import {abilityTags,abilityTriggers,cardAbilityDetails,cardAbilityText,cardSetsOf} from './card-abilities.ts';
import type {Card,Equipment} from './types';
import type {ReleaseBundle} from './game-release-data.ts';
import {latestAbilitySearchLines,latestAbilityMeta} from './latest-card-ability.ts';
import {equipmentSearchEffects} from './equipment-stats.ts';
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import {BOSS_GROUP,BOSS_GROUP_DEFINITION} from './boss-damage.ts';

export type SearchEntry=Card|Equipment;
const stats=statLabels as Record<string,{label:string;aliases:string[]}>;
const norm=(value:string)=>value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const options=(ids:string[]):[string,string][]=>ids.map(id=>[id,stats[id].label]);
export const ATTRIBUTE_GROUPS=[
 {label:'角色屬性',options:options(['str','agi','vit','int','dex','luk'])},
 {label:'攻擊與戰鬥',options:[['attack','攻擊力'],['damage','傷害'],['crit','暴擊'],['hit','命中'],['cooldown',stats.haste.label],['casthaste',stats.castHaste.label],['range',stats.areaMult.label],...options(['doubleChance','critChance','critMult','reachMult','projSpeedMult','extraProjectiles','pierceChance','stunChance']),[BOSS_GROUP,BOSS_GROUP_DEFINITION.label],...options(['bossUndeadMult','bossEliteMult','dotDmg','lowHpDamage'])]},
 {label:'防禦與生存',options:[['hp','HP'],['armor',stats.armor.label],['flee',stats.flee.label],['reduction',stats.damageReduction.label],...options(['maxHpPct','regen','regenMoving','regenStill','speedMult','potionMult','pickupRadius','revives','expMult','zenyMult'])]}
] as const;

const aliases=new Map<string,string>();
const linePrefixes:{prefix:string;id:string}[]=[];
for(const [id,{label,aliases:words}] of Object.entries(stats)){
 for(const word of [id,label,...words])aliases.set(norm(word),id);
 for(const word of [label,...words])linePrefixes.push({prefix:norm(word),id});
}
// A search category, not a new numeric stat: either existing boss modifier qualifies.
for(const word of [BOSS_GROUP,BOSS_GROUP_DEFINITION.label,'首領增傷','頭目傷害','首領傷害','對頭目傷害','對首領傷害','首領頭目增傷','Boss 增傷','Boss 傷害','Boss damage','王傷'])aliases.set(norm(word),BOSS_GROUP);
linePrefixes.sort((a,b)=>b.prefix.length-a.prefix.length);
function lineStat(line:string):string|undefined{
 const value=norm(line);
 return linePrefixes.find(({prefix})=>value===prefix||
  (value.startsWith(prefix)&&/^[\s+\-]/.test(value.slice(prefix.length))))?.id;
}
const legacyStat:Record<string,string>={
 cooldown:'haste',casthaste:'castHaste',range:'areaMult',flee:'flee',reduction:'damageReduction'
};
const generalPatterns:Record<string,RegExp>={
 attack:/\bATK\b|\bMATK\b|攻擊力|物理攻擊|魔法攻擊/i,
 damage:/傷害|damage/i,crit:/爆擊|暴擊|critical/i,hit:/命中|\bHIT\b/i,
 hp:/\bHP\b|生命/i,armor:/護甲|\bDEF\b|防禦/i,
 atk:/\bATK\b|物理攻擊/i,matk:/\bMATK\b|魔法攻擊/i
};
const generalAliases:Record<string,string>={暴擊:'crit',爆擊:'crit',命中:'hit',攻擊力:'attack',物攻:'atk',魔攻:'matk',生命:'hp'};
export function effectLines(entry:SearchEntry):string[]{
 return 'slot' in entry?equipmentSearchEffects(entry):entry.bonuses;
}
function statLine(entry:SearchEntry,id:string):string|undefined{
 if(id===BOSS_GROUP)return Object.keys(BOSS_GROUP_DEFINITION.members).map(stat=>statLine(entry,stat)).find(line=>line!==undefined);
 const lines=effectLines(entry);
 if(!('slot' in entry)){
  const index=entry.effects.findIndex(effect=>effect.stat===id);
  if(index!==-1)return lines[index];
 }
 return lines.find(line=>lineStat(line)===id);
}
function specialLines(entry:SearchEntry,latestMechanics?:ReleaseBundle):string[]{
 if('slot' in entry)return [];
 const id=entry.id%1000000;
 if(latestMechanics)return latestAbilitySearchLines(latestMechanics,id);
 const details=cardAbilityDetails[id];
 if(!details)return [];
 return [...(cardAbilities[id]?.discovery?['發現率（尋寶率）']:[]),abilityTriggers[details.trigger],...(details.tags||[]).map(tag=>abilityTags[tag]),cardAbilityText(id,1)||''];
}
function attributeLine(entry:SearchEntry,attr:string,latestMechanics?:ReleaseBundle):string|undefined{
 if(attr==='special')return specialLines(entry,latestMechanics).at(-1);
 if(attr.startsWith('trigger:')&&!('slot' in entry))return (latestMechanics?latestAbilityMeta(entry.id%1000000)?.trigger:cardAbilityDetails[entry.id%1000000]?.trigger)===attr.slice(8)?specialLines(entry,latestMechanics).at(-1):undefined;
 const special=specialLines(entry,latestMechanics);
 if(special.includes(attr))return special.at(-1);
 const key=norm(attr);
 const direct=legacyStat[key];
 if(direct)return statLine(entry,direct);
 const pattern=generalPatterns[key];
 if(pattern)return effectLines(entry).find(line=>pattern.test(line));
 const id=aliases.get(key);
 return id?statLine(entry,id):undefined;
}
/** 依屬性排序時比較的卡片數值。大分類指定主要數值（傷害→傷害%、暴擊→暴擊率、HP→HP）；沒有數值或卡片沒有的分類回傳 null，只能依 GS 排。 */
const SORT_MAIN_STAT:Record<string,string>={damage:'damageMult',crit:'critChance',hp:'maxHp',armor:'armor'};
export function sortStatsFor(attr:string):string[]|null{
 if(!attr||attr==='all')return null;
 const key=norm(attr);
 if(aliases.get(key)===BOSS_GROUP)return Object.keys(BOSS_GROUP_DEFINITION.members);
 if(SORT_MAIN_STAT[key])return [SORT_MAIN_STAT[key]];
 if(generalPatterns[key])return null;
 const id=legacyStat[key]??aliases.get(key);
 return id&&id in stats?[id]:null;
}
export function attributeMatches(entry:SearchEntry,attr:string,latestMechanics?:ReleaseBundle):boolean{
 return !attr||attr==='all'||attributeLine(entry,attr,latestMechanics)!==undefined;
}
function queryTerms(query:string):string[]{
 const value=norm(query);
 if(!value)return [];
 if(aliases.has(value)||generalAliases[value]||generalPatterns[value])return [value];
 const parts=value.split(' '),result:string[]=[];
 for(let i=0;i<parts.length;){
  let end=parts.length;
  while(end>i+1&&!aliases.has(parts.slice(i,end).join(' ')))end--;
  result.push(parts.slice(i,end).join(' '));i=end;
 }
 return result;
}
function queryEffect(entry:SearchEntry,term:string,latestMechanics?:ReleaseBundle):string|undefined{
 const id=aliases.get(term);
 if(id)return statLine(entry,id);
 const attr=generalAliases[term]??(generalPatterns[term]?term:undefined);
 if(attr)return attributeLine(entry,attr,latestMechanics);
 const sets='slot' in entry?[]:cardSetsOf(entry.id%1000000).map(set=>'套裝【'+set.name+'】');
 return [...effectLines(entry),...specialLines(entry,latestMechanics),...sets].find(line=>norm(line).includes(term));
}
export function queryMatches(entry:SearchEntry,query:string,latestMechanics?:ReleaseBundle):boolean{
 const names=[entry.name,entry.originalName,'#'+entry.id,...(entry.nameAliases||[])].join(' ');
 const plain=norm(names);
 return queryTerms(query).every(term=>plain.includes(term)||queryEffect(entry,term,latestMechanics)!==undefined);
}
export function entryMatches(entry:SearchEntry,query:string,attr:string,latestMechanics?:ReleaseBundle):boolean{
 return queryMatches(entry,query,latestMechanics)&&attributeMatches(entry,attr,latestMechanics);
}
export function matchedEffect(entry:SearchEntry,query:string,attr:string,latestMechanics?:ReleaseBundle):string|null{
 if(attr&&attr!=='all'){
  const match=attributeLine(entry,attr,latestMechanics);
  if(match)return match;
 }
 for(const term of queryTerms(query)){
  const line=queryEffect(entry,term,latestMechanics);
  if(line)return line;
 }
 return null;
}
/** 主屬性快篩（STR～LUK）與「更多篩選」共用同一個 attr 狀態：再點一次同一項就取消。 */
export const PRIMARY_ATTRIBUTES=ATTRIBUTE_GROUPS[0].options;
export const toggleAttribute=(current:string,key:string)=>current===key?'all':key;
