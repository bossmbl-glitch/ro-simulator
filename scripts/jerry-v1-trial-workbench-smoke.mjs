import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {dummyCompare,chooseDummyTrial,openDummyDetails} from './dummy-acceptance-helpers.mjs';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {catalogCardVariants} from '../src/card-ranking.ts';
import {cardOptions} from '../src/card-loadout.ts';

// RC14 layout regression: compare actual data with exact side-specific conditions;
// no role/profile/inventory writes from trial view. All values are synthetic.
await withPreview({},async(browser,base)=>{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   const storageKey='ro-simulator:card-loadout:v1';
   await dummy.waitFor();await page.waitForFunction(k=>!!localStorage.getItem(k),storageKey);
   await page.evaluate(key=>{
    const data=JSON.parse(localStorage.getItem(key));data.draft.job='guillotine_cross';
    data.draft.selected={...data.draft.selected,'accessory-left:0':'4430:0:6'};
    localStorage.setItem(key,JSON.stringify(data));
   },storageKey);
   await page.reload({waitUntil:'networkidle'});
   await dummyCompare(dummy);const before=await page.evaluate(k=>localStorage.getItem(k),storageKey);
   // One canonical option for mixed normal/raid and raid-only cards. Compare
   // every available exact key and its own GS/effects against the real catalog.
   const actualOptions=cardOptions(catalogCardVariants(catalog.cards,catalog.lapRules),catalog.lapRules,'guillotine_cross');
   await dummy.getByRole('tab',{name:'試用卡片',exact:true}).click();
   const cardPicker=dummy.getByRole('combobox',{name:'試用卡片',exact:true});
   const versionPicker=dummy.getByRole('combobox',{name:'試用卡片階級',exact:true});
   for(const id of ['4001','4143','4145'])assert.equal(await cardPicker.locator('option[value="'+id+'"]').count(),0,'Non-damage cards are excluded from damage trials');

   for(const id of [4238,4534]){
    const variants=actualOptions.filter(option=>option.card.id%catalog.lapRules.cardStep===id);
    assert.ok(variants.length>7);
    await dummy.getByRole('searchbox',{name:'搜尋卡片',exact:true}).fill(variants[0].card.name);
    const baseOptions=await cardPicker.locator('option').evaluateAll(nodes=>nodes.map(node=>node.value));
    assert.deepEqual(baseOptions,['',String(id)],'only one base option, no duplicated raid names');
    await cardPicker.selectOption(String(id));
    const displayed=await versionPicker.locator('option').evaluateAll(nodes=>nodes.filter(node=>node.value).map(node=>[node.value,node.textContent]));
    assert.deepEqual(displayed.map(([key])=>key).sort(),variants.map(option=>option.key).sort(),'all exact original keys retained');
    assert.equal(new Set(displayed.map(([key])=>key)).size,displayed.length);
    for(const variant of variants){
     const label=displayed.find(([key])=>key===variant.key)[1];
     assert.ok(label.includes(variant.card.raidVariant?'副本卡':'一般卡'));
     assert.ok(label.includes(variant.version));
     assert.ok(label.includes(variant.gs==null?'GS 待確認':'GS '+variant.gs.toLocaleString('zh-TW')));
    }
    for(const variant of [variants.find(option=>option.card.raidDifficulty===0&&option.plus===0),variants.find(option=>option.card.raidDifficulty===1&&option.plus===0),variants.find(option=>option.card.raidDifficulty===0&&option.plus===1)].filter(Boolean)){
     await versionPicker.selectOption(variant.key);
     assert.equal(await versionPicker.inputValue(),variant.key);
     const preview=dummy.getByRole('region',{name:'試用卡片效果',exact:true});
     for(const line of variant.special)assert.ok((await preview.innerText()).includes(line),'variant-specific effect text must remain exact');
     assert.equal(await dummy.getByRole('combobox',{name:'試用孔位',exact:true}).count()===0||await dummy.getByRole('combobox',{name:'試用孔位',exact:true}).inputValue()==='',true);
    }
    await dummy.getByRole('button',{name:'清除試用',exact:true}).click();
   }
   await chooseDummyTrial(dummy,'4238',{slotId:'accessory-left:1',mode:'insert'});
   const compare=dummy.getByRole('region',{name:'v2 試卡唯讀比較',exact:true});
   await compare.waitFor();
   const currentGroup=compare.getByRole('group',{name:'目前配裝條件',exact:true});
   const candidateGroup=compare.getByRole('group',{name:'試用配裝條件',exact:true});
   const sharedGroup=compare.getByRole('group',{name:'共同戰鬥條件',exact:true});
   await openDummyDetails(compare.getByText('進階：情境與面板資料',{exact:true}));
   assert.equal(await sharedGroup.getByRole('spinbutton').count(),4);
   assert.equal(await currentGroup.getByRole('spinbutton').count(),2);
   assert.equal(await candidateGroup.getByRole('spinbutton').count(),2);
   const calculate=compare.getByRole('button',{name:'開始試算',exact:true});
   const confirm=compare.getByRole('checkbox',{name:'確認兩套配裝的試算條件',exact:true});
   const report=compare.getByRole('region',{name:'v2 試卡比較結果',exact:true});
   assert.equal(await report.count(),0);assert.equal(await calculate.isEnabled(),true);
   await calculate.click();await report.waitFor();
   for(const [label,value] of [
    ['角色固定血量 %','100'],['主目標固定血量 %','100'],['受擊間隔（秒）','0'],['每次受到的傷害','0'],
    ['目前配裝最大 HP','500'],['試用配裝最大 HP','600'],
    ['目前配裝原始裝備與卡片迴避 %','0'],['試用配裝原始裝備與卡片迴避 %','0'],
   ]) await compare.getByLabel(label,{exact:true}).fill(value);
   assert.equal(await calculate.isEnabled(),false);
   await confirm.check();await calculate.click();await report.waitFor();
   const table=report.getByRole('table',{name:'v2 試卡 DPS 差值',exact:true});await table.waitFor();
   const rows=await table.locator('tbody tr').evaluateAll(nodes=>nodes.map(row=>{
    const a=row.querySelector('[data-trial-current-dps]'),b=row.querySelector('[data-trial-candidate-dps]'),d=row.querySelector('[data-trial-dps-delta]');
    return {a:Number(a.dataset.trialCurrentDps),b:Number(b.dataset.trialCandidateDps),delta:Number(d.dataset.trialDpsDelta),
     percent:d.querySelector('[data-trial-dps-percent]')?.dataset.trialDpsPercent,
     currentRect:a.getBoundingClientRect().toJSON(),candidateRect:b.getBoundingClientRect().toJSON()};
   }));
   assert.equal(rows.length,8);
   for(const row of rows){
    assert.ok(Number.isFinite(row.a)&&Number.isFinite(row.b)&&Number.isFinite(row.delta));
    assert.equal(row.delta,row.b-row.a);
    if(row.a>0)assert.equal(Number(row.percent),(row.delta/row.a)*100);else assert.equal(row.percent,undefined);
    assert.ok(row.currentRect.width>0&&row.candidateRect.width>0,'both DPS values visible');
    assert.ok(row.candidateRect.left>=row.currentRect.right-1,'baseline and trial are side-by-side, not overlapping');
   }
   await openDummyDetails(report.getByText('試卡傷害來源（目前／試用）',{exact:true}));
   assert.equal(await report.getByText(/連鎖閃電：未配置／.*正傷害/).count(),2);
   await openDummyDetails(report.getByText(/未建模特效與輔助效果（目前/));
   assert.equal(await report.getByRole('button',{name:/保存/}).count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await sharedGroup.getByLabel('主目標固定血量 %',{exact:true}).fill('90');
   assert.equal(await report.count(),0,'any condition edit invalidates previous result');
   assert.equal(await calculate.isEnabled(),false);
   assert.equal(await confirm.isChecked(),false);
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   await dummy.getByRole('tab',{name:'試用卡片',exact:true}).click();
   assert.equal(await dummy.getByRole('combobox',{name:'試用卡片',exact:true}).inputValue(),'');
   assert.equal(await report.count(),0);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),before);
   assert.deepEqual(errors,[]);
   console.log('PASS trial workbench '+width+'px: default encounter plus eight optional calibration fields, actual paired damage, exact delta/percent, no overlap/overflow, stale result cleared/no writes');
  }finally{await context.close();}
 }
});
