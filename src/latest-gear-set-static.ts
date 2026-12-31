import type {Equipment} from './types.ts';
import type {GearTierOption} from './tier.ts';
import type {ReleaseBundle} from './game-release-data.ts';
import {canonicalJson} from './version-core.ts';
import {releaseHellSetBonusExample,type HellSetCounts} from './game-release-effect-rules.ts';
import {latestHellGearDisplay} from './latest-hell-gear-display.ts';
import legacy from './data/hans-gear-sets.json' with {type:'json'};

const IDs=['hell_dragon','hell_crimson','hell_abyss'] as const;
const members=[[18691,15014,2532,2483,2779,2780],[5227,15008,2568,2469,2861,2894],[5138,15055,2589,2447,2891,2858]];
const slots=['head_top','armor','garment','shoes','acc','acc'];
const physical:Record<string,string>={'head-top':'head_top',armor:'armor',garment:'garment',shoes:'shoes','accessory-left':'acc','accessory-right':'acc'};
const caps=['傷害 +18%','對頭目與菁英的傷害 +30%','最大 HP +10%','減傷 +5%','STR +5','DEX +5','INT +5','VIT +5'];
const bonuses=[
 [['最大 HP +6%','減傷 +3%'],['傷害 +9%','對頭目與菁英的傷害 +14%','STR +3','VIT +3'],['傷害 +9%','對頭目與菁英的傷害 +16%','最大 HP +4%','減傷 +2%']],
 [['最大 HP +4%','減傷 +2%'],['傷害 +9%','對頭目與菁英的傷害 +14%','STR +5','DEX +5','VIT +4'],['傷害 +9%','對頭目與菁英的傷害 +16%','最大 HP +2%','減傷 +1%']],
 [['最大 HP +4%','減傷 +2%'],['傷害 +9%','對頭目與菁英的傷害 +14%','INT +5','VIT +5','DEX +4'],['傷害 +9%','對頭目與菁英的傷害 +16%','最大 HP +2%','減傷 +1%']]
];
type SelectedGear=Readonly<{item:Equipment;version:GearTierOption;partKey:string}>;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const same=(a:unknown,b:unknown)=>{try{return canonicalJson(a)===canonicalJson(b);}catch{return false;}};
const no=(reason:string)=>({status:'unknown' as const,reason,sets:[],effects:[] as string[]});
/** Exactly the 0.38 archive's documented static H5 sets. Old 24 groups are
 * already included by activeLoadoutGearSets; never repeat their bonuses.
 * Caller provides the upstream resolved equipment selections, not raw IDs. */
export function latestHellSetStaticBonus(bundle:ReleaseBundle|undefined,equipped:readonly SelectedGear[]){
 if(!bundle)return no('沒有目前凍結圖鑑');
 // Common non-H5 roles: no full archive comparison or set replay needed.
 if(!equipped.some(e=>e.version.hell5&&members.some(m=>m.includes(e.item.id))))return {status:'known' as const,sets:[],effects:[] as string[],traces:[],scope:'沒有已選地獄Ⅴ套裝部件'};
 const g=bundle['src/data/hans-gear-sets.json'],v=bundle['src/data/hans-v0380.json'];
 if(!record(v)||v.version!=='0.38.0'||!record(g)||!Array.isArray(g.sets)||g.sets.length!==27||!same(g.sets.slice(0,24),legacy.sets)||!same(g.hellCap,caps))return no('套裝登錄或共同上限不符');
 const groupNames:string[]=[];
 for(let i=0;i<IDs.length;i++){
  const s=g.sets[24+i];
  if(!record(s)||s.id!==IDs[i]||s.needH5!==true||s.tier!==10||typeof s.name!=='string'||!Array.isArray(s.pieces)||s.pieces.length!==6||!same(s.bonuses,bonuses[i].map((effects,n)=>({pieces:(n+1)*2,effects}))))return no('地獄Ⅴ套裝門檻不符');
  if(!s.pieces.every((p,j)=>Array.isArray(p)&&p.length===1&&record(p[0])&&p[0].id===members[i][j]&&p[0].slot===slots[j]))return no('地獄Ⅴ套裝部件不符');
  groupNames.push(s.name);
 }
 const counts={hell_dragon:0,hell_crimson:0,hell_abyss:0};const knownIds=new Set<number>(),usedSlots=new Set<string>();
 for(const e of equipped){
  const i=members.findIndex(m=>m.includes(e.item.id));
  if(i<0||!e.version.hell5)continue; // generic H5 is not a set component
  const p=members[i].indexOf(e.item.id),expected=slots[p];
  if(e.version.tier!==10||!e.version.raid||e.version.difficulty!==6||e.version.hell5Exclusive!==true||e.version.observedT11||e.version.t11||e.version.enhanced||e.item.slot!==expected||physical[e.partKey]!==expected||knownIds.has(e.item.id)||usedSlots.has(e.partKey)||!latestHellGearDisplay(e.item,bundle))return no('合格部件、地獄Ⅴ專屬來源或實體部位未核對');
  knownIds.add(e.item.id);usedSlots.add(e.partKey);counts[IDs[i]]++;
 }
 const result=releaseHellSetBonusExample('0.38.0',bundle,counts satisfies HellSetCounts);
 if(result.status!=='known')return no(result.reason);
 const sets=IDs.flatMap((id,i)=>counts[id]>=2?[{id,name:groupNames[i],pieces:counts[id]}]:[]);
 const effects=result.bonuses.filter(b=>b.applied>0).map(b=>b.name+' +'+b.applied+b.unit);
 return {status:'known' as const,sets,effects,traces:result.bonuses,scope:'凍結0.38圖鑑靜態角色投影，非現行遊戲完整戰鬥'};
}
