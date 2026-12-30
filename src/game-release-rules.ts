import {compareGameVersions,type ReleaseBundle} from './game-release-data.ts';
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
export type HANSRuleValue={name:string;whole:number|null;affix:number|null;affixScale?:number;before?:number;source:string;scope:string};
/** Source-visible equipment coefficients only. Never change a current role or infer other coefficients. */
export function releaseEquipmentRules(version:string,bundle:ReleaseBundle):HANSRuleValue[]{
 const data=bundle['src/data/hans-equipment-difficulty.json'];const rows:HANSRuleValue[]=[];
 if(object(data)&&Array.isArray(data.difficulty)){
  for(const d of data.difficulty){
   if(!object(d)||typeof d.name!=='string')continue;
   rows.push({name:d.name,whole:finite(d.multiplier)?d.multiplier:null,affix:finite(d.affixMultiplier)?d.affixMultiplier:null,source:'hans-equipment-difficulty.json',scope:'該維基節點既有難度參數'});
  }
 }
 const newer=bundle['src/data/hans-v0370.json'];
 if(compareGameVersions(version,'0.37.0')>=0&&object(newer)&&object(newer.hell5Multipliers)){
  const multipliers=newer.hell5Multipliers;
  const names={hell5:'地獄Ⅴ',t11Hell5:'T11・地獄Ⅴ',gachaT11:'轉蛋 T11'};
  for(const [id,name] of Object.entries(names)){
   const m=multipliers[id];if(!object(m)||!finite(m.after)||m.after<=0||!finite(m.before)||m.before<=0)continue;
   // The pinned 0.37/0.38 upstream raid-difficulties and equipment-stats code
   // map Hell V extra affixes to the Hell IV roll difficulty (2.3, display 1.13).
   // Do not assume future releases or T11/gacha share that branch.
   const pinned=['0.37.0','0.38.0'].includes(version)&&id==='hell5';
   const hell4=rows.find(r=>r.name==='地獄Ⅳ');
   const knownAffix=pinned&&hell4?.whole===1.13&&hell4.affix===2.3;
   rows.push({name,whole:m.after,before:m.before,affix:knownAffix?2.3:null,...(knownAffix?{affixScale:1.13}:{}),source:knownAffix?'hans-v0370.json + raid-difficulties.ts / equipment-stats.ts（46376db、19a55cb）':'hans-v0370.json',scope:'V0.37 公告整件倍率；PvP/公會戰/主戰場/世界王減半，套用順序待核'});
  }
 }
 return rows;
}
export function releaseNeutralFallback(version:string,bundle:ReleaseBundle):string|null{
 const d=bundle['src/data/hans-v0370.json'];
 if(compareGameVersions(version,'0.37.0')<0||!object(d)||!object(d.neutralFallback)||d.neutralFallback.enabled!==true||typeof d.neutralFallback.summary!=='string')return null;
 return d.neutralFallback.summary;
}
const stackNames:Record<number,string>={4694:'異●瘋兔',4700:'異●幽靈劍士',4705:'異●卡浩',4706:'異●惡魔女僕',4708:'異●狂暴小惡魔',4699:'異●裘卡（鬼牌）'};
type StackInput={max:Record<string,unknown>;tbl:Record<string,unknown>;jk:Record<string,unknown>;six:number[];core:number[]};
function stackData(version:string,bundle:ReleaseBundle):StackInput|null{
 if(compareGameVersions(version,'0.38.0')<0)return null;
 const file=bundle['src/data/hans-v0380.json'];
 if(!object(file)||!object(file.stack))return null;
 const s=file.stack;
 if(s.V!==2||s.step!==1_000_000||!object(s.max)||!object(s.tbl)||!object(s.jk)||!Array.isArray(s.six)||!Array.isArray(s.core)||!s.six.every(x=>Number.isInteger(x))||!s.core.every(x=>Number.isInteger(x)))return null;
 return {max:s.max,tbl:s.tbl,jk:s.jk,six:s.six as number[],core:s.core as number[]};
}
export function releaseStackCards(version:string,bundle:ReleaseBundle){
 const s=stackData(version,bundle);if(!s)return [];
 return s.six.flatMap(id=>{const max=s.max[String(id)];return Object.hasOwn(stackNames,id)&&finite(max)&&Number.isInteger(max)&&max>=2?[{id,name:stackNames[id],max,requiresPartner:id===4708}]:[]});
}
export type ReleaseStackResult={status:'known';extraGs:number;effectiveCopies:number;capped:boolean;reason:string}|{status:'unknown';reason:string};
/** HANS V0.38 source math, read-only extra displayed GS. Never used as damage. */
export function releaseStackExtraGs(version:string,bundle:ReleaseBundle,id:number,copies:number,critPercent:number,partner=false):ReleaseStackResult{
 const source=stackData(version,bundle);
 const unknown=(reason:string):ReleaseStackResult=>({status:'unknown',reason});
 if(!source||!source.six.includes(id))return unknown('此版本沒有已核對的疊加資料');
 const max=source.max[String(id)];if(!finite(max)||!Number.isInteger(max)||max<2||!Number.isInteger(copies)||copies<0||!finite(critPercent)||critPercent<0)return unknown('張數或暴擊率無效');
 const n=Math.min(copies,max),known=(extraGs:number,reason:string):ReleaseStackResult=>({status:'known',extraGs,effectiveCopies:n,capped:copies>max,reason});
 if(n<2)return known(0,'疊加從第2張起算');
 if(id===4708&&!partner)return known(0,'狂暴小惡魔需要指定搭配卡');
 if(id!==4699){
  const table=source.tbl[String(id)];if(!Array.isArray(table)||!finite(table[n])||table[n]<0)return unknown('此張數未登錄');
  return known(table[n],'讀取當版額外GS表');
 }
 const {p,s,cd,w,g1}=source.jk;
 if(![p,s,cd,w,g1].every(finite)||!finite(p)||!finite(s)||!finite(cd)||!finite(w)||!finite(g1)||p<=0||s<0||s>1||cd<=0||w<0||g1<0)return unknown('鬼牌來源參數未核對');
 const q=Math.min(1,critPercent/100);
 if(q===0)return known(0,'暴擊率為0');
 // Equivalent to the archived public HANS formula; explicit cap avoids
 // infinite reset expression at 100% rather than treating it as infinity GS.
 const factor=(cards:number)=>{const reset=q*Math.min(1,p*cards);const casts=reset>=1?60*cd:Math.min(60*cd,1/(1-reset));return (1-s)+s*casts};
 const value=Math.max(0,Math.round(w*Math.log(factor(n)/factor(1))-(n-1)*g1));
 return Number.isFinite(value)?known(value,'以當版鬼牌戰力公式計算，100%重置封頂'):unknown('鬼牌戰力公式無法核對');
}

