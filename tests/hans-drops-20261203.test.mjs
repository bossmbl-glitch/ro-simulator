import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
test('V0.19.1 boss-only set pieces drop from their boss',()=>{
 for(const [id,monster] of [[2536,'valkyrie_randgris'],[2645,'samurai_specter'],[2647,'incubus_duke'],[2683,'lava_golem_king'],[5142,'mao_guai_lord'],[5420,'ifrit']]){
  const drops=catalog.items.find(i=>i.id===id).sources.filter(s=>s.sourceType==='monsterDrop');
  assert.deepEqual(drops.map(s=>s.monsterId),[monster],String(id));
  assert.ok(drops[0].stageRefs.length&&drops[0].stageRefs.every(r=>r.boss),String(id));
 }
});
