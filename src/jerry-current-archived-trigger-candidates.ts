import type {SkillCatalog} from './skills.ts';
import type {JerryCurrentDescriptor} from './jerry-current-hit.ts';

const version='0.28.31';
const sha256='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const evidence={
 auto_counter:{owner:'knight',rank:2,base:63,tags:['melee','area','physical','neutral'],description:'敵人擊中你時，你會給予猛烈反擊（並對其周圍敵人造成較弱的傷害）。會套用反擊天賦的命中效果。'},
 genesis_ray:{owner:'royal_guard',rank:3,base:21,tags:['ground','area','melee','physical','holy'],description:'聖光朝最大的一群敵人落下五次（對不死 ×2）。你身邊每有一隻敵人傷害 +1.5%（最多 +15%）。'},
 dragon_tail:{owner:'rebellion_rank3',rank:3,base:493,tags:['single','area','physical','fire'],description:'引爆視野內被標記的敵人（最多 3 個）：每個都炸一大下，周圍吃 40%。沒有標記時打最強的敵人 60%。'},
 tiger_cannon:{owner:'sura',rank:3,base:740,tags:['melee','single','physical','neutral'],description:'燃燒目前 HP 的 4%，對身邊最強的敵人打出毀滅性的一擊；你損失的 HP 越多，傷害越高（最多 +50%）。'},
 rampage_blaster:{owner:'sura',rank:3,base:103,tags:['ranged_strike','area','melee','physical','neutral'],description:'把所有氣彈丟向最大的一群敵人：爆炸並把周圍的敵人全部炸飛。'}
} as const;
type Key=keyof typeof evidence;
const chains:Readonly<Record<string,readonly string[]>>={
 knight:['swordsman','knight'],rune_knight:['swordsman','knight','rune_knight'],
 royal_guard:['swordsman','crusader','royal_guard'],sura:['acolyte','monk','sura'],rebellion_rank3:['gunslinger','rebellion_rank3']
};
function match(catalog:SkillCatalog|null|undefined,job:string,key:Key){
 if(catalog?.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.version!==version||catalog.source?.sha256!==sha256)return false;
 const chain=Object.hasOwn(chains,job)?chains[job]:null;
 const expected=evidence[key],jobs=new Map(catalog.jobs.map(j=>[j.id,j]));
 if(!chain||!chain.includes(expected.owner)||jobs.size!==catalog.jobs.length||new Set(catalog.skills.map(s=>s.id)).size!==catalog.skills.length)return false;
 for(let i=0;i<chain.length;i++){
  const j=jobs.get(chain[i]);if(!j||j.base!==(chain[i-1]??null)||j.rank!==i+1+(job==='rebellion_rank3'&&i===1?1:0))return false;
  if(j.skills.filter(id=>id===key).length!==(j.id===expected.owner?1:0)||j.id===expected.owner&&j.rank!==expected.rank)return false;
 }
 const s=catalog.skills.find(s=>s.id===key);
 return !!s&&s.descriptionSource==='hans-registered'&&s.description===expected.description&&s.baseDamage===expected.base&&s.tags.length===expected.tags.length&&expected.tags.every(t=>s.tags.includes(t));
}
type Conditions={kind:'received-hit';receivedHit: boolean;target:'primary'|'splash'}
 | {kind:'genesis';nearbyEnemies:number;undead:boolean}
 | {kind:'dragon-tail';markedTargets:number;target:'primary'|'splash'}
 | {kind:'tiger';}
 | {kind:'rampage';};
type Result={sourceVersion:string;rawBase:number;descriptor:JerryCurrentDescriptor|null;factors:Readonly<Record<string,number>>;notes:string};
/** Explicit archived condition evidence, not a combat state machine. Only
 * the two unambiguous melee references can use the legacy power estimator.
 * All numeric factors remain isolated; absent scaling is never guessed. */
export function jerryCurrentArchivedTriggerCandidate(catalog:SkillCatalog|null|undefined,job:string,skill:string,condition:Conditions|null|undefined):Result|null{
 if(!condition||!Object.hasOwn(evidence,skill)||!match(catalog,job,skill as Key))return null;
 const rawBase=evidence[skill as Key].base;
 const result=(factors:Record<string,number>,notes:string,base?:number):Result=>({sourceVersion:version,rawBase,factors,notes,descriptor:base===undefined?null:{kind:'melee',base,sourceVersion:version,notes}});
 if(skill==='auto_counter'&&condition.kind==='received-hit'){
  if(condition.receivedHit!==true||!['primary','splash'].includes(condition.target))return null;
  if(condition.target==='splash')return result({},'副目標傷害較弱但倍率未登錄；待核。');
  return result({},'明確選擇受擊且反擊主目標；只估單一基礎值，不包含反擊天賦命中效果、觸發間隔或副目標。實際受擊可觸發性未核。',rawBase);
 }
 if(skill==='genesis_ray'&&condition.kind==='genesis'){
  const {nearbyEnemies,undead}=condition;
  if(!Number.isSafeInteger(nearbyEnemies)||nearbyEnemies<0||typeof undead!=='boolean')return null;
  const nearby=(100+Math.min(nearbyEnemies,10)*1.5)/100,enemy=undead?2:1;
  const notes='五道光只有描述，不計五擊；身邊敵數與不死加成獨立揭露，兩個非1加成的疊算順序未核。';
  return result({nearby,undead:enemy},notes,nearby===1||enemy===1?rawBase*(nearby===1?enemy:nearby):undefined);
 }
 if(skill==='dragon_tail'&&condition.kind==='dragon-tail'){
  if(!Number.isSafeInteger(condition.markedTargets)||condition.markedTargets<0||condition.markedTargets>3||!['primary','splash'].includes(condition.target))return null;
  if(condition.markedTargets===0&&condition.target==='splash')return null;
  return result({isolated:condition.target==='splash'?0.4:condition.markedTargets===0?0.6:1},'標記目標情境倍率；標記選取、無標記副目標、爆炸重疊及威力選取未核，不算傷害。');
 }
 if(skill==='tiger_cannon'&&condition.kind==='tiger')return result({currentHpCostFraction:0.04,maximumBonus:0.5},'損血增傷曲線及取樣扣血順序未核，不由當前HP推算技能傷害。');
 if(skill==='rampage_blaster'&&condition.kind==='rampage')return result({},'消耗所有氣彈；氣彈數量和每顆係數關係未核，不計傷害。');
 return null;
}
