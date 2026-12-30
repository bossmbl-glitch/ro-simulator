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
   const url=new URL('?page=card-loadout&dummy=1',base).href;
   await page.goto(url,{waitUntil:'networkidle'});await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const seed=JSON.parse(await raw());
   async function selectRole(job){
    const role={...seed.draft,job},workspace=saveSimulationProfile(createSimulationWorkspace(),'fixture-'+job,'Synthetic '+job,CURRENT_MODEL,role);
    await page.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,{...seed,draft:role,characters:workspace}]);
    await page.reload({waitUntil:'networkidle'});
    const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
    const skill=dummy.getByRole('combobox',{name:'目前角色技能',exact:true}),version=dummy.getByRole('combobox',{name:'木樁規則版本',exact:true});
    await version.selectOption('jerry');
    return {dummy,skill,version};
   }
   {
    const {dummy,skill,version}=await selectRole('hunter');const before=await raw();
    await skill.selectOption('detecting');const support=dummy.locator('[data-jerry-detecting]');await support.waitFor();
    assert.match(await support.innerText(),/受到傷害 \+20%/);assert.match(await support.innerText(),/6 秒/);
    assert.equal(await dummy.getByRole('region',{name:'其他技能實測命中模型',exact:true}).count(),0);
    await version.selectOption('reference');await support.waitFor({state:'detached'});await version.selectOption('jerry');await support.waitFor();
    assert.equal(await raw(),before);
   }
   {
    const {dummy,skill,version}=await selectRole('minstrel');const before=await raw();
    await skill.selectOption('metallic_sound');const panel=dummy.locator('[data-jerry-explicit-condition="metallic_sound"]');await panel.waitFor();
    const stunned=panel.getByRole('combobox',{name:'目標已暈眩',exact:true}),value=panel.locator('[data-jerry-explicit-hit]');
    assert.equal(await stunned.inputValue(),'');assert.equal(await value.count(),0);
    await stunned.selectOption('no');await value.waitFor();const no=Number(await value.getAttribute('data-jerry-explicit-hit'));assert.ok(no>0);
    await stunned.selectOption('yes');await page.waitForFunction(n=>Math.abs(Number(document.querySelector('[data-jerry-explicit-condition="metallic_sound"] [data-jerry-explicit-hit]')?.dataset.jerryExplicitHit)/n-1.5)<1e-9,no);
    assert.match(await panel.innerText(),/條件後基傷\s*255/);assert.match(await panel.innerText(),/兩段實際傷害分配/);
    await version.selectOption('reference');await panel.waitFor({state:'detached'});await version.selectOption('jerry');await panel.waitFor();assert.equal(await stunned.inputValue(),'');
    assert.equal(await raw(),before);
   }
   {
    const {dummy}=await selectRole('guillotine_cross');const before=await raw();
    await dummy.locator('[data-cutter-double-scope]').waitFor();assert.match(await dummy.locator('[data-cutter-double-scope]').innerText(),/額外施放的命中次數及伏擊連鎖尚未納入/);assert.equal(await raw(),before);
   }
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS detecting/metallic/rolling-cutter '+width+'px: support, explicit condition, version isolation, fixed-hit caveat, unchanged save');
  }finally{await context.close();}
 }
});
