import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {readFileSync} from 'node:fs';
import {encodeCareer,createCareer} from '../src/talents.ts';
const talentCatalog=JSON.parse(readFileSync(new URL('../public/data/talents.json',import.meta.url),'utf8'));
const warlock=talentCatalog.jobs.find(job=>job.job==='warlock');
const packed=encodeCareer(talentCatalog,createCareer(talentCatalog,warlock,{'warlock.0.s1':1,'warlock.0.p0':4,'warlock.0.s1a1':1}));
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});
   const profiles=page.locator('.simulation-profiles');await profiles.waitFor();
   const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')));
   const job=page.getByRole('combobox',{name:'配裝職業',exact:true});
   const initialJob=await job.inputValue();
   await job.selectOption('mage');
   await page.getByRole('button',{name:'角色狀態',exact:true}).click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).draft.job==='mage');
   const beforeReference=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await page.getByText('目前職業技能與被動參照',{exact:true}).click();
   const refs=page.getByRole('region',{name:'目前職業技能參照',exact:true});
   await refs.locator('[data-skill-job="mage"]').waitFor();
   assert.equal(await refs.locator('[data-skill-job]').count(),1);
   assert.equal(await refs.locator('[data-skill-id="comet"]').count(),0);
   assert.match(await refs.innerText(),/不是已學技能清單/);
   const firebolt=refs.locator('[data-skill-id="firebolt"]');
   await firebolt.getByText('圖鑑基礎資料（唯讀）',{exact:true}).click({timeout:3000});
   const fireboltData=firebolt.locator('[data-skill-reference-fields]');
   assert.match(await fireboltData.innerText(),/圖鑑來源版\s+0\.28\.31/);
   assert.match(await fireboltData.innerText(),/圖鑑基傷\s+待核/);
   assert.match(await fireboltData.innerText(),/圖鑑冷卻\s+1\.3 秒/);
   assert.match(await fireboltData.innerText(),/升級描述\s+待核/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),beforeReference);
   await job.selectOption('warlock');
   await refs.locator('[data-skill-job="warlock"]').waitFor();
   assert.equal(await refs.locator('[data-skill-job]').count(),3);
   assert.equal(await refs.locator('[data-skill-job="sage"]').count(),0);
   assert.equal(await refs.locator('[data-skill-id="comet"]').count(),1);
   await refs.locator('[data-skill-id="comet"] [data-talent-skill-state="unrecorded"]').waitFor();
   await page.getByText('目前職業技能與被動參照',{exact:true}).click();
   await job.selectOption(initialJob);

   await profiles.getByLabel('角色名稱',{exact:true}).fill('合成角色 A');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await profiles.getByRole('button',{name:'保存角色快照',exact:true}).click();
   await profiles.getByLabel('角色名稱',{exact:true}).fill('合成角色 B');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   assert.equal(await profiles.getByRole('combobox',{name:'模擬角色',exact:true}).locator('option').count(),3);
   await profiles.getByRole('combobox',{name:'模擬角色',exact:true}).selectOption({label:'合成角色 A'});
   // Each role/job holds its own user observation, and a frozen historical snapshot is immutable.
   const roleSelect=profiles.getByRole('combobox',{name:'模擬角色',exact:true});
   await job.selectOption('warlock');
   await page.getByText('目前職業技能與被動參照',{exact:true}).click();
   // Reproduce a pre-RC19 persisted observation without using removed manual input controls.
   const seedLevel=async value=>{
    await page.evaluate(value=>{
     const key='ro-simulator:card-loadout:v1',data=JSON.parse(localStorage.getItem(key));
     data.draft.recordedSkillLevels={warlock:{comet:value}};
     data.characters.profiles[data.characters.activeId].draft.recordedSkillLevels={warlock:{comet:value}};
     localStorage.setItem(key,JSON.stringify(data));
    },value);
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('button',{name:'角色狀態',exact:true}).click();
    await page.getByText('目前職業技能與被動參照',{exact:true}).click();
    await refs.locator('[data-skill-id="comet"]').waitFor();
   };
   const assertLegacy=async value=>{
    const skill=refs.locator('[data-skill-id="comet"]');
    assert.equal(await skill.getByRole('spinbutton').count(),0);
    assert.match(await skill.innerText(),/Lv\.1/);
    const history=refs.getByText('舊等級紀錄（唯讀）',{exact:true});await history.click();
    assert.match(await history.locator('..').innerText(),new RegExp('comet：'+value));
    await history.click();
   };
   await seedLevel(12);await assertLegacy(12);
   await profiles.getByRole('button',{name:'保存角色快照',exact:true}).click();
   await roleSelect.selectOption({label:'合成角色 B'});await job.selectOption('warlock');
   await seedLevel(0);await assertLegacy(0);
   await roleSelect.selectOption({label:'合成角色 A'});
   await assertLegacy(12);
   await profiles.getByText('歷史快照（2）',{exact:true}).click();
   assert.equal(await profiles.getByText('當時手填技能等級：未記錄（不是 0）。',{exact:true}).count(),1);
   await profiles.getByText('當時手填技能等級（1 筆）',{exact:true}).click();
   const historicalLevel=profiles.locator('[data-history-job="warlock"][data-history-skill="comet"]');
   assert.match(await historicalLevel.innerText(),/Lv\.12/);
   // The historical record is immutable when reading the current skill.
   const historicalBefore=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await assertLegacy(12);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),historicalBefore);
   assert.match(await historicalLevel.innerText(),/Lv\.12/);
   await profiles.getByText('歷史快照（2）',{exact:true}).click();
   await job.selectOption('mage');assert.equal(await refs.locator('[data-skill-id="comet"]').count(),0);
   await job.selectOption('warlock');await assertLegacy(12);
   await page.getByText('目前職業技能與被動參照',{exact:true}).click();

   await page.getByRole('button',{name:'產生代碼',exact:true}).click();
   const backup=JSON.parse(await page.getByLabel('存檔碼',{exact:true}).inputValue());
   assert.equal(backup.format,'ro-card-loadout-v1');assert.equal(backup.data.saves.length,4);
   assert.equal(Object.keys(backup.data.characters.profiles).length,2);
   assert.deepEqual(backup.data.owned,before.owned);
   assert.equal(Object.values(backup.data.characters.profiles).reduce((sum,p)=>sum+p.snapshots.length,0),2);
   const roleA=Object.values(backup.data.characters.profiles).find(p=>p.name==='合成角色 A');
   const roleB=Object.values(backup.data.characters.profiles).find(p=>p.name==='合成角色 B');
   assert.equal(roleA.snapshots.at(-1).draft.recordedSkillLevels.warlock.comet,12);
   assert.equal(roleB.draft.recordedSkillLevels.warlock.comet,0);
   assert.equal(backup.data.draft.recordedSkillLevels.warlock.comet,12);
   await page.reload({waitUntil:'networkidle'});
   assert.equal(await profiles.getByRole('combobox',{name:'模擬角色',exact:true}).locator('option').count(),3);
   await page.getByRole('button',{name:'角色狀態',exact:true}).click();
   await page.getByText('目前職業技能與被動參照',{exact:true}).click();await assertLegacy(12);
   const beforeInvalid=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   const invalid={...backup,data:{...backup.data,draft:{...backup.data.draft,recordedSkillLevels:{warlock:{comet:-1}}}}};
   await page.getByLabel('存檔碼',{exact:true}).fill(JSON.stringify(invalid));
   await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
   await page.getByText(/存檔格式無效/).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),beforeInvalid);
   const legacy={...backup,data:{...backup.data,draft:{...backup.data.draft}}};delete legacy.data.characters;delete legacy.data.inventoryJournal;delete legacy.data.draft.recordedSkillLevels;
   await page.getByLabel('存檔碼',{exact:true}).fill(JSON.stringify(legacy));
   page.once('dialog',dialog=>dialog.accept());
   await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
   await page.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).characters.profiles).length===0);
   assert.equal(await refs.getByRole('spinbutton',{name:'手填等級 彗星術',exact:true}).count(),0);
   // Synthetic gear affix fixture in this isolated browser; never use real owned data.
   await page.evaluate(packed=>{
    const key='ro-simulator:card-loadout:v1',value=JSON.parse(localStorage.getItem(key));
    value.draft.job='warlock';value.draft.talentBuilds={warlock:packed};
    value.draft.gearLoadout={...value.draft.gearLoadout,'head-top':{itemId:5170,version:'normal:1',quality:4,refine:0,stars:0,affixes:[],skillDamage:{id:'comet',bonus:12}}};
    localStorage.setItem(key,JSON.stringify(value));
   },packed);
   await page.reload({waitUntil:'networkidle'});
   await page.getByRole('button',{name:'角色狀態',exact:true}).click();
   await page.getByText('目前職業技能與被動參照',{exact:true}).click();
   const comet=refs.locator('[data-skill-id="comet"]');
   await comet.locator('[data-talent-skill-state="selected"]').waitFor();
   await refs.locator('[data-skill-id="crimson_rock"] [data-talent-skill-state="not-selected"]').waitFor();
   assert.match(await comet.innerText(),/已選（天賦 1 點）/);
   await comet.getByText('已選進階技能路線節點（1 筆）',{exact:true}).click();
   assert.match(await comet.locator('[data-talent-skill-path="warlock.0.s1a1"]').innerText(),/1 點/);
   const rawBeforeReferenceFields=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await comet.getByText('圖鑑基礎資料（唯讀）',{exact:true}).click();
   const cometData=comet.locator('[data-skill-reference-fields]');
   assert.match(await cometData.innerText(),/圖鑑基傷\s+391/);
   assert.match(await cometData.innerText(),/圖鑑冷卻\s+30 秒/);
   assert.match(await cometData.innerText(),/升級描述\s+\+20% 傷害/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),rawBeforeReferenceFields);
   await comet.getByText('已計專屬增傷 12%',{exact:true}).click();
   assert.match(await comet.innerText(),/羽毛貝雷帽/);
   const stats=page.getByRole('region',{name:'技能傷害（天賦、裝備詞綴）',exact:true});
   assert.match(await stats.innerText(),/彗星術.*12%/s);
   await job.selectOption('mage');
   await refs.locator('[data-skill-job="mage"]').waitFor();
   assert.equal(await refs.locator('[data-skill-id="comet"]').count(),0);
   const unmatched=refs.getByRole('region',{name:'目前職業未匹配專屬加成',exact:true});
   await unmatched.waitFor();assert.match(await unmatched.innerText(),/comet.*12%/s);
   assert.match(await unmatched.innerText(),/羽毛貝雷帽/);
   assert.match(await unmatched.innerText(),/不代表適用、已學或單招 DPS/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   // A valid imported editor can differ from its unsupported active profile.
   const original=await page.evaluate(characters=>{
    const key='ro-simulator:card-loadout:v1',v=JSON.parse(localStorage.getItem(key));
    v.characters=characters;
    const profile=v.characters.profiles[v.characters.activeId];
    profile.rulesVersionId='fixture:old';profile.draft.job='warlock';v.draft.job='mage';
    localStorage.setItem(key,JSON.stringify(v));
    return v.characters;
   },backup.data.characters);
   const historicalRaw=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await page.reload({waitUntil:'networkidle'});
   await profiles.getByText(/只能查閱/).waitFor();
   for(const name of ['新增模擬角色','儲存角色設定','保存角色快照'])
    assert.ok(await profiles.getByRole('button',{name,exact:true}).isDisabled());
   // An active unsupported profile can occur in a restored valid v1 backup.
   // It is historical-only: no card/gear editing or four-slot save controls,
   // no inventory writes, and no silent save merely for viewing the role.
   for(const name of ['手動配裝','裝備插卡','儲存配裝','我的庫存'])
    assert.equal(await page.getByRole('button',{name,exact:true}).count(),0,name);
   assert.equal(await page.getByRole('combobox',{name:'配裝職業',exact:true}).count(),0);
   const oldBackup=page.getByRole('region',{name:'配裝存檔碼',exact:true});
   assert.equal(await oldBackup.getByRole('button',{name:'帶入代碼',exact:true}).count(),0);
   await oldBackup.getByRole('button',{name:'產生代碼',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('textarea[aria-label="存檔碼"]')?.value.length>0);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),historicalRaw);
   const readRoles=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).characters);
   page.once('dialog',dialog=>dialog.dismiss());
   await roleSelect.selectOption('');
   assert.equal(await roleSelect.inputValue(),original.activeId);
   assert.deepEqual(await readRoles(),original);
   page.once('dialog',dialog=>dialog.accept());
   await roleSelect.selectOption('');
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).characters.activeId===null);
   assert.deepEqual(await readRoles(),{...original,activeId:null});
   assert.ok(await profiles.getByRole('button',{name:'新增模擬角色'}).isEnabled());
   const afterLeave=JSON.parse(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')));
   const historicalData=JSON.parse(historicalRaw);
   assert.deepEqual(afterLeave.saves,historicalData.saves);
   assert.deepEqual(afterLeave.owned,historicalData.owned);
   assert.deepEqual(afterLeave.inventoryJournal,historicalData.inventoryJournal);
   assert.equal(await page.getByRole('button',{name:'我的庫存',exact:true}).count(),1);
   // Unsupported saved roles must remain reviewable after leaving them, without loading
   // their draft into the current model or modifying the workspace/card book.
   const rawBeforeReview=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await profiles.getByText('未接入版本的歷史紀錄',{exact:true}).click({timeout:3000});
   const archive=profiles.locator('[data-readonly-role-history]');
   assert.equal(await archive.count(),1);
   await archive.locator('summary').first().click();
   assert.match(await archive.innerText(),/fixture:old/);
   await archive.getByText('當時手填技能等級（1 筆）',{exact:true}).click();
   assert.match(await archive.locator('[data-history-job="warlock"][data-history-skill="comet"]').innerText(),/Lv\.12/);
   assert.equal(await archive.getByRole('button',{name:/還原/}).count(),0);
   assert.equal(await roleSelect.inputValue(),'');
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),rawBeforeReview);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);console.log('PASS characters '+width+'px: profiles, snapshots, reload, v1 backup, unchanged bag');
  }finally{await context.close();}
 }
});
