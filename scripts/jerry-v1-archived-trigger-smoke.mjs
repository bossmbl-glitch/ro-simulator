import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {compactRoleSelector} from './dummy-role-navigation.mjs';
import {createSimulationWorkspace,saveSimulationProfile,snapshotSimulationProfile,createSimulationSnapshotResult} from '../src/simulation-workspace.ts';
import {createManualInventory} from '../src/manual-inventory.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';

// Synthetic owners only, no imported/user game profile. Condition and model
// changes are read-only; actual role switches explicitly change the active ID.
const key='ro-simulator:card-loadout:v1';
const close=(a,b)=>Math.abs(a/b-1)<1e-8;
await withPreview({args:['--no-sandbox','--disable-dev-shm-usage']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const read=async()=>JSON.parse(await raw());
  try{
   const url=new URL('?page=card-loadout&dummy=1',base).href;
   await page.goto(url,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const seed=await read();
   const knight={...seed.draft,job:'knight'},rune={...seed.draft,job:'rune_knight'},guard={...seed.draft,job:'royal_guard'};
   let workspace=createSimulationWorkspace();
   workspace=saveSimulationProfile(workspace,'fixture-rune','Synthetic rune',CURRENT_MODEL,rune);
   workspace=saveSimulationProfile(workspace,'fixture-guard','Synthetic guard',CURRENT_MODEL,guard);
   workspace=saveSimulationProfile(workspace,'fixture-knight','Synthetic knight',CURRENT_MODEL,knight);
   workspace=snapshotSimulationProfile(workspace,'fixture-knight','fixture-history','2026-01-01T00:00:00Z',knight,createSimulationSnapshotResult(100,1,10,0,false,true));
   const inventoryJournal=createManualInventory({'4678:0:6':2});
   const fixture={...seed,draft:knight,characters:workspace,owned:inventoryJournal.state.bag,inventoryJournal,cardPrices:{'4678:0:6':123},saves:[{name:'Synthetic saved plan',draft:guard},null,null,null],gearFavorites:[{itemId:1104,version:'normal:4'}]};
   await page.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,fixture]);
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const role=compactRoleSelector(page),skill=dummy.getByRole('combobox',{name:'目前角色技能',exact:true}),version=dummy.getByRole('combobox',{name:'木樁規則版本',exact:true});
   const counter=dummy.locator('[data-jerry-explicit-condition="auto_counter"]'),genesis=dummy.locator('[data-jerry-explicit-condition="genesis_ray"]');
   const hit=region=>region.locator('[data-jerry-explicit-hit]');
   const noHit=async region=>{await hit(region).waitFor({state:'detached'});assert.equal(await hit(region).count(),0);};
   const readHit=async region=>{await hit(region).waitFor();const n=Number(await hit(region).getAttribute('data-jerry-explicit-hit'));assert.ok(n>0&&Number.isFinite(n));return n;};
   const received=counter.getByRole('combobox',{name:'已受到敵人命中',exact:true}),target=counter.getByRole('combobox',{name:'反擊目標',exact:true});
   const nearby=genesis.getByRole('combobox',{name:'身邊敵人數量',exact:true}),undead=genesis.getByRole('combobox',{name:'目標為不死系',exact:true});
   const selectCounter=async()=>{await skill.selectOption('auto_counter');await counter.waitFor();assert.equal(await received.inputValue(),'');assert.equal(await target.inputValue(),'');await noHit(counter);};
   const selectGenesis=async()=>{await skill.selectOption('genesis_ray');await genesis.waitFor();assert.equal(await nearby.inputValue(),'');assert.equal(await undead.inputValue(),'');await noHit(genesis);};
   const switchRole=async(id,job,oldSection)=>{await role.selectOption(id);await page.waitForFunction(([k,j])=>JSON.parse(localStorage.getItem(k))?.draft?.job===j,[key,job]);await oldSection.waitFor({state:'detached'});assert.equal(await role.inputValue(),id);};
   const assertNoMutation=async(before,label)=>assert.equal(await raw(),before,label+' must not mutate local save');
   assert.equal(await role.inputValue(),'fixture-knight');assert.equal(await version.inputValue(),'jerry');
   const startingState=await read(),knightRaw=await raw();
   await selectCounter();
   await received.selectOption('no');await counter.getByRole('status').filter({hasText:'反擊條件未成立'}).waitFor();await noHit(counter);
   await received.selectOption('yes');await counter.getByRole('status').filter({hasText:'請先明確設定'}).waitFor();await noHit(counter);
   await target.selectOption('primary');const knightHit=await readHit(counter);
   assert.match(await counter.innerText(),/條件後基傷\s*63/);
   assert.match(await counter.innerText(),/反擊天賦/);
   await target.selectOption('splash');await counter.getByRole('status').filter({hasText:'無完整單次傷害估算'}).waitFor();await noHit(counter);
   await target.selectOption('primary');assert.ok(close(await readHit(counter),knightHit));
   await skill.selectOption('bash');await counter.waitFor({state:'detached'});
   await selectCounter();await received.selectOption('yes');await target.selectOption('primary');assert.ok(close(await readHit(counter),knightHit));
   await version.selectOption('reference');await counter.waitFor({state:'detached'});assert.equal(await hit(dummy).count(),0);
   await version.selectOption('jerry');await counter.waitFor();assert.equal(await received.inputValue(),'');assert.equal(await target.inputValue(),'');await noHit(counter);
   await assertNoMutation(knightRaw,'knight skill/condition/version');
   await received.selectOption('yes');await target.selectOption('primary');await readHit(counter);
   await switchRole('fixture-rune','rune_knight',counter);
   const runeRaw=await raw();await selectCounter();
   await received.selectOption('yes');await target.selectOption('primary');await readHit(counter);
   await assertNoMutation(runeRaw,'inherited counterattack');
   await switchRole('fixture-guard','royal_guard',counter);
   const guardRaw=await raw();await selectGenesis();
   await nearby.selectOption('0');await genesis.getByRole('status').filter({hasText:'請先明確設定'}).waitFor();await noHit(genesis);
   await undead.selectOption('no');const baseHit=await readHit(genesis);
   assert.match(await genesis.innerText(),/條件後基傷\s*21/);
   const ratio=async mult=>{await page.waitForFunction(([base,m])=>{const n=Number(document.querySelector('[data-jerry-explicit-condition="genesis_ray"] [data-jerry-explicit-hit]')?.getAttribute('data-jerry-explicit-hit'));return Number.isFinite(n)&&Math.abs(n/base-m)<1e-8;},[baseHit,mult]);assert.ok(close(await readHit(genesis),baseHit*mult));};
   await undead.selectOption('yes');await ratio(2);assert.match(await genesis.innerText(),/條件後基傷\s*42/);
   await undead.selectOption('no');await nearby.selectOption('2');await ratio(1.03);
   await nearby.selectOption('10');await ratio(1.15);assert.match(await genesis.innerText(),/增傷上限/);
   await nearby.selectOption('2');await undead.selectOption('yes');
   await genesis.getByRole('status').filter({hasText:'無完整單次傷害估算'}).waitFor();await noHit(genesis);
   assert.match(await genesis.innerText(),/身邊敵人數量 ×1\.03/);assert.match(await genesis.innerText(),/目標為不死系 ×2/);assert.match(await genesis.innerText(),/疊算順序未核/);
   assert.doesNotMatch(await genesis.innerText(),/條件後基傷/);
   await version.selectOption('reference');await genesis.waitFor({state:'detached'});assert.equal(await hit(dummy).count(),0);
   await version.selectOption('jerry');await genesis.waitFor();assert.equal(await nearby.inputValue(),'');assert.equal(await undead.inputValue(),'');await noHit(genesis);
   await skill.selectOption('bash');await genesis.waitFor({state:'detached'});await selectGenesis();
   await nearby.selectOption('0');await undead.selectOption('no');await ratio(1);
   await assertNoMutation(guardRaw,'genesis skill/condition/version');
   await switchRole('fixture-knight','knight',genesis);const returnedRaw=await raw();await selectCounter();
   await assertNoMutation(returnedRaw,'returned role blank conditions');
   const final=await read();
   for(const field of ['owned','inventoryJournal','cardPrices','raidRecipes','saves','gearFavorites'])assert.deepEqual(final[field],startingState[field],field);
   assert.deepEqual(final.draft,startingState.draft);
   for(const id of Object.keys(startingState.characters.profiles)){
    assert.deepEqual(final.characters.profiles[id].draft,startingState.characters.profiles[id].draft,id+' draft');
    assert.deepEqual(final.characters.profiles[id].snapshots,startingState.characters.profiles[id].snapshots,id+' history');
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'page horizontal overflow '+width);
   assert.deepEqual(errors,[]);
   console.log('PASS JERRY archived trigger '+width+'px: unselected/untriggered/partial/nominal, inheritance, role and skill reset, HANS isolation, exact local-save guard');
  }finally{await context.close();}
 }
});
