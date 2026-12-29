import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';
import {dummyCompare} from './dummy-acceptance-helpers.mjs';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {CURRENT_MODEL,modelDifficulty} from '../src/equipment-comparison.ts';
import {privateUpdateStorageKey} from '../src/version-management.ts';

const storageKey='ro-simulator:card-loadout:v1';
const evidence={reference:'synthetic role smoke',scope:'comparison only',sourceVersion:'fixture',confidence:'unverified'};
const rule=modelDifficulty(CURRENT_MODEL,5).value;
const candidate=(id,value)=>({id,baseVersionId:CURRENT_MODEL,channel:'hans-preview',evidence,
 entries:{'difficulty:5':{status:'known',value,evidence}}});
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const read=(key=storageKey)=>page.evaluate(k=>localStorage.getItem(k),key);
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const url=new URL('?page=card-loadout&dummy=1',base).href;
  try{
   await page.goto(url,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>{const data=JSON.parse(localStorage.getItem(k));return typeof data?.draft?.job==='string'&&Array.isArray(data.saves)&&data.saves.length===4;},storageKey);
   await page.evaluate(key=>{
    const data=JSON.parse(localStorage.getItem(key));
    data.draft.job='guillotine_cross';
    data.draft.gearLoadout={'head-top':{itemId:5170,version:'raid:10:5',quality:4,refine:0,stars:0,affixes:[]}};
    data.owned={'4678:0:6':23};delete data.inventoryJournal;
    localStorage.setItem(key,JSON.stringify(data));
   },storageKey);
   await page.reload({waitUntil:'networkidle'});
   await openDummyManagement(page);
   const profiles=page.locator('.simulation-profiles');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('合成副本');
   await click('新增模擬角色');
   await returnToDummy(page);
   await dummyCompare(page.getByRole('region',{name:'傷害木樁',exact:true}));
   const metrics=page.locator('.dummy-metrics');
   await metrics.first().waitFor();
   const live=await metrics.allTextContents();
   await click('保存本次木樁至角色歷史');
   const data=JSON.parse(await read()),role=data.characters.profiles[data.characters.activeId];
   const [snapshot]=role.snapshots;
   const {gs,dps}=snapshot.result;
   assert.ok(gs.value>0);assert.equal(dps.modelId,CURRENT_MODEL);assert.equal(dps.engine,'rolling-cutter-dummy-v1');
   // Same ID, other version. Neither a normal tier nor an unresolved version is a raid match.
   for(const [id,version] of [['regular','normal:6'],['unknown','raid:98:5']]){
    const other=structuredClone(role);
    other.id=id;other.name=id;other.snapshots=[];
    other.draft.gearLoadout['head-top'].version=version;
    data.characters.profiles[id]=other;
   }
   await page.getByRole('navigation',{name:'網站工具',exact:true}).getByRole('link',{name:'私人更新管理',exact:true}).click();
   await page.evaluate(([key,data])=>localStorage.setItem(key,JSON.stringify(data)),[storageKey,data]);
   await click('重新檢查');
   const raw=await read();
   const roles=page.getByRole('region',{name:'已保存角色難度規則相依',exact:true});
   const preview=async value=>{
    await page.getByLabel('候選規則JSON').fill(JSON.stringify(value));
    await click('預覽候選');
    assert.equal(await page.getByLabel('管理B版本').inputValue(),value.id);
   };
   await preview(candidate('fixture:source',rule));
   await roles.getByText(/合成副本：已追蹤難度相依未變/).click();
   assert.match(await roles.innerText(),/數值相依變更 0 筆，僅來源／顯示變更 1 筆/);
   await click('取消候選');
   assert.equal(await read(privateUpdateStorageKey),null);
   const renamed=candidate('fixture:label',{...rule,name:rule.name+' fixture'});
   renamed.entries['difficulty:5'].evidence=modelDifficulty(CURRENT_MODEL,5).evidence;
   await preview(renamed);
   assert.match(await roles.innerText(),/合成副本：已追蹤難度相依未變/);
   assert.match(await roles.innerText(),/數值相依變更 0 筆，僅來源／顯示變更 1 筆/);
   assert.match(await roles.innerText(),/#5170 · raid:10:5：僅來源／顯示變更/);
   await page.getByText('難度係數 A/B 數學差異',{exact:true}).click();
   const delta=page.getByRole('region',{name:'難度係數數學差異'}).getByRole('row').filter({hasText:'difficulty:5'});
   assert.equal((await delta.innerText()).match(/（0%）/g)?.length,2);
   await click('確認保存候選快照');
   await page.getByText(/已保存在此瀏覽器/).waitFor();
   assert.equal(await read(),raw);
   const labelHistory=JSON.parse(await read(privateUpdateStorageKey)).history[0];
   assert.deepEqual(labelHistory.valueKeys,[]);
   assert.deepEqual(labelHistory.evidenceKeys,['difficulty:5']);
   await page.reload({waitUntil:'networkidle'});
   await page.getByLabel('管理B版本').selectOption(renamed.id);
   assert.match(await roles.innerText(),/合成副本：已追蹤難度相依未變/);
   const changed=candidate('fixture:change',{...rule,multiplier:rule.multiplier+1});
   await preview(changed);
   assert.match(await roles.innerText(),/合成副本：有已追蹤的難度相依變更/);
   for(const id of ['regular','unknown'])await roles.getByText(new RegExp(id+'：無已追蹤的難度相依')).click();
   assert.match(await roles.innerText(),/#5170 · normal:6：未接入難度版本相依/);
   assert.match(await roles.innerText(),/#5170 · raid:98:5：確切裝備版本或難度規則待核/);
   assert.equal(await read(),raw);
   await click('確認保存候選快照');
   await page.getByText(/已保存在此瀏覽器/).waitFor();
   assert.equal(await read(),raw);
   const saved=JSON.parse(await read(privateUpdateStorageKey));
   assert.deepEqual(saved.history[0],labelHistory);
   assert.deepEqual(saved.history[1].valueKeys,['difficulty:5']);
   assert.equal(saved.history[1].from,CURRENT_MODEL);assert.equal(saved.history[1].to,changed.id);
   await page.goto(url,{waitUntil:'networkidle'});
   await dummyCompare(page.getByRole('region',{name:'傷害木樁',exact:true}));
   await metrics.first().waitFor();
   assert.deepEqual(await metrics.allTextContents(),live);
   await openDummyManagement(page);
   await profiles.getByText('歷史快照（1）',{exact:true}).click();
   const history=await profiles.innerText();
   assert.ok(history.includes('當時 GS：'+gs.value.toLocaleString('zh-TW')));
   assert.ok(history.includes('原模型：'+dps.modelId+' · '+dps.engine));
   const after=JSON.parse(await read());
   assert.deepEqual(after.characters.profiles[role.id].snapshots,[snapshot]);
   assert.deepEqual(after.owned,data.owned);assert.deepEqual(after.inventoryJournal,data.inventoryJournal);
   assert.deepEqual(errors,[]);
   console.log('PASS saved role version isolation '+width+'px: evidence, exact refs, current and frozen results');
  }finally{await context.close();}
 }
});
