import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {createCareer,encodeCareer} from '../src/talents.ts';
import talents from '../public/data/talents.json' with {type:'json'};
const job=talents.jobs.find(j=>j.job==='guillotine_cross');
const build=Object.fromEntries(job.branches[0].talents.filter(n=>!n.path||['s1a','s2a'].includes(n.path)).map(n=>[n.id,n.maxRank]));
delete build['guillotine_cross.0.s1af'];
const packed=encodeCareer(talents,createCareer(talents,job,build));
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await page.locator('.simulation-profiles').waitFor();
   await page.evaluate(packed=>{
    const key='ro-simulator:card-loadout:v1',value=JSON.parse(localStorage.getItem(key));
    value.draft.job='guillotine_cross';value.draft.talentBuilds={guillotine_cross:packed};
    value.draft.gearLoadout={main:{itemId:1104,version:'normal:1',quality:2,refine:0,stars:0,affixes:[]}};
    value.draft.selected={'shoes:0':'4441:0:1'};
    localStorage.setItem(key,JSON.stringify(value));
   },packed);
   await page.reload({waitUntil:'networkidle'});
   await page.getByRole('button',{name:'角色狀態',exact:true}).click();
   const region=page.getByRole('region',{name:'技能傷害（天賦、裝備詞綴）',exact:true});
   await region.waitFor();
   assert.match(await region.innerText(),/十字撕裂斬.*30%/s);
   const attack=page.getByRole('region',{name:'攻擊',exact:true});
   const conditionalCard=attack.locator('li').filter({hasText:'低 HP 特殊卡片（模型參考）'});
   assert.match(await conditionalCard.innerText(),/20%/);
   assert.match(await conditionalCard.innerText(),/不含固定增傷/);
   const conditions=page.getByText(/查看 \d+ 項效果/);
   await conditions.click();
   assert.match(await page.locator('.loadout-conditional-effects').innerText(),/彈射到附近另一名敵人.*未計入固定傷害加成/);
   const defense=page.getByRole('region',{name:'防禦',exact:true});
   const flee=defense.locator('li').filter({has:page.getByText('閃避',{exact:true})});await flee.locator('summary').click();
   assert.match(await flee.innerText(),/天賦.*5%/s);
   const doubleCast=attack.locator('li').filter({has:page.getByText('雙重施放',{exact:true})});await doubleCast.locator('summary').click();
   assert.match(await doubleCast.innerText(),/天賦.*7\.5%/s);
   assert.deepEqual(errors,[]);
   console.log('角色數值與條件來源 UI '+width+' PASS');
  }finally{await context.close();}
 }
});
