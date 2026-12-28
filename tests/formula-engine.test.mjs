import test from 'node:test';
import assert from 'node:assert/strict';
import {createVersionRegistry} from '../src/version-core.ts';
import {createFormulaEngine} from '../src/formula-engine.ts';
import {legacyFormulaHandlers} from '../src/legacy-formula-adapters.ts';
import {attackPower,basicAttackPower} from '../src/damage-formula.ts';
import {scoreEquipment} from '../src/equipment-gs.ts';
const evidence={reference:'synthetic fixture',sourceVersion:'fixture-1',confidence:'estimated',scope:'test model, not game validation'};
const known=value=>({status:'known',value,evidence});
function registry(){return createVersionRegistry([
 {id:'A',channel:'jerry-current',evidence,entries:{f:known({implementation:'linear'}),factor:known({implementation:'constants',parameters:{k:2}})}},
 {id:'B',channel:'hans-preview',evidence,entries:{f:known({implementation:'linear'}),factor:known({implementation:'constants',parameters:{k:3}})}},
 {id:'U',channel:'history',evidence,entries:{f:known({implementation:'linear'}),factor:{status:'unknown',reason:'No proof',evidence}}},
 {id:'U2',channel:'history',evidence,entries:{f:known({implementation:'linear'}),factor:known({implementation:'constants',parameters:{k:null}})}},
],'A');}
test('explicit version, dependencies, units and evidence; bounded memoization never mixes versions',()=>{
 let calls=0;
 const engine=createFormulaEngine(registry(),[{id:'linear',domain:'damage',unit:'damage',inputUnits:{hit:'damage'},dependencies:['factor'],compute(input,dep){calls++;return {value:input.hit*dep.factor.parameters.k,expression:'{hit} * {rules.factor.parameters.k}',rounding:'none',assumptions:['synthetic']};}}],2);
 const a=engine.evaluate('A','f',{hit:100});
 assert.equal(a.value,200);assert.equal(a.confidence,'estimated');assert.equal(a.trace.evidence.length,2);
 assert.equal(a.trace.substituted,'100 * 2');assert.equal(a.trace.resolvedRules.factor.parameters.k,2);
 assert.equal(engine.evaluate('A','f',{hit:100}),a);assert.equal(calls,1);
 assert.equal(engine.evaluate('B','f',{hit:100}).value,300);assert.equal(calls,2);
 engine.invalidate('A',['unrelated']);engine.evaluate('A','f',{hit:100});assert.equal(calls,2);
 engine.invalidate('A',['factor']);engine.evaluate('A','f',{hit:100});assert.equal(calls,3);
 assert.equal(engine.evaluate('U','f',{hit:100}).value,null);
 assert.equal(engine.evaluate('U','f',{hit:100}).status,'unknown');
 assert.equal(engine.evaluate('U2','f',{hit:100}).value,null,'unknown parameter must not coerce null to zero');
 assert.equal(engine.evaluate('A','f',{hit:null}).value,null);
 assert.equal(engine.evaluate('A','no-such-formula',{hit:100}).status,'missing');
 assert.throws(()=>engine.evaluate('no-version','f',{hit:100}),/Unknown rules version/);
 assert.throws(()=>{a.trace.inputs.hit=999;},TypeError);
});
test('unsupported implementations and non-finite model outputs cannot become zero',()=>{
 const db=createVersionRegistry([{id:'A',channel:'jerry-current',evidence,entries:{f:known({implementation:'bad'}),future:known({implementation:'future'})}}],'A');
 const engine=createFormulaEngine(db,[{id:'bad',domain:'damage',unit:'damage',inputUnits:{},dependencies:[],compute(){return {value:Infinity,expression:'overflow',rounding:'none',assumptions:[]};}}]);
 assert.equal(engine.evaluate('A','f',{}).status,'unknown');assert.equal(engine.evaluate('A','f',{}).value,null);
 assert.equal(engine.evaluate('A','future',{}).status,'unsupported');
});
test('compatibility adapters reuse actual legacy functions at normal, negative and branch boundaries',()=>{
 const entries=Object.fromEntries(legacyFormulaHandlers.map(h=>[h.id,known({implementation:h.id})]));
 const db=createVersionRegistry([{id:'A',channel:'jerry-current',evidence,entries}],'A'),engine=createFormulaEngine(db,legacyFormulaHandlers);
 for(const atk of [-100,0,15.46,100,1000])for(const tier of [1,2]){
  assert.equal(engine.evaluate('A','legacy:attack-power',{atk,tier}).value,attackPower(atk,tier));
  assert.equal(engine.evaluate('A','legacy:basic-attack-power',{atk,tier}).value,basicAttackPower(atk,tier));
 }
 for(const rule of [{kind:'normal',gear:100},{kind:'twoHand',legacy:120,gear:100},{kind:'shieldBonus',legacy:100,gear:110,cardMultiplier:1.5,gsMultiplier:1.11}]){
  const result=engine.evaluate('A','legacy:equipment-score',{rule,cardGs:7});
  assert.equal(result.value,scoreEquipment(rule,7));assert.equal(result.unit,'GS');
  assert.doesNotMatch(result.trace.substituted,/\{rule\./);
 }
 assert.equal(engine.evaluate('A','legacy:attack-power',{atk:100,tier:3}).status,'unknown');
});
