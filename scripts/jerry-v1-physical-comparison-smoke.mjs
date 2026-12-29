import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {physicalObservation} from '../src/physical-inventory.ts';
import {createManualInventory,previewManualInventory,commitManualInventory} from '../src/manual-inventory.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
const a='4678:0:6',b='4997:0:6',known=new Set([a,b]);
const origin=createManualInventory({});
const op=physicalObservation('甲,x,'+a+'\n乙,y,'+b,origin.state,known,true);
const journal=commitManualInventory(origin,previewManualInventory(origin,{id:'start',at:'2026-12-29T00:00:00Z',operations:[op]},known),known);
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
      weaponPlans:{active:0,stored:[null,{...empty,selected:{'main:0':'4997:0:6'}},empty,{...empty,selected:{'main:0':'4997:0:6'}}]}};
    d.draft=draft;d.owned=journal.state.bag;d.inventoryJournal=journal;
    // The saved copy of active A is intentionally stale. The active editor is authoritative.
    d.characters={schemaVersion:1,activeId:'a',profiles:{a:{id:'a',name:'合成甲',rulesVersionId:version,draft:{...draft,selected:{}},snapshots:[]},
     b:{id:'b',name:'合成乙',rulesVersionId:version,draft:{...draft,job:'mage',weaponPlans:{active:0,stored:[null,null,null,null]}},snapshots:[]}}};
    localStorage.setItem(key,JSON.stringify(d));
   },{key,journal,version:CURRENT_MODEL});
   await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   const before=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   {const advanced=page.locator('.inventory-advanced-tools');if(await advanced.getAttribute('open')===null)await advanced.locator('summary').first().click(); }await page.getByText('實體占用與單一模擬方案差異',{exact:true}).click();
   const region=page.getByRole('region',{name:'實體方案差異'});
   const owner=region.getByRole('combobox',{name:'實體角色',exact:true}),role=region.getByRole('combobox',{name:'模擬角色',exact:true}),plan=region.getByRole('combobox',{name:'比對武器方案',exact:true});
   // The details toggle mounts the controls asynchronously. Wait for the actual
   // named controls rather than reading a one-time possibly empty Locator.all().
   await owner.waitFor();await role.waitFor();await plan.waitFor();
   assert.equal(await owner.inputValue(),'');assert.equal(await role.inputValue(),'');
   await owner.selectOption('甲');await role.selectOption('current:a');
   const row=k=>region.locator('[data-comparison-key="'+k+'"]');
   for(const i of [0,1,2,3]){
    await plan.selectOption(String(i));
    assert.match(await row(a).innerText(),/實體已插 1 · 模擬需求 1 · 需增加 0/);
    if(i%2)assert.match(await row(b).innerText(),/實體已插 0 · 模擬需求 1 .*缺口 1/);
    else assert.equal(await row(b).count(),0);
   }
   await owner.selectOption('乙');
   assert.match(await row(b).innerText(),/實體已插 1 · 模擬需求 1 .*缺口 0/);
   assert.match(await row(a).innerText(),/缺口 1/);
   await role.selectOption('profile:b');assert.equal(await row(a).count(),0);
   assert.ok(!(await plan.locator('option[value="1"]').isDisabled())); // legacy shared slots are frozen in each complete scheme
   await plan.selectOption('0');assert.match(await row(b).innerText(),/需移除 1/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),before);
   assert.deepEqual(errors,[]);
   console.log('PASS physical comparison',width,'two owners, current and saved profiles, four alternatives, unchanged save');
  }finally{await context.close();}
 }
});
