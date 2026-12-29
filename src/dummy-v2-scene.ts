import {assertKey,canonicalJson,immutableJson} from './version-core.ts';
import {dummyV2Engine,dummyV2Sources,isDummyV2ReportSummary} from './dummy-v2-report.ts';

// WIP 0012ff0 identity table, independent of future live card data.
const ids=[4678,4430,4997,4462,4675,4147,4148,4238,4352,4679,4121,4330,4487,4359,4374,
 4168,4243,4236,4488,4365,4276,4263,4456,4441,4989,4985,4601,4992,4993,4485,
 4386,4128,4673,4534,4990,4677,4689,4682,4691];
const heroes:Record<number,number>={4651:4352,4968:4359,4970:4236,4971:4990,4972:4374,4975:4365,4976:4121,4978:4148,4979:4989};
export function isV2EffectCard(id:number){return ids.includes(heroes[id]??id);}
type Source=typeof dummyV2Sources[number];
export type V2Ability={effect:Exclude<Source,'direct'|'pillarBurn'>;hero:boolean;level:number;params:Record<string,number>};
export type V2Scene={
 modelId:string;job:string;skill:'rolling_cutter';level:number;mode:'raid'|'expedition';skillBonus:number;
 trial:false;signatureEnabled:boolean;burnCrit:boolean;unmodeledCards:string[];
 duration:number;gap:number;targetCount:number;targetsHit:number;radius:number;hurtGap:number;
 crit:number;critMultiplier:number;dotBonus:number;hpBonus:number;burnMultiplier:number;
 incomingDamage:number;playerHp:number;primaryHp:number;primaryBoss:boolean;playerMaxHp:number;rawGearCardFlee:number;
 catalogIds:number[];abilities:V2Ability[];
 direct:{basis:'measured-input-estimate';measuredCrit:number;overflow:number}|
  {basis:'model-input-estimate';baseBeforeSignature:number;bossFactor:number;overflow:number};
};
export type V2Report=Record<Source,{damage:number;primary:number;activations:number;hits:number}>;
export type V2Run={engine:typeof dummyV2Engine;newer:boolean;signature:number;scene:V2Scene;
 hits:[number,number][];report:V2Report;allDps:number;primaryDps:number};
