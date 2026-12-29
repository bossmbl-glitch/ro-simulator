import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createVersionRegistry} from '../src/version-core.ts';
import {compareDifficultyCoefficients} from '../src/difficulty-rule-comparison.ts';
const e={reference:'synthetic only',sourceVersion:'fixture',confidence:'unverified',scope:'not game evidence'};
const val=(multiplier,affixMultiplier,id=5)=>({id,name:'合成難度',suffix:'・合成難度',multiplier,affixMultiplier});
const cell=value=>({status:'known',value,evidence:e});
const current={id:'fixture:A',channel:'jerry-current',evidence:e,entries:{'difficulty:5':cell(val(1,2))}};
const compare=(right,from=current,key='difficulty:5')=>compareDifficultyCoefficients(createVersionRegistry([from,{id:'fixture:B',channel:'history',evidence:e,entries:{'difficulty:5':right}}],from.id),from.id,'fixture:B',key);
test('difficulty coefficients compare whole and affix separately, never treat them as GS or DPS',()=>{
 const result=compare(cell(val(1.25,1.5)));
 assert.deepEqual(result,{whole:{a:1,b:1.25,relativePct:25},affix:{a:2,b:1.5,relativePct:-25}});
 const zero={...current,entries:{'difficulty:5':cell(val(1,0))}};
 assert.equal(compare(cell(val(2,0)),zero).affix.relativePct,null);
 assert.equal(compare(cell(val(1,2)),current,'unrelated'),null);
});
test('unknown or malformed candidate values do not receive a fallback multiplier',()=>{
 for(const value of [val(1.25,1.5,4),val(0,1),val(1,-1),val('1.2',2),{id:5,multiplier:1,affixMultiplier:2},'not validated',null])assert.equal(compare(cell(value)),null);
 assert.equal(compare({status:'unknown',reason:'unknown',evidence:e}),null);
 assert.equal(compare({status:'not-existent',reason:'not-existent',evidence:e}),null);
 const tiny={...current,entries:{'difficulty:5':cell(val(Number.MIN_VALUE,1))}};
 assert.equal(compare(cell(val(Number.MAX_VALUE,2)),tiny).whole.relativePct,null);
});
