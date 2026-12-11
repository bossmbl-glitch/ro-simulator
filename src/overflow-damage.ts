import rules from './data/hans-overflow-damage.json' with {type:'json'};

export type OverflowCastKind='none'|'single'|'area';

export interface OverflowInput{
 doubleChancePct:number;
 canDouble:boolean;
 pierceChancePct:number;
 pierceBuffPct?:number;
 archerBow?:boolean;
 canPierce:boolean;
 castHastePts:number;
 dex:number;
 castKind:OverflowCastKind;
 pvp:boolean;
 /** Optional server-override conversion weights and total cap (%). Defaults to client ovDef. */
 kDouble?:number;
 kPierce?:number;
 kCast?:number;
 capPct?:number;
}

export interface OverflowResult{
 /** Raw overflow amounts as fractions (1.0 = 100% overflow; castHaste 1.0 = 100 pts). */
 doubleOverflowPct:number;
 pierceOverflowPct:number;
 castEffectivePct:number;
 castActive:boolean;
 dexRequired:number|null;
 /** Per-stat hit multiplier contribution BEFORE total cap (after PvP scaling). */
 doubleMult:number;
 pierceMult:number;
 castMult:number;
 /** Total hit multiplier bonus added to (1 + ovx) on non-crit or (critMult + critx + ovx) on crit. */
 totalMult:number;
 uncappedTotalMult:number;
 capped:boolean;
 /** Effective damage multiplier for a non-crit hit: 1 + totalMult. */
 nonCritFactor:number;
}

export const OVERFLOW_RULES=rules;

const clampNum=(v:number)=>Number.isFinite(v)?Math.max(0,v):0;
const clampK=(v:number|undefined,def:number)=>v!==undefined&&Number.isFinite(v)?Math.min(rules.maxK,Math.max(0,v)):def;
const round4=(v:number)=>Math.round(v*10000)/10000;

/** Matches HANS RO_SCAP().ovx() and panel ovRow() formulas. */
export function computeOverflowDamage(input:OverflowInput):OverflowResult{
 const kD=clampK(input.kDouble,rules.defaults.doubleK);
 const kP=clampK(input.kPierce,rules.defaults.pierceK);
 const kC=clampK(input.kCast,rules.defaults.castHasteK);
 const capPct=input.capPct!==undefined&&Number.isFinite(input.capPct)&&input.capPct>0?input.capPct:0;
 const pvpScale=input.pvp?rules.pvpFactor:1;

 const dblFrac=clampNum(input.doubleChancePct)/100;
 const aD=input.canDouble?Math.max(0,dblFrac-1):0;

 const pierceTotalFrac=(clampNum(input.pierceChancePct)+clampNum(input.pierceBuffPct??0))/100+(input.archerBow?rules.archerBowBonus:0);
 const aP=input.canPierce?Math.max(0,pierceTotalFrac-rules.pierceCap):0;

 const dexRequired=input.castKind==='area'?rules.dexThreshold.area:input.castKind==='single'?rules.dexThreshold.single:null;
 const castActive=dexRequired!==null&&clampNum(input.dex)>=dexRequired;
 const aC=castActive?clampNum(input.castHastePts)/100:0;

 const effD=kD*aD;
 const effP=kP*aP;
 const effC=kC*aC;

 const rawTotal=rules.critX*(effD+effP+effC);
 const cappedTotal=capPct>0?Math.min(rawTotal,rules.critX*capPct/100):rawTotal;
 const capped=capPct>0&&rawTotal>cappedTotal+1e-9;

 const totalMult=round4(cappedTotal*pvpScale);
 const uncappedTotalMult=round4(rawTotal*pvpScale);

 return {
  doubleOverflowPct:round4(aD*100),
  pierceOverflowPct:round4(aP*100),
  castEffectivePct:round4(effC*100),
  castActive,
  dexRequired,
  doubleMult:round4(rules.critX*effD*pvpScale),
  pierceMult:round4(rules.critX*effP*pvpScale),
  castMult:round4(rules.critX*effC*pvpScale),
  totalMult,
  uncappedTotalMult,
  capped,
  nonCritFactor:round4(1+totalMult),
 };
}
