import type {DamageCalculation,DummySource} from './dummy-v2-engine.ts';
import type {FormulaResult} from './formula-engine.ts';
import type {Evidence} from './version-core.ts';
import type {V2Run} from './dummy-v2-scene.ts';

type Trace=NonNullable<FormulaResult['trace']>;
/** A delayed burn pool can contain several ignitions, and no activation IDs are retained. */
export function uncapturedFormulaReason(source:DummySource) {
 return source==='ifrit'||source==='areaBurn'||source==='pillarBurn'
  ?' (delayed pooled burn; contributing activations and exact formula operands not captured)'
  :source==='direct'?' (direct callback operands not traced)':' (formula operands not captured)';
}

/** Record the already produced model amount. No registry lookup or new damage simulation. */
function capturedFormula(versionId:string,formulaKey:string,amount:number,evidence:Evidence,trace:Omit<Trace,'evidence'|'resolvedRules'>):FormulaResult {
 return {status:'known',versionId,formulaKey,value:amount,unit:'damage',confidence:'estimated',reason:null,
  trace:{...trace,resolvedRules:{},evidence:[{key:formulaKey,definedIn:versionId,evidence}]}};
}

export function hitMultiplierFormula(versionId:string,source:DummySource,amount:number,calculation?:DamageCalculation):FormulaResult|null {
 if(!calculation||calculation.kind==='direct')return null;
 const kind=calculation.kind;
 const formulaKey='dummy-v2:'+source+':'+kind;
 const rounding='No explicit rounding; use the recorded model contribution.';
 if(kind==='ambush-increment'){
  if(source!=='ambush')return null;
  const {before,multiplier}=calculation;
  return capturedFormula(versionId,formulaKey,amount,{
   reference:'dummy-v2-engine.ts:simulateTrainingDummy ambush increment',sourceVersion:versionId,confidence:'estimated',
   scope:'Exact operands in the modeled main-hit increment; real game formula unverified.',
  },{
   domain:'damage',expression:'({before} * {multiplier}) - {before}',substituted:`(${before} * ${multiplier}) - ${before}`,
   inputs:{before,multiplier},inputUnits:{before:'damage',multiplier:'multiplier'},rounding,
   assumptions:['The before value includes preceding model modifiers. Only the additional damage is recorded, not the whole modified hit. The causal parent is not necessarily the entire before operand.'],
  });
 }
 if(kind==='frozen-current-4985-increment'){
  if(source!=='execute')return null;
  const {hit,multiplier,op}=calculation,{binding:b,hpAtCheck,maxTargetHp,targetKind}=op,p=b.params;
  const ratio=hpAtCheck/maxTargetHp,chosen=targetKind==='boss'?p.boss:p.mult;
  if(!Number.isFinite(hit)||hit<0||!(ratio>0&&ratio<p.hp)||multiplier!==chosen-1||hit*multiplier!==amount)return null;
  return capturedFormula(versionId,formulaKey,amount,{
   reference:b.source.mechanicsSha+'; '+op.reference,sourceVersion:b.source.version,confidence:'estimated',
   scope:'Frozen 0.38 rank parameter, explicit per-contact target state and exact existing conditional modifier order. No server HP settlement or ordering parity verified.',
  },{
   domain:'damage',expression:'{hit} × ({chosenMultiplier} − 1)',substituted:`${hit} × (${chosen} − 1)`,
   inputs:{hit,chosenMultiplier:chosen,targetHp:hpAtCheck,maxTargetHp,hpRatio:ratio,threshold:p.hp,targetKind,slotId:b.slotId,rank:b.rank,cardKey:b.cardKey,params:p,nativeEventId:op.nativeEventId,receiptId:op.receiptId},
   inputUnits:{hit:'damage',chosenMultiplier:'multiplier',targetHp:'HP',maxTargetHp:'HP',hpRatio:'fraction',threshold:'fraction'},rounding,
   assumptions:['Only the increment is counted; the same modified hit is used in the subsequent historical V2 model hooks. Unlike 4357, this is not an execute kill. HP at threshold and absent HP do not trigger.'],
  });
 }
 if(kind==='timed-average-multiplier'){
  if(!['meteor','bomb','sun','sandWolves','beastPack'].includes(source))return null;
  const {averageHit,multiplier}=calculation;
  if(![averageHit,multiplier].every(v=>Number.isFinite(v)&&v>=0)||averageHit*multiplier!==amount)return null;
  return capturedFormula(versionId,formulaKey,amount,{
   reference:'dummy-v2-triggers.ts:scheduled average-hit card',sourceVersion:versionId,confidence:'estimated',
   scope:'Exact operands captured at the original timer; no real server formula or target/skill trigger claimed.',
  },{
   domain:'damage',expression:'{averageHit} * {multiplier}',substituted:`${averageHit} * ${multiplier}`,
   inputs:{averageHit,multiplier},inputUnits:{averageHit:'damage',multiplier:'multiplier'},rounding,
   assumptions:['Average is the existing running modeled hit value: first eligible hit, then 97% previous average + 3% current modified hit. It was captured before the timer contribution, not attributed to an arbitrary native skill.'],
  });
 }
 if(kind==='sand-wolves-recent-dps'){
  if(source!=='sandWolves')return null;
  const {recentDps,bite,dK,rawCrit,xK}=calculation;
  if(![recentDps,bite,dK,rawCrit,xK].every(v=>Number.isFinite(v)&&v>=0)||recentDps*bite*dK*(1+rawCrit*xK)!==amount)return null;
  return capturedFormula(versionId,formulaKey,amount,{
   reference:'dummy-v2-triggers.ts:scheduled newer sand wolves bite',sourceVersion:versionId,confidence:'estimated',
   scope:'Original modeled rolling three-second direct-hit-window operands, not current live game formula.',
  },{
   domain:'damage',expression:'{recentDps} * {bite} * {dK} * (1 + {rawCrit} * {xK})',substituted:`${recentDps} * ${bite} * ${dK} * (1 + ${rawCrit} * ${xK})`,
   inputs:{recentDps,bite,dK,rawCrit,xK},inputUnits:{recentDps:'damage/sec',bite:'sec',dK:'multiplier',rawCrit:'fraction',xK:'multiplier'},rounding,
   assumptions:['Original newer V2 preview branch only; rolling three-second modeled post-modifier direct damage divided by three. Not substituted into the frozen shared old V2 runtime.'],
  });
 }
 let reference:string;
 let assumptions:string[];
 if(kind==='hit-multiplier'){
  if(!['thunder','pharaoh','burrow','phantom','energyLink','frostBite'].includes(source))return null;
  reference='dummy-v2-triggers.ts:hit';
  assumptions=['The hit includes prior model modifiers. The causal parent is not necessarily the entire hit operand.'];
 }else if(kind==='conditional-increment'){
  if(!['burningKnight','samurai','highHp','lowHp','demonBlood','execute','curse','nightmare','overload','frostBite','solstice'].includes(source))return null;
  reference='dummy-v2-triggers.ts:modify';
  assumptions=['The hit is the value before this specific conditional modifier, including previous modifiers. Only the increment is recorded. The causal parent is not necessarily the entire hit operand.'];
 }else if(kind==='ambush-splash'){
  if(source!=='ambush')return null;
  reference='dummy-v2-engine.ts:simulateTrainingDummy ambush splash';
  assumptions=['The hit is the modified hit after ambush. This records the other-target splash only, not a second copy of the directly hit target damage. The causal parent is not necessarily the entire hit operand.'];
 }else return null;
 const {hit,multiplier}=calculation;
 return capturedFormula(versionId,formulaKey,amount,{
  reference,sourceVersion:versionId,confidence:'estimated',
  scope:'Exact operands in the modeled hit contribution; real game formula unverified.',
 },{
  domain:'damage',expression:'{hit} * {multiplier}',substituted:`${hit} * ${multiplier}`,
  inputs:{hit,multiplier},inputUnits:{hit:'damage',multiplier:'multiplier'},rounding,assumptions,
 });
}

