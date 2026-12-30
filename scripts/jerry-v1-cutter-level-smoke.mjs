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
    assert.equal(await dummy.getByLabel('技能等級',{exact:true}).inputValue(),'1');
    assert.equal((await read()).draft.recordedSkillLevels.guillotine_cross.rolling_cutter,value);
   }
   const save=button('保存本次木樁至角色歷史');
   await save.click();
   await dummy.getByLabel('技能等級',{exact:true}).fill('6');
   await save.click();
   const data=await read(),a=data.characters.profiles[data.characters.activeId];
   const [m,r]=a.snapshots.map(s=>s.result.dps);
   assert.deepEqual([m.levelSource,m.level,r.levelSource,r.level],['manual',1,'manual',6]);
   assert.ok(m.jerry.hits[0][0]>0);assert.equal(r.jerry.hits[0][0],2*m.jerry.hits[0][0]);
   assert.equal(data.draft.recordedSkillLevels.guillotine_cross.rolling_cutter,6);
   await add('乙');await seedLegacyLevel(9);assert.match(await source.innerText(),/Lv.1/);
   await compactRoleSelector(page).selectOption({label:'甲'});
   assert.match(await source.innerText(),/Lv.1/);
   const final=await read();assert.deepEqual(final.characters.profiles[a.id].snapshots,a.snapshots);
   assert.deepEqual(final.owned,before.owned);assert.deepEqual(errors,[]);
   console.log('PASS cutter level',width);
  }finally{await context.close();}
 }
});
