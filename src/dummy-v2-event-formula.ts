import type {DamageCalculation,DummySource} from './dummy-v2-engine.ts';
import type {FormulaResult} from './formula-engine.ts';
import type {Evidence} from './version-core.ts';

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
 if(calculation?.kind!=='hit-multiplier'||(source!=='thunder'&&source!=='pharaoh'))return null;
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
