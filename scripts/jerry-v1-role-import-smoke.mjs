import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {createManualInventory,previewManualInventory,commitManualInventory} from '../src/manual-inventory.ts';
import {createSimulationWorkspace,saveSimulationProfile,snapshotSimulationProfile,createSimulationSnapshotResult} from '../src/simulation-workspace.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
const key='ro-simulator:card-loadout:v1',format='ro-card-loadout-role-v1';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const read=async()=>JSON.parse(await raw());
  const write=async data=>page.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,data]);
  try{
   const url=new URL('?page=card-loadout',base).href;
   await page.goto(url,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const seed=await read();
   const old={...seed.draft,job:'swordsman'},other={...seed.draft,job:'archer'},outgoing={...old,selected:{'garment:0':'4678:0:6'}};
   let workspace=saveSimulationProfile(createSimulationWorkspace(),'synthetic-other','Synthetic other',CURRENT_MODEL,other);
   workspace=saveSimulationProfile(workspace,'synthetic-existing','Synthetic existing',CURRENT_MODEL,old);
   workspace=snapshotSimulationProfile(workspace,'synthetic-existing','synthetic-history','2026-01-01T00:00:00Z',old,createSimulationSnapshotResult(100,1,10,0,false,true));
   let journal=createManualInventory({'4678:0:6':2});
   journal=commitManualInventory(journal,previewManualInventory(journal,{id:'synthetic-income',at:'2026-01-01T00:00:00Z',operations:[{kind:'income',counts:{'4678:0:6':1}}]}));
   await write({...seed,draft:outgoing,characters:workspace,owned:journal.state.bag,inventoryJournal:journal,cardPrices:{'4678:0:6':123.4},raidRecipes:{'4678:0:6':{source:'synthetic',count:2,fee:1}},saves:[{name:'Synthetic four-slot save',draft:other},null,null,null],gearFavorites:[{itemId:1104,version:'normal:4'}]});
   await page.reload({waitUntil:'networkidle'});
   const details=page.locator('details[aria-label="新增角色匯入"]');await details.waitFor();await details.locator('summary').click();
   const text=details.getByLabel('角色匯入碼',{exact:true}),submit=details.getByRole('button',{name:'新增並選取角色',exact:true}),select=page.getByLabel('模擬角色',{exact:true});
   const before=await read(),beforeRaw=await raw(),draft={...before.draft,job:'mage',selected:{'garment:1':'4678:0:6'}},entry={format,name:'Synthetic existing',draft};
   // Invalid shape and wrong current card key never enter the replacement flow.
   await text.fill(JSON.stringify({...entry,owned:{}}));await submit.click();assert.match(await details.getByRole('status').innerText(),/格式|欄位/);assert.equal(await raw(),beforeRaw);
   await text.fill(JSON.stringify({...entry,draft:{...draft,selected:{'garment:1':'9999999:0:6'}}}));await submit.click();
   assert.match(await details.getByRole('status').innerText(),/未知卡片版本/);assert.equal(await raw(),beforeRaw);
   const file=details.getByLabel('選擇角色 JSON 檔案',{exact:true});
   await file.setInputFiles({name:'wrong.txt',mimeType:'text/plain',buffer:Buffer.from(JSON.stringify(entry))});
   await details.getByText(/1 MB 以下的 .json/).waitFor();assert.equal(await submit.isEnabled(),false);assert.equal(await raw(),beforeRaw);
   await file.setInputFiles({name:'large.json',mimeType:'application/json',buffer:Buffer.alloc(1_000_001,32)});
   await details.getByText(/1 MB 以下的 .json/).waitFor();assert.equal(await submit.isEnabled(),false);assert.equal(await raw(),beforeRaw);
   await file.setInputFiles({name:'synthetic-role.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(entry))});
   await details.getByText(/已讀入角色檔；尚未新增/).waitFor();assert.equal(await text.inputValue(),JSON.stringify(entry));assert.equal(await raw(),beforeRaw);
   page.once('dialog',d=>{assert.match(d.message(),/同名或相同草稿/);return d.dismiss();});await submit.click();
   assert.equal(await raw(),beforeRaw);assert.equal(await select.inputValue(),'synthetic-existing');
   // Force primary-key quota failure after explicit confirmation.
   await page.evaluate(k=>{const original=Storage.prototype.setItem;window.restoreStorage=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(name,value){if(name===k)throw new DOMException('quota','QuotaExceededError');return original.call(this,name,value);};},key);
   page.once('dialog',d=>d.accept());await submit.click();
   assert.match(await details.getByRole('status').innerText(),/無法保存/);assert.equal(await raw(),beforeRaw);assert.equal(await select.inputValue(),'synthetic-existing');assert.equal(await text.inputValue(),JSON.stringify(entry));
   await page.evaluate(()=>window.restoreStorage());
   page.once('dialog',d=>d.accept());await submit.click();
   await details.getByText('已新增並選取角色；原角色、歷史、卡冊、價格與收藏未覆蓋。',{exact:true}).waitFor();
   const after=await read();assert.equal(Object.keys(after.characters.profiles).length,3);assert.notEqual(after.characters.activeId,'synthetic-existing');
   assert.equal(await select.inputValue(),after.characters.activeId);assert.equal(after.draft.job,'mage');assert.deepEqual(after.draft.selected,draft.selected);
   assert.deepEqual(after.characters.profiles['synthetic-existing'].draft,before.draft);
   assert.deepEqual(after.characters.profiles['synthetic-existing'].snapshots,before.characters.profiles['synthetic-existing'].snapshots);
   assert.deepEqual(after.characters.profiles['synthetic-other'],before.characters.profiles['synthetic-other']);
   assert.deepEqual(after.characters.profiles[after.characters.activeId].snapshots,[]);
   for(const field of ['owned','inventoryJournal','cardPrices','raidRecipes','saves','gearFavorites'])assert.deepEqual(after[field],before[field],field);
   // Repeated import can only append a separate role and requires confirmation.
   await text.fill(JSON.stringify(entry));page.once('dialog',d=>{assert.match(d.message(),/同名或相同草稿/);return d.accept();});await submit.click();
   const duplicate=await read();assert.equal(Object.keys(duplicate.characters.profiles).length,4);assert.notEqual(duplicate.characters.activeId,after.characters.activeId);
   for(const id of Object.keys(after.characters.profiles))assert.deepEqual(duplicate.characters.profiles[id].snapshots,after.characters.profiles[id].snapshots);
   for(const field of ['owned','inventoryJournal','cardPrices','raidRecipes','saves','gearFavorites'])assert.deepEqual(duplicate[field],before[field],field);
   assert.ok(await page.getByLabel('存檔碼',{exact:true}).count(),'full backup import remains');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow');
   // Same-tab direct test write imitates already-committed stale editor data.
   const external={...duplicate,cardPrices:{...duplicate.cardPrices,'4678:0:6':456}};await write(external);const staleRaw=await raw();
   await text.fill(JSON.stringify(entry));await submit.click();assert.equal(await raw(),staleRaw);
   assert.match(await details.getByRole('status').innerText(),/其他分頁|未新增/);
   // Unsupported archived active role cannot access role import at all.
   const archived={...external,characters:{...external.characters,profiles:{...external.characters.profiles,[external.characters.activeId]:{...external.characters.profiles[external.characters.activeId],rulesVersionId:'archive:synthetic'}}}};
   await write(archived);const archivedRaw=await raw();await page.reload({waitUntil:'networkidle'});assert.equal(await details.count(),0);assert.equal(await raw(),archivedRaw);
   assert.deepEqual(errors,[]);
   console.log('PASS role-only additive import / '+width+'px (cancel, unknown card, quota, duplicate, stale, archived, preserve inventory/history/favorites)');
  }finally{await context.close();}
 }
});
