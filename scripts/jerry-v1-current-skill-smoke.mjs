import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import talents from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer} from '../src/talents.ts';
const job=talents.jobs.find(j=>j.job==='guillotine_cross');
const packed=encodeCareer(talents,createCareer(talents,job,{'guillotine_cross.0.s1':1,'guillotine_cross.0.p0':4}));
await withPreview({},async(browser,base)=>{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const storage='ro-simulator:card-loadout:v1';await page.waitForFunction(k=>!!localStorage.getItem(k),storage);
   await page.evaluate(({storage,packed})=>{const data=JSON.parse(localStorage.getItem(storage));data.draft.job='guillotine_cross';data.draft.talentBuilds={guillotine_cross:packed};data.draft.recordedSkillLevels={guillotine_cross:{rolling_cutter:0}};localStorage.setItem(storage,JSON.stringify(data));},{storage,packed});
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true}),role=dummy.getByRole('region',{name:'目前角色技能與被動'});
   const chooser=role.getByRole('combobox',{name:'目前角色技能',exact:true});await chooser.waitFor();
   const details=dummy.getByRole('region',{name:'目前角色技能詳細資料',exact:true});
   await dummy.getByText('技能與天賦計算來源',{exact:true}).click();
   const current=details.locator('[data-current-skill="rolling_cutter"]');await current.waitFor();
   await page.waitForFunction(()=>document.querySelector('[data-current-skill="rolling_cutter"]')?.dataset.learningState==='selected');
   assert.match(await current.innerText(),/Lv\.1/);assert.doesNotMatch(await current.innerText(),/Lv\.0|矛盾/);
   assert.equal(await chooser.locator('option[value="cross_ripper_slasher"]').isDisabled(),true);
   assert.equal(await chooser.locator('option[value="rolling_cutter"]').isDisabled(),false);
   assert.equal(await chooser.locator('optgroup[label="已選學習"] option[value="rolling_cutter"]').count(),1);
   assert.equal(await chooser.locator('optgroup[label="未選學習"] option[value="cross_ripper_slasher"]').count(),1);
   assert.match(await chooser.locator('option[value="rolling_cutter"]').innerText(),/^✓ /);
   assert.match(await chooser.locator('option[value="cross_ripper_slasher"]').innerText(),/^○ /);
   const learned=role.locator('.dummy-skill-status[data-skill-status="learned"]');
   assert.equal(await learned.innerText(),'✓ 已選學習');
   assert.equal(await learned.isVisible(),true);
   assert.notEqual(await chooser.locator('option[value="rolling_cutter"]').evaluate(e=>getComputedStyle(e).color),await chooser.locator('option[value="cross_ripper_slasher"]').evaluate(e=>getComputedStyle(e).color));
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).draft.recordedSkillLevels.guillotine_cross.rolling_cutter,storage),0);
   // Both supported and partially modelled skills preserve the same workbench columns.
   const workbench=dummy.locator('.dummy-workbench');
   const cutterGrid=await workbench.evaluate(el=>getComputedStyle(el).gridTemplateColumns);
   const alternative=await chooser.locator('option:not([disabled])').evaluateAll(options=>options.find(el=>el.value&&el.value!=='rolling_cutter')?.value??null);
   assert.ok(alternative);
   await chooser.selectOption(alternative);
   const otherGrid=await workbench.evaluate(el=>getComputedStyle(el).gridTemplateColumns);
   assert.equal(otherGrid,cutterGrid,'Switching skills does not switch the desktop column layout');
   await chooser.selectOption('rolling_cutter');
   await openDummyManagement(page);
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('mage');
   await returnToDummy(page);
   const observed=dummy.getByRole('region',{name:'其他技能實測命中模型',exact:true});
   const measured=dummy.getByRole('combobox',{name:'目前角色技能',exact:true});
   await measured.waitFor();await measured.selectOption('firebolt');
   await observed.getByText('火箭術',{exact:true}).waitFor();
   assert.equal(await measured.locator('option[value="rolling_cutter"]').count(),0);
   assert.equal(await observed.getByRole('combobox',{name:'目前試算技能',exact:true}).count(),0);
   assert.equal(await dummy.getByRole('region',{name:'v2 唯讀試算',exact:true}).count(),0);
   await observed.getByText('完整 DPS 尚待補齊',{exact:true}).waitFor();
   assert.equal(await observed.getByLabel('主目標普通單次直傷',{exact:true}).isVisible(),false);
   await observed.getByText('進階：手動實測校正（選用）',{exact:true}).click();
   assert.equal(await observed.getByRole('button',{name:'計算實測命中模型',exact:true}).isEnabled(),false);
   assert.equal(await observed.getByLabel('主目標普通單次直傷',{exact:true}).inputValue(),'');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   console.log('PASS current skill linkage',width);
  }finally{await context.close();}
 }
});