/** Pinned HANS wiki display branch, not a verified server computation. */
export function releaseHell5AffixExample(version:string,bundle:ReleaseBundle,tier=10,handMultiplier=1){
 const row=releaseEquipmentRules(version,bundle).find(r=>r.name==='地獄Ⅴ');
 if(!row||row.affix!==2.3||row.affixScale!==1.13||!Number.isInteger(tier)||tier<1||tier>11||![1,1.5,2].includes(handMultiplier))return null;
 const rawPrimary=Math.round((tier+1)*row.affix);
 const rawCrit=Number(((tier+1)*row.affix*.01).toFixed(4));
 return {rawPrimary,displayPrimary:Math.round(rawPrimary*handMultiplier*row.affixScale),rawCrit,displayCritPercent:rawCrit*handMultiplier*row.affixScale*100};
}
/** Current role's exact active sockets only, no inventory or inactive-plan counts. */
export function releaseRoleStackPreview(version:string,bundle:ReleaseBundle,cardIds:readonly number[],critPercent:number,unresolved=false){
 const source=stackData(version,bundle);
 if(!source||unresolved||!finite(critPercent)||critPercent<0)return null;
 const exact=releaseStackCards(version,bundle),partner=cardIds.some(id=>source.core.includes(id));
 const rows=exact.flatMap(card=>{
  const copies=cardIds.filter(id=>id===card.id).length;
  return copies?[{...card,copies,result:releaseStackExtraGs(version,bundle,card.id,copies,critPercent,partner)}]:[];
 });
 const unresolvedVariants=cardIds.filter(id=>id>=1_000_000&&(source.six.includes(id%1_000_000)||source.core.includes(id%1_000_000)));
 const complete=unresolvedVariants.length===0&&rows.every(row=>row.result.status==='known');
 return {rows,partner,critPercent,unresolvedVariants,totalExtraGs:complete?rows.reduce((n,row)=>n+(row.result.status==='known'?row.result.extraGs:0),0):null};
}