type DirectInputs=Readonly<{primaryNormal:number;primaryCritical:number;otherNormal:number;otherCritical:number}>;
export function observedDirectFormula(versionId:string,amount:number,target:number,inputs:DirectInputs,calculation?:DamageCalculation):FormulaResult|null {
 if(calculation?.kind!=='direct')return null;
 const {critical}=calculation;
 const selectedInput=target===0?(critical?'primaryCritical':'primaryNormal'):(critical?'otherCritical':'otherNormal');
 const selectedValue=inputs[selectedInput];
 if(selectedValue!==amount)throw Error('Observed direct provenance disagrees with recorded contribution');
 const formulaKey='observed-skill-v2:direct-selected-input';
 return capturedFormula(versionId,formulaKey,amount,{
  reference:'observed-skill-dummy.ts:direct',sourceVersion:versionId,confidence:'estimated',
  scope:'Selection among four explicit damage inputs with the modeled target and critical flag; no inferred game damage.',
 },{
  domain:'damage',expression:'{selectedValue}',substituted:String(selectedValue),
  inputs:{selectedInput,selectedValue,critical,target},inputUnits:{selectedInput:'field',selectedValue:'damage',critical:'boolean',target:'target index'},
  rounding:'None; recorded explicit input.',
  assumptions:['This records input selection and modeled critical cadence, not an inferred skill multiplier or verified game formula.'],
 });
}

