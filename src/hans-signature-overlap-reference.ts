import {advancedSignatureReference,type SignatureMode} from './advanced-signature-reference.ts';
import snapshot from './data/hans-v0370-advanced-signatures.json' with {type:'json'};

type OverlapCase={skillFactor:number;publicEnhancement:number;bossFactor:number;displayedNormalFactor:number;
 base:number;displayedNormalHit:number;signatureCoefficient:number;target:'normal'|'boss'};
/** Public calculator UI observed 2026-12-30. All cases use Lv.1, 100%
 * panel power, damage ×1 and crit ×1; the default expedition target is
 * a normal enemy and the default raid target is boss/elite. No other
 * condition, signature, hit count, or DPS is inferred. */
const cases:Readonly<Record<string,OverlapCase>>={
 'ranger:aimed_bolt:expedition':{skillFactor:1.22,publicEnhancement:1.25,bossFactor:1,displayedNormalFactor:1.525,base:184,displayedNormalHit:280.6,signatureCoefficient:1.5,target:'normal'},
 'ranger:aimed_bolt:raid':{skillFactor:1.38,publicEnhancement:1.43,bossFactor:1,displayedNormalFactor:1.9734,base:184,displayedNormalHit:363.11,signatureCoefficient:1.3,target:'boss'},
 'guillotine_cross:rolling_cutter:expedition':{skillFactor:1.07,publicEnhancement:1,bossFactor:1,displayedNormalFactor:1.07,base:31,displayedNormalHit:33.17,signatureCoefficient:1.15,target:'normal'},
 'guillotine_cross:rolling_cutter:raid':{skillFactor:1.09,publicEnhancement:1,bossFactor:3.92,displayedNormalFactor:4.2728,base:31,displayedNormalHit:132.46,signatureCoefficient:1.1,target:'boss'},
};
export function hansSignatureOverlapReference({job,skill,mode,target,selected}:{
 job:string;skill:string;mode:SignatureMode;target:'normal'|'boss';selected:boolean;
}){
 if(typeof selected!=='boolean'||(mode!=='expedition'&&mode!=='raid'))return null;
 const key=job+':'+skill+':'+mode;
 if(!Object.hasOwn(cases,key))return null;
 const row=cases[key];
 if(target!==row.target)return null;
 const signature=advancedSignatureReference(job,skill,mode);
 if(!signature||signature.coefficient!==row.signatureCoefficient)return null;
 // The D37 calculator evidence specifies that overlapping career enhancement
 // and signature take the stronger factor, rather than multiplying both.
 const chosen=selected?signature.coefficient:1;
 const baselineFactor=row.skillFactor*row.bossFactor*row.publicEnhancement;
 if(Math.abs(baselineFactor-row.displayedNormalFactor)>1e-9||
    Math.abs(row.base*baselineFactor-row.displayedNormalHit)>.005001)return null;
 const effectiveEnhancement=Math.max(row.publicEnhancement,chosen);
 const factor=row.skillFactor*row.bossFactor*effectiveEnhancement;
 return {job,skill,mode,target,selected,
  skillFactor:row.skillFactor,bossFactor:row.bossFactor,publicEnhancement:row.publicEnhancement,
  signatureAvailable:signature.coefficient,signatureApplied:chosen,effectiveEnhancement,
  baselineFactor,factor,incrementalFactor:factor/baselineFactor,
  base:row.base,baselineNormalHit:row.displayedNormalHit,
  estimatedNormalHitAt100Power:row.base*factor,
  source:{url:snapshot.source.page,version:snapshot.source.publishedDataVersion,checkedAt:'2026-12-30',pageRevision:'9d8e1fac3179',
   logicHash:snapshot.source.coefficientLogic.sha256,caseType:'visible baseline plus audited overlap rule',scope:'公開 HANS 參考試算，不代表 JERRY 或實際伺服器數值。'}};
}
