/** Compatibility adapters call existing implementations; they do not certify a complete game version. */
import {attackPower,basicAttackPower} from './damage-formula.ts';
import {scoreEquipment} from './equipment-gs.ts';
import type {EquipmentGsRule} from './equipment-gs.ts';
import type {FormulaHandler,FormulaInputs} from './formula-engine.ts';
import twoHanded from './data/hans-two-handed.json' with {type:'json'};

function number(inputs:FormulaInputs,key:string):number {
 const value=inputs[key];
 if(typeof value!=='number'||!Number.isFinite(value))throw Error('Expected finite '+key);
 return value;
}
const first='(1+(max(0,{atk})/15.46)^2*0.045)';
const second='max(1+(max(0,{atk})/15.46)^3*0.0075,1.5*'+first+')';
const assumptions=['Legacy code model only; source versions and game applicability require separate verification.'];
export const legacyFormulaHandlers:readonly FormulaHandler[]=[
 ...(['attack-power','basic-attack-power'] as const).map(kind=>({
  id:'legacy:'+kind,domain:'damage' as const,unit:'multiplier',inputUnits:{atk:'ATK/MATK points',tier:'job tier (1 or 2)'},dependencies:[],
  compute(inputs:FormulaInputs){
   const atk=number(inputs,'atk'),tier=number(inputs,'tier');
   if(tier!==1&&tier!==2)throw Error('Unsupported job tier');
   return {value:kind==='attack-power'?attackPower(atk,tier):basicAttackPower(atk,tier),
    expression:kind==='attack-power'?(tier===1?first:second):tier===1?first+'^0.5':first+'^0.65*('+second+'/'+first+')',
    rounding:'IEEE-754 number; no display rounding',assumptions};
  },
 })),
 {
  id:'legacy:equipment-score',domain:'gs',unit:'GS',inputUnits:{rule:'explicit EquipmentGsRule branch and values',cardGs:'GS'},dependencies:[],
  compute(inputs){
   const cardGs=number(inputs,'cardGs'),rule=inputs.rule as EquipmentGsRule;
   if(!rule||!['normal','twoHand','shieldBonus'].includes(rule.kind))throw Error('Unknown equipment GS branch');
   for(const [key,value] of Object.entries(rule))if(key!=='kind'&&(typeof value!=='number'||!Number.isFinite(value)))throw Error('Invalid GS branch value');
   const expression=rule.kind==='normal'?'{rule.gear} + {cardGs}':rule.kind==='twoHand'?
    `max(round(({rule.legacy}+{cardGs})*${twoHanded.gs.legacy}),round({rule.gear}*${twoHanded.gs.next}+{cardGs}*${twoHanded.gs.legacy}))`:
    'max({rule.legacy}+{cardGs},round(({rule.gear}+{cardGs}*{rule.cardMultiplier})*{rule.gsMultiplier}))';
   return {value:scoreEquipment(rule,cardGs),expression,
    rounding:rule.kind==='normal'?'No rounding':'Math.round at the existing branch boundaries',assumptions};
  },
 },
];
