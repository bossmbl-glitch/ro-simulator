import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openV2Fields} from './dummy-acceptance-helpers.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));const storage='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!localStorage.getItem(k),storage);
   await page.evaluate(k=>{const data=JSON.parse(localStorage.getItem(k));data.draft.job='guillotine_cross';data.draft.selected={'accessory-left:0':'4238:0:6','armor:0':'4363:0:6'};localStorage.setItem(k,JSON.stringify(data));},storage);
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();
   for(const [label,value] of [['測試時間（秒）','5'],['每波命中間隔（秒）','1'],['目標總數','3'],['每波命中幾隻','1'],['實測單次暴擊（選填）','100']])await dummy.getByLabel(label,{exact:true}).fill(value);
   await openV2Fields(preview);
   for(const [label,value] of [['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']])await preview.getByLabel(label,{exact:true}).fill(value);
   await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();
   await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
   const report=preview.getByRole('region',{name:'完整模型戰報',exact:true}),table=report.getByRole('table',{name:'傷害來源排名',exact:true});
   await table.waitFor();const frozen=await report.innerText(),initial=await page.evaluate(k=>localStorage.getItem(k),storage);
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   await dummy.getByText('額外效果試算（進階）',{exact:true}).click();
   const entry=dummy.locator('[data-independent-addition-panel]');await entry.locator('summary').first().click();
   const panel=entry.getByRole('region',{name:'獨立追加傷害小計',exact:true});
   const select=(label,value)=>panel.getByLabel(label,{exact:true}).selectOption(value);
   const fill=(label,value)=>panel.getByLabel(label,{exact:true}).fill(value);
   const add=()=>panel.getByRole('button',{name:'加入明示事件',exact:true}).click();
   const calculate=panel.getByRole('button',{name:'計算獨立追加傷害小計',exact:true});
   const confirm=panel.getByRole('checkbox',{name:/確認這是隔離情境/});
   const result=panel.getByRole('region',{name:'獨立追加結果',exact:true});
   assert.match(await panel.innerText(),/不是目前整套配裝/);assert.match(await panel.innerText(),/另有.*張其他/);
   assert.equal(await calculate.isEnabled(),false);
   for(const id of [4144,4318,4994,4372]){const label='隔離卡片 '+id;assert.equal(await panel.getByLabel(label,{exact:true}).inputValue(),'');await select(label,id+':0:1');}
   await fill('隔離測試時間（秒）','10');await fill('共用效果前平均命中（傷害）','100');
   async function common(kind,time){
    await select('事件類型',kind);await fill('事件時點（秒）',time);await select('確認明示來源事件','yes');
    await select('完整候選目標清單','single');await fill('候選目標 ID','live-a');await select('候選目標種類','normal');
    await fill('效果中心距離（公尺）','1');await select('候選目標當下存活','yes');await select('確認這是完整候選清單','yes');
   }
   async function kill(time,id,frozen,roll){
    await common('kill',time);await fill('被擊殺目標 ID',id);await select('被擊殺目標種類','normal');await select('確認普通來源擊殺（非連鎖）','yes');await select('死亡前是否冰凍',frozen);
    if(roll!==null)await fill('爆竹機率擲值（0 至小於 1）',roll);
   }
   assert.equal(await panel.locator('[data-independent-mode]').getAttribute('data-independent-mode'),'v2');
   assert.match(await panel.innerText(),/HP 嚴格低於 50%.*冷卻 25 秒/s);
   await kill('1','dead-a','yes','.9');await add();
   await kill('2','dead-b','no','0');await add();
   await common('revive','3');await select('確認為首次復活','yes');await add();
   assert.equal(await confirm.isEnabled(),false);
   assert.match(await panel.innerText(),/至少須加入一筆明示血量判定/);
   async function health(time){
    await common('health-check',time);
    await fill('最大 HP','1000');
    await select('確認效果中心為角色自身','yes');
    await select('確認大水以共用平均命中作獨立追加試算（非主傷害替代）','yes');
    await select('確認當下無未解析的護盾／免疫或其他保護競合','yes');
   }
   await health('7');await add();assert.match(await panel.getByRole('alert').innerText(),/當下 HP/);
   await fill('判定當下 HP','490');await add();assert.match(await panel.getByRole('alert').innerText(),/冷卻/);
   await select('4372 觸發前冷卻已就緒','yes');
   await select('確認當下無未解析的護盾／免疫或其他保護競合','no');await add();assert.match(await panel.getByRole('alert').innerText(),/競合/);
   assert.equal(await result.count(),0);assert.equal(await calculate.isEnabled(),false);
   await select('確認當下無未解析的護盾／免疫或其他保護競合','yes');await add();
   await confirm.check();await calculate.click();await result.waitFor();
   assert.equal(await result.getAttribute('data-independent-result-schema'),'jerry-independent-additions-v2');
   assert.equal(await result.locator('[data-independent-subtotal]').innerText(),'1,513');
   assert.match(await result.innerText(),/4372.*100 × 2 = 200/s);
   await result.getByText(/未計入的條件／非傷害列/).click();
   assert.match(await result.innerText(),/4372.*護盾容量（非傷害，未推算吸收）/s);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   // Distinct time but overlapping protection: reject independently of target.
   await panel.getByRole('button',{name:'移除最後事件',exact:true}).click();
   await health('4');await fill('判定當下 HP','490');await select('4372 觸發前冷卻已就緒','yes');await add();
   await confirm.check();await calculate.click();await result.waitFor();
   assert.match(await result.innerText(),/拒絕整批小計.*保護先後未知/s);assert.equal(await result.locator('[data-independent-subtotal]').count(),0);
   await select('隔離卡片 4372','4372:0:6');assert.equal(await result.count(),0);assert.equal(await panel.getByText('已明示事件（4）',{exact:true}).count(),0);assert.equal(await calculate.isEnabled(),false);
   await select('隔離卡片 4372','');assert.equal(await panel.locator('[data-independent-mode]').getAttribute('data-independent-mode'),'v1');
   assert.equal(await panel.getByLabel('事件類型',{exact:true}).locator('option[value="health-check"]').count(),0);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),storage),initial);
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   assert.equal(await report.innerText(),frozen);assert.equal(await page.evaluate(k=>localStorage.getItem(k),storage),initial);
   assert.deepEqual(errors,[]);console.log('PASS independent addition v2',width,'px, 1513, missing HP/ready/protection, overlapping protection, exact config reset to v1, V2 and storage unchanged');
  }finally{await context.close()}
 }
});
