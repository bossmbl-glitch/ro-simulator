import {openDummyManagement,returnToDummy,compactRoleSelector} from './dummy-role-navigation.mjs';
import {dummyCompare,openDummyDetails} from './dummy-acceptance-helpers.mjs';
import {withPreview} from './preview-browser.mjs';
import assert from 'node:assert/strict';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')));
   const button=name=>page.getByRole('button',{name,exact:true});
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   const source=dummy.locator('[data-level-source]'),profiles=page.locator('.simulation-profiles');
   await dummy.waitFor();
   const before=await read();
   await openDummyManagement(page);
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('guillotine_cross');await returnToDummy(page);await source.waitFor();await dummyCompare(dummy);
   const add=async name=>{
    await openDummyManagement(page);
    await profiles.getByLabel('角色名稱',{exact:true}).fill(name);
    await button('新增模擬角色').click();
    await returnToDummy(page);
   };
   await add('甲');await dummyCompare(dummy);assert.match(await source.innerText(),/Lv.1/);
   async function seedLegacyLevel(value){
    await page.evaluate(value=>{
     const key='ro-simulator:card-loadout:v1',d=JSON.parse(localStorage.getItem(key));
     const levels={guillotine_cross:{rolling_cutter:value}};
     d.draft.recordedSkillLevels=levels;
     d.characters.profiles[d.characters.activeId].draft.recordedSkillLevels=levels;
     localStorage.setItem(key,JSON.stringify(d));
    },value);
    await page.reload({waitUntil:'networkidle'});await source.waitFor();await dummyCompare(dummy);
   }
   for(const value of [0,31,6]){
    await seedLegacyLevel(value);assert.match(await source.innerText(),/Lv.1/);
    assert.equal(await dummy.getByLabel('技能等級',{exact:true}).count(),0);
    assert.equal(await dummy.getByLabel('舊版試算技能等級',{exact:true}).count(),0);
    assert.equal((await read()).draft.recordedSkillLevels.guillotine_cross.rolling_cutter,value);
   }
   const save=button('保存本次木樁至角色歷史');
   await save.click();
   const optIn=dummy.getByRole('checkbox',{name:'啟用舊版等級校正（選用）',exact:true});
   assert.equal(await optIn.isChecked(),false);
   await optIn.check();
   const legacyLevel=dummy.getByLabel('舊版試算技能等級',{exact:true});
   assert.equal(await legacyLevel.inputValue(),'1');
   await legacyLevel.fill('6');
   assert.match(await source.innerText(),/Lv.1/);
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});
   await openDummyDetails(preview.getByText('本次模型條件、卡片與來源說明',{exact:true}));
   await preview.getByText(/迴旋斬 Lv\.1 ·/).waitFor();
   assert.equal(await preview.getByText(/迴旋斬 Lv\.6 ·/).count(),0);
   await save.click();
   const data=await read(),a=data.characters.profiles[data.characters.activeId];
   const [m,r]=a.snapshots.map(s=>s.result.dps);
   assert.deepEqual([m.levelSource,m.level,r.levelSource,r.level],['manual',1,'manual',6]);
   assert.ok(m.jerry.hits[0][0]>0);assert.equal(r.jerry.hits[0][0],2*m.jerry.hits[0][0]);
   assert.equal(data.draft.recordedSkillLevels.guillotine_cross.rolling_cutter,6);
   if(await optIn.isChecked())await optIn.uncheck();
   assert.equal(await legacyLevel.count(),0);
   await optIn.check();
   await legacyLevel.fill('9');
   await dummy.getByText('舊版相容戰報／保存與比較工具',{exact:true}).click();
   await dummy.getByText('舊版相容戰報／保存與比較工具',{exact:true}).click();
   assert.equal(await optIn.isChecked(),false);
   assert.equal(await legacyLevel.count(),0);
   await dummy.getByText('木樁場景偏好',{exact:true}).click();
   await button('儲存目前木樁場景').click();
   await page.getByText(/木樁場景偏好已保存於本機/).waitFor();
   assert.equal((await read()).draft.dummyPreferences.level,'1');
   await add('乙');await seedLegacyLevel(9);assert.match(await source.innerText(),/Lv.1/);
   await compactRoleSelector(page).selectOption({label:'甲'});
   assert.match(await source.innerText(),/Lv.1/);
   const final=await read();assert.deepEqual(final.characters.profiles[a.id].snapshots,a.snapshots);
   assert.deepEqual(final.owned,before.owned);assert.deepEqual(errors,[]);
   console.log('PASS cutter level',width);
  }finally{await context.close();}
 }
});
