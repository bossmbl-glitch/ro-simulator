import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import audit from '../src/data/hans-20261229-v1-card-params.json' with {type:'json'};
import {compareCardParameters,cardParameterCoverage,cardParameterCounts,cardParameterChanges} from '../src/card-parameter-version.ts';
import {dummyCardIds} from '../src/dummy-v2-engine.ts';
import {HERO_BASE_CARD} from '../src/card-abilities.ts';
test('exact SHA-pinned V1 scope includes 39 base effects and existing hero variants only',()=>{
 const bytes=readFileSync(new URL('../src/data/hans-card-abilities.json',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),audit.baselineSha256);
 const base=Object.values(dummyCardIds),ids=new Set([...base,...Object.entries(HERO_BASE_CARD).filter(([,v])=>base.includes(v)).map(([id])=>Number(id))]);
 assert.deepEqual(new Set(cardParameterCoverage),ids);assert.deepEqual(cardParameterCounts,{base:39,identities:48,levelRows:1056,changedCards:4,changedFields:18,outsideNewIds:30});
});
test('all covered levels resolve exact audited numeric diffs and unchanged values; outside scope and invalid levels reject',()=>{
 const found=[];
 for(const id of cardParameterCoverage)for(let level=1;level<=22;level++){
  const rows=compareCardParameters(id,level);assert.ok(rows&&rows.length);
  for(const r of rows)if(r.delta!==0)found.push({id,level,field:r.field,before:r.before,after:r.after});
 }
 const order=(a,b)=>a.id-b.id||a.level-b.level||a.field.localeCompare(b.field);
 assert.deepEqual(found.sort(order),[...cardParameterChanges].sort(order));
 assert.equal(compareCardParameters(4708,1),null);assert.equal(compareCardParameters(4430,0),null);
 assert.ok(compareCardParameters(4430,16).every(row=>row.delta===0));
 assert.equal(compareCardParameters(4985,17).find(row=>row.field==='boss').after,2.6);
});
