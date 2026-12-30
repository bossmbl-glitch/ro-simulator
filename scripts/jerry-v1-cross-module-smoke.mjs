import {openDummyManagement} from './dummy-role-navigation.mjs';
import {dummyCompare} from './dummy-acceptance-helpers.mjs';
import {withPreview} from './preview-browser.mjs';
import assert from 'node:assert/strict';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280,320]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 try{
  page.setDefaultTimeout(15000);
  // Synthetic stored inputs in a fresh context. All expectations below compare model outputs.
  const key='ro-simulator:card-loadout:v1',card='4678:0:6';
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const tab=name=>page.getByRole('group',{name:'配裝分頁'}).getByRole('button',{name,exact:true}).click();
  await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
  // Network idle can precede the editor's first persisted v1 snapshot.
  await page.waitForFunction(k=>{
   const data=JSON.parse(localStorage.getItem(k));
   return typeof data?.draft?.job==='string'&&Array.isArray(data.saves)&&data.saves.length===4&&
    !!data.owned&&typeof data.owned==='object'&&!Array.isArray(data.owned);
  },key);
  await page.evaluate(k=>{
   const data=JSON.parse(localStorage.getItem(k));
   data.owned={'4678:0:6':23,'4678:0:5':2};delete data.inventoryJournal;
   const gear=bonus=>({itemId:1104,version:'normal:1',quality:2,refine:0,stars:0,affixes:[],skillDamage:{id:'rolling_cutter',bonus}});
   const plan=bonus=>({off:'shield',selected:{},extra:{},locked:{},gearLoadout:{main:gear(bonus)}});
   Object.assign(data.draft,plan(7),{job:'guillotine_cross',weaponPlans:{active:0,stored:[null,plan(7),plan(25),null]}});
   localStorage.setItem(k,JSON.stringify(data));
  },key);
  await page.reload({waitUntil:'networkidle'});
  await openDummyManagement(page);
  const profiles=page.locator('.simulation-profiles');
  await profiles.getByLabel('角色名稱',{exact:true}).fill('跨模組合成角色');
  await click('新增模擬角色');
  await tab('天賦樹');
  async function learn(id){
   const node=page.locator('[data-talent="guillotine_cross.0.'+id+'"]');
   await node.click();
   if((await node.locator('.tg-rank').innerText()).startsWith('0/'))await click('加一點');
   assert.doesNotMatch(await node.locator('.tg-rank').innerText(),/^0\//);
  }
  await learn('s1');await learn('p0');
  await tab('角色狀態');await page.getByText('進階設定',{exact:true}).click();
  const gs=page.getByLabel('主手武器 最終 GS',{exact:true});
  await gs.fill('1234');await tab('裝備插卡');
  await page.getByRole('button',{name:/^披肩 第 1 孔/}).click();
  const picker=page.getByRole('dialog');
  await picker.getByRole('group',{name:'換卡來源'}).getByRole('button',{name:'我的庫存',exact:true}).click();
  await picker.getByRole('button',{name:/傘蜥王卡片/}).first().click();
  await picker.locator('button.loadout-version').filter({hasText:'六周目'}).click();
  await picker.getByRole('button',{name:'確認插卡',exact:true}).click();
  await page.keyboard.press('Escape');await picker.waitFor({state:'hidden'});
  const afterEquip=await read();
  const talent=afterEquip.draft.talentBuilds.guillotine_cross;
  assert.ok(talent);
  assert.equal(afterEquip.draft.selected['garment:0'],card);
  assert.equal(afterEquip.draft.gearLoadout.main.actualGs.final,1234);
  assert.equal(await page.locator('.loadout-hole.filled').getAttribute('title'),'傘蜥王・改⁵卡片');
  const bag={'4678:0:6':23,'4678:0:5':2};
  assert.deepEqual(afterEquip.owned,bag);
  await click('我的庫存');
  for(const [id,count,installed] of [[card,23,1],['4678:0:5',2,0]]){
   const inventoryRow=page.locator('tr[data-inventory-key="'+id+'"]');
   assert.equal(Number(await inventoryRow.getAttribute('data-inventory-holding')),count);
   assert.equal(Number(await inventoryRow.getAttribute('data-inventory-demand')),installed);
   assert.equal(Number(await inventoryRow.getAttribute('data-inventory-shortage')),Math.max(0,installed-count));
  }
  await click('返回模擬插卡');
  await tab('角色狀態');
  const panel=page.locator('.loadout-status-column');
  const verifySkill=async bonus=>{
   assert.match(await panel.getByRole('region',{name:'技能傷害（天賦、裝備詞綴）'}).innerText(),new RegExp('迴旋斬\\s*'+bonus+'%'));
   // Weapon fixed +1% and learned Katar Spin rank1 +2%.
   assert.match(await panel.innerText(),/範圍\s*3\.0%/);
  };
  await verifySkill(7);
  assert.match(await panel.innerText(),/最終 GS\s*1／10 件\s*1,234/);
  await tab('手動配裝');
  const total=Number((await page.locator('.loadout-gear-total strong').innerText()).replaceAll(',',''));
  assert.ok(total>1234);
  await click('升階目標');
  const asc=page.getByRole('dialog',{name:'升階目標'});
  const row=asc.locator('.loadout-ascension-row');
  assert.match(await row.innerText(),/傘蜥王卡片/);
  assert.match(await row.locator('.loadout-ascension-current').innerText(),/改⁵\s*×1/);
  assert.match(await row.innerText(),/庫存 23 張/);
  const results=asc.getByLabel('升階結果').locator('dd');
  assert.equal(await results.first().innerText(),'—');
  await asc.getByLabel('目前總 GS',{exact:true}).fill(String(total));
  const projected=async()=>Number((await results.first().innerText()).replaceAll(',',''));
  const delta=Number((await results.nth(1).innerText()).replaceAll(',',''));
  assert.ok(delta>0);assert.equal(await projected(),total+delta);
  await asc.getByRole('combobox',{name:'預設目標等級'}).selectOption('0');
  assert.equal(await projected(),total);
  assert.ok((await asc.innerText()).includes('升階後卡片 GS '+(total-1234)));
  await page.keyboard.press('Escape');
  // Complete schemes no longer share card/attributes/talents. Explicitly copy the verified setup to alternatives.
  for(const i of ['1','2']){
   page.once('dialog',dialog=>dialog.accept());await page.getByLabel('複製方案至').selectOption(i);
  }
  await page.evaluate(key=>{
   const x=JSON.parse(localStorage.getItem(key));x.draft.weaponPlans.stored[2].gearLoadout.main.skillDamage.bonus=25;localStorage.setItem(key,JSON.stringify(x));
  },key);
  await page.reload({waitUntil:'networkidle'});
  await tab('傷害木樁');
  const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummyCompare(dummy);
  await dummy.getByLabel('每波命中間隔（秒）',{exact:true}).fill('1');
  await dummy.getByText('四武器方案比較（同場景）',{exact:true}).click();
  await click('比較四個武器方案');
  const table=dummy.getByRole('table',{name:'武器方案 DPS'});
  await table.waitFor();
  const values=await table.locator('tbody td').allTextContents();
  assert.deepEqual(values.slice(0,4),values.slice(4,8));
  assert.notDeepEqual(values.slice(0,4),values.slice(8,12));
  assert.equal(values.length,16);
  const verifyDps=async offset=>{
   const all=await dummy.locator('.dummy-metrics').filter({hasText:/^全場 DPS　/}).innerText();
   const primary=await dummy.locator('.dummy-metrics').filter({hasText:/^主目標 DPS　/}).innerText();
   assert.equal(all,'全場 DPS　'+values[offset]+' → '+values[offset+2]);
   assert.equal(primary,'主目標 DPS　'+values[offset+1]+' → '+values[offset+3]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+width);
  };
  await verifyDps(0);
  const snapshots=async()=>{const {characters:c}=await read();return c.profiles[c.activeId].snapshots;};
  await click('保存本次木樁至角色歷史');
  const [saved]=await snapshots();
  assert.equal(saved.result.gs.value,total);
  assert.equal(saved.result.gs.knownCards,1);
  assert.equal(saved.draft.selected['garment:0'],card);
  assert.equal(saved.draft.talentBuilds.guillotine_cross,talent);
  assert.equal(saved.draft.gearLoadout.main.itemId,1104);
  const dps=saved.result.dps;
  assert.equal(dps.engine,'rolling-cutter-dummy-v1');
  assert.equal(dps.modelId,saved.rulesVersionId);
  assert.equal(dps.basis,'model-input-estimate');
  assert.equal(dps.skillBonus,7);
  for(const model of ['jerry','reference']){
   assert.equal(dps[model].inputs.gap,1);
   assert.deepEqual(dps[model].inputs.abilities.map(a=>a.effect),['ambush']);
  }
  await tab('手動配裝');await click('武器方案 3');
  await tab('角色狀態');await verifySkill(25);
  await tab('傷害木樁');
  // A new scheme mounts the default single-model workspace; compare is explicit.
  await dummyCompare(dummy);
  await dummy.getByLabel('每波命中間隔（秒）',{exact:true}).fill('1');
  assert.equal(await table.count(),0);
  await verifyDps(8);
  await click('保存本次木樁至角色歷史');
  const second=(await snapshots())[1].result.dps;
  assert.equal(second.skillBonus,25);
  for(const model of ['jerry','reference']){
   // Only the synthetic weapon skill affix changed, not the resolved encounter or card.
   assert.deepEqual(second[model].inputs,dps[model].inputs);
   assert.notEqual(second[model].allDps,dps[model].allDps);
   assert.notEqual(second[model].primaryDps,dps[model].primaryDps);
  }
  // Full snapshot tools are reached from the compact wood-dummy role header.
  await openDummyManagement(page);
  await click('保存角色快照');
  const history=await snapshots();
  assert.equal(history.length,3);
  assert.deepEqual(history[0],saved);
  assert.equal(history[2].result.dps.status,'not-recorded');
  assert.equal(history[1].draft.weaponPlans.active,2);
  assert.equal(history[1].draft.selected['garment:0'],card);
  assert.equal(history[1].draft.talentBuilds.guillotine_cross,talent);
  await page.reload({waitUntil:'networkidle'});
  await openDummyManagement(page);
  await profiles.getByText('歷史快照（3）',{exact:true}).click();
  assert.ok((await profiles.innerText()).includes('當時 GS：'+total.toLocaleString('zh-TW')+'（已知小計'));
  const display=n=>n.toLocaleString('zh-TW',{maximumFractionDigits:2});
  const text=await profiles.innerText();
  assert.ok(text.includes('原模型：'+dps.modelId+' · '+dps.engine));
  for(const [label,field] of [['全場','allDps'],['主目標','primaryDps']]){
   assert.ok(text.includes(label+' DPS：Jerry 舊版 '+display(dps.jerry[field])+'／參考新版 '+display(dps.reference[field])));
  }
  assert.deepEqual(await snapshots(),history);
  const final=await read();
  assert.deepEqual(final.owned,bag);
  assert.deepEqual(final.inventoryJournal,afterEquip.inventoryJournal);
  assert.deepEqual(errors,[]);
  console.log('PASS cross module',width,'px, exact card, talent, manual GS, ascension, plans and frozen history');
 }finally{await context.close();}
 }
});