type Pair={engine:typeof dummyV2Engine;jerry:V2Run;reference:V2Run};
const exact=(v:object,keys:string)=>{
 const names=keys.split(' ');
 return Object.keys(v).length===names.length&&names.every(k=>Object.hasOwn(v,k));
};
const range=(n:number,min:number,max=Number.MAX_VALUE)=>Number.isFinite(n)&&n>=min&&n<=max;
const integer=(n:number,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&range(n,1,max);
export function validV2Scene(s:V2Scene):boolean{
 assertKey(s.modelId);assertKey(s.job);
 if(!exact(s,'modelId job skill level mode skillBonus trial signatureEnabled burnCrit unmodeledCards duration gap targetCount targetsHit radius hurtGap crit critMultiplier dotBonus hpBonus burnMultiplier incomingDamage playerHp primaryHp primaryBoss playerMaxHp rawGearCardFlee catalogIds abilities direct')||
  s.trial!==false||s.skill!=='rolling_cutter'||!integer(s.level,30)||!['raid','expedition'].includes(s.mode)||
  ![s.signatureEnabled,s.burnCrit,s.primaryBoss].every(x=>typeof x==='boolean')||
  !Array.isArray(s.unmodeledCards)||!s.unmodeledCards.every(x=>typeof x==='string'&&x.trim())||
  !range(s.duration,1,120)||!range(s.gap,.1,120)||!integer(s.targetCount,12)||!integer(s.targetsHit,s.targetCount)||
  !range(s.radius,0,60)||!range(s.hurtGap,0,120)||!range(s.incomingDamage,0,1e30)||
  !range(s.playerHp,0,100)||!range(s.primaryHp,0,100)||!range(s.playerMaxHp,Number.MIN_VALUE)||
  ![s.rawGearCardFlee,s.skillBonus,s.crit,s.dotBonus].every(Number.isFinite)||!range(s.hpBonus,0)||
  !range(s.critMultiplier,Number.MIN_VALUE)||s.burnMultiplier!==(s.burnCrit?s.critMultiplier:1))return false;
 const d=s.direct;
 if(!range(d.overflow,0))return false;
 if(d.basis==='measured-input-estimate'){
  if(!exact(d,'basis measuredCrit overflow')||!range(d.measuredCrit,Number.MIN_VALUE,1e30))return false;
 }else if(d.basis!=='model-input-estimate'||s.job!=='guillotine_cross'||!exact(d,'basis baseBeforeSignature bossFactor overflow')||
  !range(d.baseBeforeSignature,0)||!range(d.bossFactor,0)||(!s.primaryBoss&&d.bossFactor!==1))return false;
 if(!Array.isArray(s.catalogIds)||!s.catalogIds.every(id=>integer(id))||!Array.isArray(s.abilities))return false;
 const active=s.catalogIds.filter(isV2EffectCard);
 return active.length===s.abilities.length&&active.every((id,i)=>{
  const a=s.abilities[i];
  return exact(a,'effect hero level params')&&a.hero===Object.hasOwn(heroes,id)&&
   a.effect===dummyV2Sources[1+ids.indexOf(heroes[id]??id)]&&integer(a.level,22)&&
   typeof a.params==='object'&&!Array.isArray(a.params)&&Object.keys(a.params).length>0&&Object.values(a.params).every(Number.isFinite);
 });
}

// Match the operation order of the resolved direct callback, including measured overrides.
export function v2Hit(s:V2Scene,signature:number,target:number,critical:boolean){
 const d=s.direct;
 if(d.basis==='measured-input-estimate')return critical?d.measuredCrit:d.measuredCrit*(1+d.overflow)/Math.max(1,s.critMultiplier+d.overflow);
 return d.baseBeforeSignature*signature*((critical?s.critMultiplier:1)+d.overflow)*(s.primaryBoss&&target===0?d.bossFactor:1);
}
function validRun(r:V2Run,newer:boolean){
 const s=r.scene;
 if(!exact(r,'engine newer signature scene hits report allDps primaryDps')||r.newer!==newer||
  !(newer?(s.signatureEnabled?range(r.signature,Number.MIN_VALUE):r.signature===1):range(r.signature,1,100))||
  !validV2Scene(s)||!isDummyV2ReportSummary({...r,duration:s.duration})||
  !Array.isArray(r.hits)||r.hits.length!==s.targetCount)return false;
 const active=new Set(s.abilities.map(a=>a.effect));
 return dummyV2Sources.every(k=>{
  const line=r.report[k];
  return exact(line,'damage primary activations hits')&&(k==='direct'||active.has(k==='pillarBurn'?'pillar':k)||
   Object.values(line).every(n=>n===0));
 })&&r.hits.every((h,i)=>Array.isArray(h)&&h.length===2&&h.every((n,j)=>range(n,0)&&n===v2Hit(s,r.signature,i,j===1)));
}
export function isDummyV2Pair(value:unknown):value is Pair{
 try{
  canonicalJson(value);
  const p=value as Pair;
  return exact(p,'engine jerry reference')&&p.engine===dummyV2Engine&&validRun(p.jerry,false)&&validRun(p.reference,true)&&
   canonicalJson(p.jerry.scene)===canonicalJson(p.reference.scene);
 }catch{return false;}
}
export function freezeDummyV2Run(run:V2Run){
 const frozen=immutableJson(run);
 if(!validRun(frozen,frozen.newer))throw Error('Invalid v2 dummy run');
 return frozen;
}
export function freezeDummyV2Pair(jerry:V2Run,reference:V2Run){
 const pair=immutableJson({engine:dummyV2Engine,jerry,reference});
 if(!isDummyV2Pair(pair))throw Error('Invalid v2 dummy pair');
 return pair;
}
