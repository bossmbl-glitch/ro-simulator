import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {effectGroups,setCoverage} from '../src/dummy-card-coverage.ts';
import {exactSetLinks,statOnlySetGroups} from '../src/dummy-set-member-links.ts';

test('all 27 sets accessible by exact registered members; stat-only IDs not special count',()=>{
 const step=catalog.lapRules.cardStep,options=cardOptions(catalog.cards,catalog.lapRules,'guillotine_cross');
 const special=effectGroups(options,step),sets=setCoverage([],step),statOnly=statOnlySetGroups(options,step,sets,special);
 const all=new Map([...special,...statOnly].map(g=>[g.id,g]));
 assert.equal(sets.length,27);
 assert.equal(new Set(special.map(g=>g.base)).size,124);
 assert.equal(new Set([...special,...statOnly].map(g=>g.id)).size,special.length+statOnly.length);
 for(const set of sets)for(const id of set.members){
  assert.ok(all.has(id),'no card entry '+set.id+' '+id);
  assert.ok(exactSetLinks(sets,id).some(s=>s.id===set.id));
 }
 assert.ok(statOnly.every(g=>g.versions.every(v=>v.card.id%step===g.id&&!v.special.length)));
 // Six whole sets would be inaccessible from the former special-only list.
 for(const id of ['S9','S10','S12','S13','S14','S15']){
  const s=sets.find(s=>s.id===id);assert.ok(s.members.every(id=>statOnly.some(g=>g.id===id)));
 }
 // UI links never apply hero canonical mapping or infer by same name.
 assert.ok(exactSetLinks(sets,4352).some(s=>s.id==='S1'));
 assert.ok(!exactSetLinks(sets,4651).some(s=>s.id==='S1'));
 assert.deepEqual(exactSetLinks(sets,999999),[]);
});
