import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference,frozenJerryCatalogBundle} from '../src/jerry-reference-checkpoint.ts';
import {createLatestRoleCardOptions} from '../src/latest-role-card-options.ts';
import {latestRoleSetMembership} from '../src/latest-role-set-membership.ts';
const s=frozenJerryReference(index),read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+s.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),s.packs[k].sha256);return JSON.parse(raw)};
const b=frozenJerryCatalogBundle(s,read('catalog'),read('mechanics'));const table=createLatestRoleCardOptions(s,b,'swordsman');assert.equal(table.status,'ready');
const slot=(id,serial)=>{const o=table.options.find(x=>x.card.id===id);assert.ok(o,String(id));return {id:'test:'+serial,partKey:'test',key:o.key,type:o.card.equipSlot};};
test('all current groups preserved and no group effect or future version counted as runtime damage',()=>{
 const sets=b['src/data/hans-card-sets.json'].sets;
 assert.equal(sets.length,17);
 for(const group of sets){
  const inputs=group.members.map(slot);const result=latestRoleSetMembership(s,b,table,inputs);assert.equal(result.status,'known',group.id);assert.equal(result.groups.length,17);const actual=result.groups.find(g=>g.id===group.id);
  assert.deepEqual(actual.activeTiers,group.tiers,group.id);assert.equal(actual.damage,null);assert.equal(result.damage,null);assert.equal(result.liveGameVerified,false);
 }
});
test('S4 counts exact pairs and duplicate versions not additional members',()=>{
 const picks=[4401,4672,4672,4402,4673,4400,4674].map(slot);const r=latestRoleSetMembership(s,b,table,picks);
 const group=r.groups.find(g=>g.id==='S4');assert.equal(group.count,3);assert.deepEqual(group.activeTiers,[1,3]);assert.equal(group.selected.length,7);
 const partial=latestRoleSetMembership(s,b,table,[...picks,{id:'unknown',key:'999999:0:1',type:'weapon'}]);assert.equal(partial.status,'partial');assert.equal(partial.groups.find(g=>g.id==='S4').remainingTiersKnown,false);
});
test('modified definition or future version fails closed; wrong slot cannot activate',()=>{
 const changed=structuredClone(b);changed['src/data/hans-card-sets.json'].sets[0].tiers[0]=1;assert.equal(latestRoleSetMembership(s,changed,table,[]).status,'unknown');
 assert.equal(latestRoleSetMembership({...s,version:'0.39.0'},b,table,[]).status,'unknown');
 const a=slot(4401,0),z=slot(4672,1);const r=latestRoleSetMembership(s,b,table,[a,{...z,type:z.type==='weapon'?'shield':'weapon'}]);assert.equal(r.status,'partial');assert.equal(r.groups.find(g=>g.id==='S4').count,0);
});
import {latestGroupSetEvents} from '../src/latest-role-set-membership.ts';
test('exact same-definition current ant set uses observed event and does not infer DPS',()=>{
 const group=b['src/data/hans-card-sets.json'].sets.find(x=>x.id==='S5'),picks=group.members.map(slot);
 const scene={mode:'expedition'},event={setId:'S5',kind:'ant-bite',time:16,ant:{id:'a',bornAt:0},lastBiteAt:15,basis:{amount:200,targetIds:['a','b']}};
 const r=latestGroupSetEvents(s,b,table,picks,scene,event);
 assert.equal(r.status,'reference');assert.equal(r.events.find(e=>e.operation?.kind==='damage-event').operation.damagePerTarget,100);assert.equal(r.damage,null);assert.equal(r.liveGameVerified,false);
 const partial=latestGroupSetEvents(s,b,table,[...picks,{id:'unknown',key:'999999:0:1',type:'weapon'}],scene,event);assert.equal(partial.status,'unknown');assert.deepEqual(partial.events,[]);
 const unresolved=latestGroupSetEvents(s,b,table,picks,scene,{...event,basis:undefined});assert.equal(unresolved.events[0].status,'unknown');
});
