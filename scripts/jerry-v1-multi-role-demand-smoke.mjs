import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {createManualInventory} from '../src/manual-inventory.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
const journal=createManualInventory({'4678:0:6':6});
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   const key='ro-simulator:card-loadout:v1';
   await page.goto(new URL('?page=card-loadout&lap=6',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
   await page.evaluate(({key,journal,version})=>{
    const d=JSON.parse(localStorage.getItem(key));
    const empty={off:'shield',extra:{},selected:{},locked:{}};
    const draft={...d.draft,job:'guillotine_cross',selected:{'garment:0':'4678:0:6'},ascensionTargets:{defaultGoal:1,byCard:{}},
      weaponPlans:{active:0,stored:[null,{...empty,selected:{'main:0':'4997:0:6'}},null,null]}};
    d.draft=draft;d.owned=journal.state.bag;d.inventoryJournal=journal;
    // The saved copy of active A is intentionally stale. The active editor is authoritative.
    d.characters={schemaVersion:1,activeId:'a',profiles:{a:{id:'a',name:'合成甲',rulesVersionId:version,draft:{...draft,selected:{}},snapshots:[]},
     b:{id:'b',name:'合成乙',rulesVersionId:version,draft:{...draft,job:'mage',weaponPlans:{active:0,stored:[null,null,null,null]}},snapshots:[]}}};
    localStorage.setItem(key,JSON.stringify(d));
   },{key,journal,version:CURRENT_MODEL});
   await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   const before=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   {const advanced=page.locator('.inventory-advanced-tools');if(await advanced.getAttribute('open')===null)await advanced.locator('summary').first().click(); }await page.getByText('跨模擬角色卡片需求與升階缺口',{exact:true}).click();
   const region=page.getByRole('region',{name:'跨模擬角色需求',exact:true});
   const a=region.getByRole('combobox',{name:'需求方案 合成甲',exact:true}),b=region.getByRole('combobox',{name:'需求方案 合成乙',exact:true});
   const compute=region.getByRole('button',{name:'試算所選角色需求',exact:true});
   assert.equal(await compute.isEnabled(),false);assert.equal(await a.locator('option[value="2"]').isDisabled(),false);
   await a.selectOption('0');await b.selectOption('0');await compute.click();
   const demand=region.locator('[data-demand-key="4678:0:6"]'),target=region.locator('[data-demand-key="4678:1"]');
   await region.getByText(/各版本目前配置與升階目標/).click();
   assert.equal(await demand.getAttribute('data-demand-current'),'2');assert.equal(await target.getAttribute('data-demand-target'),'2');
   await region.getByText(/共享卡冊試算的升階材料缺口/).click();
   assert.equal(await region.locator('[data-material-key="4678:0:6"]').getAttribute('data-material-missing'),'4');
   assert.equal(await region.locator('[data-demand-key="4997:0:6"]').count(),0);
   // Alternative selection invalidates old results. Shared garment remains only once for role A.
   await a.selectOption('1');assert.equal(await demand.count(),0);
   await compute.click();
   await region.getByText(/各版本目前配置與升階目標/).click();
   assert.equal(await demand.getAttribute('data-demand-current'),'2');
   assert.equal(await region.locator('[data-demand-key="4997:0:6"]').getAttribute('data-demand-gap'),'1');
   await region.getByText(/共享卡冊試算的升階材料缺口/).click();
   assert.equal(await region.locator('[data-material-key="4997:0:6"]').getAttribute('data-material-missing'),'3');
   assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),before);
   // A structurally valid legacy import can carry a nonexistent dormant socket.
   // Do not silently turn an unknown slot into a definitive demand total.
   await page.evaluate(key=>{const d=JSON.parse(localStorage.getItem(key));d.characters.profiles.b.draft.selected['unknown:0']='4678:0:6';localStorage.setItem(key,JSON.stringify(d));},key);
   await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   const invalidBefore=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   {const advanced=page.locator('.inventory-advanced-tools');if(await advanced.getAttribute('open')===null)await advanced.locator('summary').first().click(); }await page.getByText('跨模擬角色卡片需求與升階缺口',{exact:true}).click();
   await b.selectOption('0');await compute.click();
   await region.getByRole('alert').getByText(/孔位無法核對/).waitFor();
   assert.equal(await demand.count(),0);
   assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),invalidBefore);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS multi-role demand '+width+'px: active live, selected alternatives, shared cardbook once, exact current/ascension deficits, unchanged records');
  }finally{await context.close();}
 }
});
