import {openDummyManagement,returnToDummy,compactRoleSelector} from './dummy-role-navigation.mjs';
import {dummyCompare} from './dummy-acceptance-helpers.mjs';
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
   await add('甲');await dummyCompare(dummy);assert.match(await source.innerText(),/角色未記錄/);
   const edit=async value=>{
    await button('角色狀態').click();
    const input=page.locator('[data-skill-id="rolling_cutter"] input');
    if(!await input.isVisible())await page.getByText('目前職業技能與被動參照',{exact:true}).click();
    await input.fill(value);
    const skillRow=page.locator('[data-skill-id="rolling_cutter"]');
    const section=skillRow.getByRole('region',{name:'HANS公開技能參數快照'});
    if(!await section.isVisible())await skillRow.getByText('圖鑑基礎資料（唯讀）',{exact:true}).click();
    const scalar=section.locator('[data-hans-component-value]');await scalar.waitFor();
    assert.equal(await scalar.innerText(),Number(value)>0?Number((31*(1+.2*(Number(value)-1))).toFixed(2)).toString():'待核／需正整數記錄');
    await button('傷害木樁').click();
   };
   await edit('0');assert.match(await source.innerText(),/角色記錄為 0/);
   await edit('31');assert.match(await source.innerText(),/超出模型/);
   await edit('6');assert.match(await source.innerText(),/角色手填記錄.*Lv\.6/);
   const save=button('保存本次木樁至角色歷史');
   await save.click();
   await dummy.getByText('技能等級、招牌與觸發條件',{exact:true}).click();
   await dummy.getByRole('checkbox',{name:/手動覆寫角色記錄/}).check();
   await dummy.getByLabel('迴旋斬等級',{exact:true}).fill('1');
   await save.click();
   const data=await read(),a=data.characters.profiles[data.characters.activeId];
   const [r,m]=a.snapshots.map(s=>s.result.dps);
   assert.deepEqual([r.levelSource,r.level,m.levelSource,m.level],['recorded',6,'manual',1]);
   assert.ok(m.jerry.hits[0][0]>0);assert.equal(r.jerry.hits[0][0],2*m.jerry.hits[0][0]);
   assert.equal(data.draft.recordedSkillLevels.guillotine_cross.rolling_cutter,6);
   await add('乙');await edit('9');assert.match(await source.innerText(),/Lv\.9/);
   await compactRoleSelector(page).selectOption({label:'甲'});
   assert.match(await source.innerText(),/角色手填記錄.*Lv\.6/);
   const final=await read();assert.deepEqual(final.characters.profiles[a.id].snapshots,a.snapshots);
   assert.deepEqual(final.owned,before.owned);assert.deepEqual(errors,[]);
   console.log('PASS cutter level',width);
  }finally{await context.close();}
 }
});