/** Use the frozen resolved run, never current controls or a newer rules registry. */
export function v2DirectFormula(versionId:string,amount:number,run:V2Run,target:number,critical:boolean):FormulaResult {
 const {scene,signature,hits}=run,d=scene.direct;
 if(hits[target]?.[critical?1:0]!==amount)throw Error('Direct model provenance disagrees with captured hit');
 const evidence:Evidence={reference:'dummy-v2-scene.ts:v2Hit / dummy-v2-adapter.ts:run',sourceVersion:versionId,
  confidence:'estimated',scope:'Frozen modeled direct hit and resolved signature; not a verified in-game damage formula.'};
 const assumptions=['The original direct callback value is retained. No game skill or formula parity is inferred.'];
 if(d.basis==='measured-input-estimate'){
  const {measuredCrit,overflow}=d,critMultiplier=scene.critMultiplier;
  const trace=critical
   ?{expression:'{measuredCrit}',substituted:String(measuredCrit)}
   :{expression:'{measuredCrit} * (1 + {overflow}) / max(1, {critMultiplier} + {overflow})',
     substituted:`${measuredCrit} * (1 + ${overflow}) / max(1, ${critMultiplier} + ${overflow})`};
  return capturedFormula(versionId,'dummy-v2:direct-measured-input',amount,evidence,{
   domain:'damage',...trace,inputs:{measuredCrit,overflow,critMultiplier,critical,target},
   inputUnits:{measuredCrit:'damage',overflow:'multiplier',critMultiplier:'multiplier',critical:'boolean',target:'target index'},
   rounding:'No explicit rounding; use the original callback amount.',assumptions});
 }
 const {baseBeforeSignature,bossFactor,overflow}=d;
 const critFactor=critical?scene.critMultiplier:1;
 const appliedBossFactor=scene.primaryBoss&&target===0?bossFactor:1;
 return capturedFormula(versionId,'dummy-v2:direct-model-input',amount,evidence,{
  domain:'damage',expression:'{baseBeforeSignature} * {signature} * ({critFactor} + {overflow}) * {appliedBossFactor}',
  substituted:`${baseBeforeSignature} * ${signature} * (${critFactor} + ${overflow}) * ${appliedBossFactor}`,
  inputs:{baseBeforeSignature,signature,critFactor,overflow,appliedBossFactor,critical,target},
  inputUnits:{baseBeforeSignature:'damage',signature:'multiplier',critFactor:'multiplier',overflow:'multiplier',appliedBossFactor:'multiplier',critical:'boolean',target:'target index'},
  rounding:'No explicit rounding; use the original callback amount.',assumptions});
}
