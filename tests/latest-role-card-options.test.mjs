import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryCatalogBundle,frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {createLatestRoleCardOptions,summarizeLatestRoleCards} from '../src/latest-role-card-options.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {cardOptions} from '../src/card-loadout.ts';
const snapshot=frozenJerryReference(index);
const read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),snapshot.packs[k].sha256);return JSON.parse(raw);};
const catalog=read('catalog'),mechanics=read('mechanics'),bundle=frozenJerryCatalogBundle(snapshot,catalog,mechanics);
const table=createLatestRoleCardOptions(snapshot,bundle,'swordsman');
assert.equal(table.status,'ready');
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} ≠ ${b}`);
const newIds=[4693,4694,4695,4696,4697,4699,4700,4701,4702,4703,4704,4705,4706,4707,4708];
test('exact source all legacy keys preserved, +165 exact options for 15 newly registered IDs',()=>{
 const legacy=JSON.parse(readFileSync('public/data/catalog.json'));
 const old=cardOptions(catalogCardVariants(legacy.cards,legacy.lapRules),legacy.lapRules,'swordsman');
 assert.equal(old.length,5149);assert.equal(table.options.length,5314);assert.equal(table.byKey.size,5314);
 assert.ok(old.every(x=>table.byKey.has(x.key)));
 for(const id of newIds){
  const options=table.options.filter(x=>x.card.id===id);
  assert.equal(options.length,11,id.toString());assert.ok(options.every(x=>x.statInputsKnown&&x.gs!==null),id.toString());
 }
 assert.ok(table.options.every(o=>o.referenceOnly&&!o.liveGameVerified&&o.statInputsKnown&&o.abilityDamage.size===0));
});
test('new hero and cards use exact rank metrics, not legacy formula or GS; two passive descriptions validated',()=>{
 const hero=table.byKey.get('4968:0:6'),normal=table.byKey.get('4693:5'),raid=table.byKey.get('6004143:0');
 assert.equal(hero.gs,644);eq(hero.metrics.get('flee%'),108.675);
 assert.equal(normal.gs,306);eq(normal.metrics.get('flee%'),63);eq(normal.metrics.get('critChance%'),42);
 eq(raid.metrics.get('maxHpPct%'),31.5);
 const d=table.byKey.get('4134:5'),b=table.byKey.get('4441:5');
 assert.equal(d.rank,12);assert.equal(d.passiveEvidence.lifesteal.status,'known');eq(d.passiveLifesteal,20);
 assert.equal(b.passiveEvidence.lowHpDamage.condition,'hp-at-most-40-percent');eq(b.conditionalLowHpBonus,238.8);
 assert.equal(hero.effectStatus,'pending-runtime');assert.equal(hero.abilityDamage.size,0);
});
test('synthetic equipped roles preserve exact slot types, compare new vs old, unrecognized key is unknown not empty',()=>{
 const slots=[
  {id:'main:0',type:'weapon',key:'4134:5'},{id:'garment:0',type:'garment',key:'4968:0:6'},
  {id:'armor:0',type:'armor',key:'4693:5'},{id:'shoes:0',type:'shoes',key:'4441:5'},
  {id:'off:0',type:'shield',key:null},
 ];
 const exact=summarizeLatestRoleCards(table,slots);
 assert.equal(exact.totalGs,1254+644+306+1126);assert.equal(exact.unresolvedCount,0);assert.equal(exact.statInputsKnown,true);
 eq(exact.metrics.get('flee%'),171.675);eq(exact.metrics.get('lifesteal%'),20);eq(exact.metrics.get('conditionalCardLowHp%'),238.8);
 assert.equal(exact.damage,null);assert.equal(exact.liveGameVerified,false);assert.equal(exact.pendingEffectCount,4);
 assert.equal(table.resolveSaved('', 'weapon').status,'empty');
 for(const [key,slotType,reason] of [['999999:0:1','weapon','card-unregistered'],['4134:6','weapon','rank-unregistered'],['4134:5','shield','wrong-slot'],['04134:5','weapon','invalid-key'],['4134:5','off','slot-type-unregistered']]){
  const r=table.resolveSaved(key,slotType);assert.equal(r.status,'unknown');assert.equal(r.reason,reason);
 }
 const partial=summarizeLatestRoleCards(table,[...slots,{id:'main:1',type:'weapon',key:'999999:0:1'}]);
 assert.equal(partial.unresolvedCount,1);assert.equal(partial.totalGs,null);assert.equal(partial.knownGs,exact.totalGs);assert.equal(partial.statInputsKnown,false);
});
test('duplicate physical slots and unknown multi-copy passive aggregation never falsely pass',()=>{
 const slot={id:'main:0',type:'weapon',key:'4134:5'};
 const repeated=summarizeLatestRoleCards(table,[slot,slot]);assert.equal(repeated.totalGs,null);assert.equal(repeated.unresolvedCount,2);assert.equal(repeated.knownGs,0);
 const two=summarizeLatestRoleCards(table,[slot,{...slot,id:'main:1'}]);assert.equal(two.totalGs,2508);
 assert.equal(two.passiveAggregateKnown,false);assert.equal(two.statInputsKnown,false);assert.equal(two.metrics.has('lifesteal%'),false);assert.deepEqual(two.passiveValues.lifesteal,[20,20]);
});
test('invalid source or job fails closed; source packs not mutated',()=>{
 const wrong=createLatestRoleCardOptions({...snapshot,version:'0.39.0'},bundle,'swordsman');assert.equal(wrong.status,'unknown');assert.equal(wrong.resolveSaved('4134:5','weapon').reason,'source-unavailable');
 assert.equal(createLatestRoleCardOptions(snapshot,bundle,'nonexistent').status,'unknown');
 const truncated=structuredClone(bundle);delete truncated['src/data/hans-card-abilities.json']['4705'];assert.equal(createLatestRoleCardOptions(snapshot,truncated,'swordsman').status,'unknown');
 const bad=structuredClone(bundle);bad['src/data/hans-card-abilities.json']['4134'].lifesteal[11]=0.01;
 const t=createLatestRoleCardOptions(snapshot,bad,'swordsman');assert.equal(t.status,'ready');assert.equal(t.byKey.get('4134:5').passiveEvidence.lifesteal.status,'unknown');assert.equal(t.byKey.get('4134:5').statInputsKnown,false);
 const resolved=t.resolveSaved('4134:5','weapon');assert.equal(resolved.status,'matched');assert.equal(resolved.statInputsKnown,false);
 assert.equal(bundle['src/data/hans-card-abilities.json']['4134'].lifesteal[11],0.2);
});
import {projectLatestRoleCards,createRoleProjectionWriteGuard} from '../src/latest-role-card-integration.ts';
test('current role projection preserves raw slots and recorded GS, unknown and wrong-slot fail closed',()=>{
 const draft={off:'shield',extra:{},locked:{},equipmentGs:{main:{final:1234}},selected:{'main:0':'4134:5','armor:0':'4693:5','off:shield:0':'4134:5','head-top:0':'99999:0:1','off:weapon:0':'4134:5'},required:{'off:shield:0':'4134:5'}};
 const original=structuredClone(draft),p=projectLatestRoleCards(draft,table,new Map(),new Map(),'melee');
 assert.deepEqual(draft,original);assert.equal(p.recordedPartGs.get('main'),1234);assert.equal(p.summary.unresolvedCount,2);assert.equal(p.summary.totalGs,null);assert.ok(p.missingParts.has('off:shield'));assert.equal(p.resolved.slots.find(s=>s.id==='armor:0').current.key,'4693:5');assert.equal(p.resolved.slots.find(s=>s.id==='off:shield:0').current,null);assert.equal(p.resolved.slots.find(s=>s.id==='off:shield:0').required,undefined);assert.equal(p.directReady,false);assert.equal(p.damageReady,false);assert.equal(p.resolved.slots.find(s=>s.id==='off:weapon:0'),undefined);
});
test('write guard exact no-op mount, duplicate effect and source refresh never persist raw keys or observed GS',()=>{
 const save={draft:{selected:{'main:0':'99999:0:1'},gearLoadout:{main:{actualGs:{final:1234,cardGs:777}}}}};const original=JSON.stringify(save),guard=createRoleProjectionWriteGuard(save);let writes=0;const write=s=>{if(guard.changed(s)){writes++;guard.committed(s)}};
 write(structuredClone(save));write(structuredClone(save));assert.equal(writes,0);assert.equal(JSON.stringify(save),original);const changed=structuredClone(save);changed.draft.selected['main:0']='4134:5';assert.equal(guard.changed(changed),true);assert.equal(guard.changed(changed),true);write(changed);write(changed);assert.equal(writes,1);assert.equal(changed.draft.gearLoadout.main.actualGs.final,1234);
});
test('retains legacy-compatible direct and damage path for stat-only cards; pending effects not mixed',()=>{
 const legacy=JSON.parse(readFileSync('public/data/catalog.json'));const legacyByKey=new Map(cardOptions(catalogCardVariants(legacy.cards,legacy.lapRules),legacy.lapRules,'swordsman').map(x=>[x.key,x]));
 const draft={off:'shield',extra:{},locked:{},equipmentGs:{main:{final:1234}},selected:{},required:{}};
 let compatible=null;
 for(const c of table.options.filter(o=>o.effectStatus==='no-registration'&&o.card.equipSlot==='weapon'&&legacyByKey.has(o.key))){
   const r=projectLatestRoleCards({...draft,selected:{'main:0':c.key}},table,new Map(),new Map(),'melee',legacyByKey);
   if(r.damageReady){compatible=c;assert.equal(r.directReady,true);break;}
 }
 assert.ok(compatible,'at least one exact legacy-compatible card must preserve old skill calculation');
 const newCard=projectLatestRoleCards({...draft,selected:{'armor:0':'4693:5'}},table,new Map(),new Map(),'melee',legacyByKey);
 assert.equal(newCard.damageReady,false);assert.equal(newCard.directReady,true);assert.equal(newCard.summary.unresolvedCount,0);
 const effect=projectLatestRoleCards({...draft,selected:{'main:0':'4134:5'}},table,new Map(),new Map(),'melee',legacyByKey);assert.equal(effect.damageReady,false);
});
