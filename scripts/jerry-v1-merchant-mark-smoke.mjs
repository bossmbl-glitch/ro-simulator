import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {createSimulationWorkspace,saveSimulationProfile} from '../src/simulation-workspace.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
const key='ro-simulator:card-loadout:v1';
await withPreview({args:['--no-sandbox','--disable-dev-shm-usage']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  try{
   const url=new URL('?page=card-loadout&dummy=1',base).href;await page.goto(url,{waitUntil:'networkidle'});await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const seed=JSON.parse(await raw()),role={...seed.draft,job:'merchant'},workspace=saveSimulationProfile(createSimulationWorkspace(),'fixture-merchant','Synthetic merchant',CURRENT_MODEL,role);
   await page.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,{...seed,draft:role,characters:workspace}]);await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();const skill=dummy.getByRole('combobox',{name:'目前角色技能',exact:true}),version=dummy.getByRole('combobox',{name:'木樁規則版本',exact:true});
   await version.selectOption('jerry');const before=await raw();await skill.selectOption('mammonite');
   const panel=dummy.locator('[data-jerry-explicit-condition="mammonite"]');await panel.waitFor();const target=panel.getByRole('combobox',{name:'目標類型',exact:true}),marked=panel.getByRole('combobox',{name:'撒錢術標記已生效',exact:true}),value=panel.locator('[data-jerry-explicit-hit]');
   assert.equal(await target.inputValue(),'');assert.equal(await marked.inputValue(),'');assert.equal(await value.count(),0);
   await target.selectOption('normal');await marked.selectOption('no');await value.waitFor();const no=Number(await value.getAttribute('data-jerry-explicit-hit'));assert.ok(no>0);
   await marked.selectOption('yes');await page.waitForFunction(n=>Math.abs(Number(document.querySelector('[data-jerry-explicit-condition="mammonite"] [data-jerry-explicit-hit]')?.dataset.jerryExplicitHit)/n-1.5)<1e-9,no);
   assert.match(await panel.innerText(),/條件後基傷\s*279/);assert.match(await panel.innerText(),/維基審閱文字/);
   await target.selectOption('boss');await value.waitFor({state:'detached'});assert.match(await panel.innerText(),/×1\.3/);assert.match(await panel.innerText(),/無完整單次傷害估算/);
   await version.selectOption('reference');await panel.waitFor({state:'detached'});await version.selectOption('jerry');await panel.waitFor();assert.equal(await target.inputValue(),'');assert.equal(await marked.inputValue(),'');assert.equal(await value.count(),0);
   assert.equal(await raw(),before);assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));console.log('PASS JERRY historical merchant mark '+width+'px: unknown, neutral, explicit 1.5x, boss factor only, version/save isolation');
  }finally{await context.close();}
 }
});
