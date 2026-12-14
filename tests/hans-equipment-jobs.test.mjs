import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {equipmentUsableBy} from '../src/weapon-filters.ts';
import {
 EQUIPMENT_JOB_FAMILIES,
 baseEquipmentSlot,
 canonicalEquipmentJob,
 clearSavedEquipmentJob,
 countEquipmentSlots,
 countWeaponSubtypes,
 equipmentJobLabel,
 loadSavedEquipmentJob,
 pauseAutoEquipmentJob,
 resolveEquipmentJob,
 saveEquipmentJob,
 shouldAutoRestoreEquipmentJob,
} from '../src/equipment-jobs.ts';

const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));

test('10 job families cover all 40 HANS jobs with identical equipment eligibility',()=>{
 assert.equal(EQUIPMENT_JOB_FAMILIES.length,10);
 for(const job of catalog.lapRules.jobs){
  const resolved=resolveEquipmentJob(job.id);
  assert.ok(resolved,'missing job mapping: '+job.id);
  const canonical=canonicalEquipmentJob(job.id);
  for(const item of catalog.items){
   assert.equal(
    equipmentUsableBy(item,canonical),
    equipmentUsableBy(item,job.id),
    `eligibility mismatch for ${job.id} -> ${canonical} on item ${item.id}`
   );
  }
 }
 assert.equal(equipmentJobLabel('all'),'全部職業');
 assert.equal(equipmentJobLabel('rune_knight'),'劍士系');
 assert.equal(equipmentJobLabel('sura'),'武道家／修羅');
 assert.equal(equipmentJobLabel('rebellion_rank3'),'神槍手系');
 assert.equal(canonicalEquipmentJob('invalid_job_xyz'),'all');
});

test('slot and weapon subtype counters accurately group equipment pools',()=>{
 const counts=countEquipmentSlots(catalog.items);
 const total=counts.reduce((sum,entry)=>sum+entry.count,0);
 assert.equal(total,catalog.items.length);
 assert.equal(counts[0].key,'weapon');

 const gunslingerGear=catalog.items.filter(item=>equipmentUsableBy(item,'gunslinger'));
 const gunWeapons=countWeaponSubtypes(gunslingerGear);
 assert.ok(gunWeapons.some(sub=>sub.key==='weapon:pistol'));
 assert.ok(gunWeapons.some(sub=>sub.key==='weapon:rifle'));
 assert.ok(!gunWeapons.some(sub=>sub.key==='weapon:staff'));

 assert.equal(baseEquipmentSlot('weapon:pistol'),'weapon');
 assert.equal(baseEquipmentSlot('armor'),'armor');
 assert.equal(baseEquipmentSlot('all'),'all');
});

test('auto-restore respects explicit URL filters and target pages',()=>{
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams(''),'items',null),true);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=items'),'items',null),true);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=stages&raid=all'),'stages','all'),true);

 // Never override explicit URL filters, specific raid links, or unrelated pages
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=stages&raid=glast_heim&rd=5'),'stages','glast_heim'),false);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=stages&raid=glast_heim'),'stages','glast_heim'),false);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=stages&raid=all&rd=5'),'stages','all'),false);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=items&job=mage'),'items',null),false);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=items&slot=weapon:sword'),'items',null),false);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=items&q=劍'),'items',null),false);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=items&detail=item:1105'),'items',null),false);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=stages'),'stages',null),false);
 assert.equal(shouldAutoRestoreEquipmentJob(new URLSearchParams('page=cards'),'cards',null),false);
});

test('saved favorite job persists canonical ID and supports pause/clear',()=>{
 const store=new Map();
 const prevWindow=globalThis.window;
 globalThis.window={
  localStorage:{
   getItem:k=>store.has(k)?store.get(k):null,
   setItem:(k,v)=>store.set(k,String(v)),
   removeItem:k=>store.delete(k),
  },
  dispatchEvent:()=>{},
 };
 try{
  assert.equal(loadSavedEquipmentJob(),null);
  assert.deepEqual(saveEquipmentJob('sura'),{job:'monk',auto:true});
  assert.deepEqual(loadSavedEquipmentJob(),{job:'monk',auto:true});
  pauseAutoEquipmentJob();
  assert.deepEqual(loadSavedEquipmentJob(),{job:'monk',auto:false});
  saveEquipmentJob('rebellion_rank3');
  assert.deepEqual(loadSavedEquipmentJob(),{job:'gunslinger',auto:true});
  clearSavedEquipmentJob();
  assert.equal(loadSavedEquipmentJob(),null);
 }finally{
  globalThis.window=prevWindow;
 }
});
