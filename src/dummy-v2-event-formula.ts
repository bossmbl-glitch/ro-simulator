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
 if(calculation?.kind!=='hit-multiplier'||!['thunder','pharaoh','burrow','phantom','energyLink','frostBite'].includes(source))return null;
 const {hit,multiplier}=calculation;
 const formulaKey='dummy-v2:'+source+':hit-multiplier';
 return capturedFormula(versionId,formulaKey,amount,{
  reference:'dummy-v2-triggers.ts:hit',sourceVersion:versionId,confidence:'estimated',
  scope:'Exact operands in the modeled hit contribution; real game formula unverified.',
 },{
  domain:'damage',expression:'{hit} * {multiplier}',substituted:`${hit} * ${multiplier}`,
  inputs:{hit,multiplier},inputUnits:{hit:'damage',multiplier:'multiplier'},
  rounding:'No explicit rounding; use the recorded model contribution.',
  assumptions:['The hit includes prior model modifiers. The causal parent is not necessarily the entire hit operand.'],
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
