import test from 'node:test';
import assert from 'node:assert/strict';
test('card kind filter maps to versions and back',async()=>{
 const q=await import('../src/card-quick-filters.ts');
 assert.equal(q.cardKind({cardVersions:q.CARD_VERSIONS}),'all');
 assert.equal(q.cardKind({cardVersions:q.NORMAL_KIND_VERSIONS}),'normal');
 assert.equal(q.cardKind({cardVersions:q.RAID_KIND_VERSIONS}),'raid');
 assert.equal(q.cardKind({cardVersions:['raid']}),'raid');
 assert.equal(q.cardKind({cardVersions:['normal','raid']}),'custom');
 assert.equal(q.cardKind({cardVersions:[]}),'custom');
 for(const choice of ['all','0','hard','2']){
  const patch=q.raidChoicePatch(choice);
  assert.equal(q.raidChoice(patch),choice);
  assert.equal(q.cardKind(patch),'raid');
 }
 assert.deepEqual(q.raidChoicePatch('2'),{cardVersions:['hard'],raidDifficulty:'2'});
});