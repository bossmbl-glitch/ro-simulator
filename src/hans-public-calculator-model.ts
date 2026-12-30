/** Independent arithmetic checked against the publicly visible third-party
 * calculator. It is not a JERRY rule, server damage, DPS or a claim that
 * reference coefficients are an exact live HANS runtime. The baseline is
 * Lv.1 / normal target / expedition / no signature / default conditions. */
export type PublicCalculatorCase={
 job:string;skill:string;kind:'melee'|'ranged'|'magic'|null;
 base:number;normalHit:number;normalFactor:number|null;
 canCrit?:boolean;criticalHit?:number;totalIfAllHit?:number|null;hitCount?:number|null;notes:string;
 powerType?:string;powerSelection?:string;scenario?:string;condition?:string;cooldownCorrection?:number;
};
export type ReferenceHitInput={
 job:string;skill:string;level:1;mode:'expedition';target:'normal';signature:false;
 powerPct:number;damageMultiplier:number;skillBonusPct:number;criticalMultiplier:number;
};
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function supportedReferencePower(row:PublicCalculatorCase){
 return row.kind??(row.powerType==='max-melee-ranged-magic'?'max-all':row.powerSelection==='max-melee-magic'?'max-melee-magic':null);
}
export function estimatePublicCalculatorHit(row:PublicCalculatorCase,input:ReferenceHitInput){
 if(row.job!==input.job||row.skill!==input.skill||!supportedReferencePower(row)||input.level!==1||
  input.mode!=='expedition'||input.target!=='normal'||input.signature!==false||
  ![row.base,row.normalHit,input.powerPct,input.damageMultiplier,input.skillBonusPct,input.criticalMultiplier].every(finite)||
  row.base<=0||row.normalHit<=0)return null;
 // The source rounds displayed normal damage. A displayed coefficient is
 // adopted only when it reproduces that baseline within rounding precision.
 const factor=finite(row.normalFactor)&&Math.abs(row.base*row.normalFactor-row.normalHit)<.005000001
  ?row.normalFactor:row.normalHit/row.base;
 const scaling=input.powerPct/100*input.damageMultiplier*(1+input.skillBonusPct/100);
 const normal=row.base*factor*scaling;
 const critical=row.canCrit===true?normal*input.criticalMultiplier:null;
 const all=finite(row.hitCount)&&Number.isSafeInteger(row.hitCount)&&row.hitCount>0&&finite(row.totalIfAllHit)
  &&Math.abs(row.normalHit*row.hitCount-row.totalIfAllHit)<=.0051*(row.hitCount+1)?normal*row.hitCount:null;
 if(!Number.isFinite(normal)||critical!==null&&!Number.isFinite(critical)||all!==null&&!Number.isFinite(all))return null;
 return {normal,critical,allIfHit:all,factor,source:'HANS 公開試算器參考（2026-12-30）',dps:null as null};
}
