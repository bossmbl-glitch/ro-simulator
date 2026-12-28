import {wrapDummyV2} from '../src/historical-dps.ts';
import {captureDummyV2} from '../src/dummy-v2-adapter.ts';
import {dummyV2Sources} from '../src/dummy-v2-report.ts';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const bag=await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned);
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('100');
   const saveDps=dummy.getByRole('button',{name:'保存本次木樁至角色歷史',exact:true});
   assert.equal(await saveDps.isEnabled(),false);
   const profiles=page.locator('.simulation-profiles');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('木樁歷史測試');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   assert.equal(await saveDps.isEnabled(),true);
   await saveDps.click();
   await dummy.getByText(/上次木樁結果與場景已保存/).waitFor();
   const snapshots=()=>page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1'));return d.characters.profiles[d.characters.activeId].snapshots;});
   const frozen=(await snapshots())[0].result.dps;
   assert.equal(frozen.status,'recorded-model');assert.equal(frozen.basis,'measured-input-estimate');
   assert.equal(frozen.measuredCrit,100);assert.equal(frozen.jerry.inputs.duration,30);assert.equal(frozen.jerry.hits.length,4);
   assert.ok(frozen.jerry.allDps>0&&frozen.jerry.primaryDps<=frozen.jerry.allDps);
   const trial=dummy.getByRole('combobox',{name:'試用未裝備卡片',exact:true});await trial.selectOption({index:1});
   assert.equal(await saveDps.isEnabled(),false);await trial.selectOption('');
   assert.equal(await saveDps.isEnabled(),true);
   assert.equal((await snapshots()).length,1);

   const amounts=()=>dummy.locator('[data-damage]').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('data-damage'))));
   const all=await amounts();assert.ok(all.length>=2&&all.every(n=>Number.isFinite(n)&&n>0));
   await dummy.getByText('查看試算依據',{exact:true}).click();assert.deepEqual(await amounts(),all);
   await dummy.getByRole('combobox',{name:/^排名依據/}).selectOption('primary');
   const primary=await amounts();assert.ok(primary.every((n,i)=>n>0&&n<=all[i]));
   await dummy.getByRole('combobox',{name:/^排名依據/}).selectOption('all');assert.deepEqual(await amounts(),all);
   await dummy.getByLabel('測試時間（秒）',{exact:true}).fill('1');assert.notDeepEqual(await amounts(),all);
   assert.deepEqual((await snapshots())[0].result.dps,frozen);
   await profiles.getByRole('button',{name:'保存角色快照',exact:true}).click();
   const ordinary=(await snapshots())[1].result.dps;
   assert.equal(ordinary.status,'not-recorded','ordinary GS snapshot must not reuse stale DPS');

   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned),bag);
   assert.doesNotMatch(await dummy.innerText(),/HANS|漢斯/);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   // Exercise the real reader in this isolated context only. Keep the v1 and GS snapshots.
   const first=(await snapshots())[0];
   const scene={modelId:first.rulesVersionId,job:first.draft.job,skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,
    trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:[],duration:1,gap:2,targetCount:1,targetsHit:1,
    radius:1,hurtGap:0,crit:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,
    incomingDamage:0,playerHp:80,primaryHp:90,primaryBoss:false,playerMaxHp:100,rawGearCardFlee:0,
    catalogIds:[],abilities:[],direct:{basis:'measured-input-estimate',measuredCrit:246,overflow:0}};
   const pair=captureDummyV2({dummySources:dummyV2Sources,simulateTrainingDummy(s){
    const report=Object.fromEntries(dummyV2Sources.map(k=>[k,{damage:0,primary:0,hits:0,activations:0}]));
    const damage=s.direct(0,false);
    report.direct={damage,primary:damage,hits:1,activations:1};return report;
   }},scene,{trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'80',primaryHp:'90',measured:'246',jerrySignature:'1'});
   const draft={...first.draft,selected:{}};
   const dps=wrapDummyV2(pair,scene.modelId,draft,10000);
   const key='ro-simulator:card-loadout:v1';
   await page.evaluate(({key,snapshot})=>{
    const d=JSON.parse(localStorage.getItem(key));
    d.characters.profiles[d.characters.activeId].snapshots.push(snapshot);
    localStorage.setItem(key,JSON.stringify(d));
   },{key,snapshot:{...first,id:'synthetic-v2',draft,result:{...first.result,dps}}});
   await page.reload({waitUntil:'networkidle'});
   await profiles.getByText('歷史快照（3）',{exact:true}).click();
   const row=profiles.locator('li').filter({hasText:'rolling-cutter-dummy-v2'}).first();
   await row.getByText('查看凍結的木樁場景與每目標輸入',{exact:true}).click();
   await row.getByText(/手填實測單次暴擊：246/).waitFor();
   await row.getByText(/查看 41 個來源/).click();
   await row.getByText('迴旋斬：123／123',{exact:true}).waitFor();
   await row.getByText('燃燒・地獄火柱：0／0',{exact:true}).waitFor();
   assert.deepEqual((await snapshots()).map(s=>s.result.dps),[frozen,ordinary,dps]);
   assert.equal((await snapshots())[1].result.dps.status,'not-recorded');
   assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).owned,key),bag);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   const corrupt=await page.evaluate(k=>{
    const d=JSON.parse(localStorage.getItem(k));
    delete d.characters.profiles[d.characters.activeId].snapshots[2].result.dps.pair.reference.report.pillarBurn;
    const raw=JSON.stringify(d);localStorage.setItem(k,raw);return raw;
   },key);
   await page.reload({waitUntil:'networkidle'});
   await page.getByText(/角色資料損毀，已停止自動儲存/).first().waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),corrupt);
   assert.deepEqual(errors,[]);
   console.log('PASS dummy '+width+'px: measured input, detail/ranking stability, scenario invalidation, unchanged bag');
  }finally{await context.close();}
 }
});
