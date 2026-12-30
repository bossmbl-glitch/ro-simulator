import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {createSimulationWorkspace,saveSimulationProfile} from '../src/simulation-workspace.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
import {returnToDummy} from './dummy-role-navigation.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';
const key='ro-simulator:card-loadout:v1';
await withPreview({args:['--no-sandbox','--disable-dev-shm-usage']},async(browser,base)=>{
 for(const width of [390,1280]){
  const c=await browser.newContext({viewport:{width,height:900}}),p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await p.waitForFunction(k=>!!localStorage.getItem(k),key);
   const raw=()=>p.evaluate(k=>localStorage.getItem(k),key);
   const selected={'armor:0':'4220:0:6','armor:1':'4392:0:6','head-mid:0':'300272:0:6','accessory-left:0':'4331:0:6','accessory-right:0':'4590:0:6','main:0':'4669:0:6','main:1':'4592:0:6','head-top:0':'4354:0:6','garment:0':'4591:0:6','shoes:0':'27209:0:6'};
   const seed=JSON.parse(await raw()),role={...seed.draft,job:'guillotine_cross',selected};
   const characters=saveSimulationProfile(createSimulationWorkspace(),'fixture-set-scope','Synthetic set scope',CURRENT_MODEL,role);
   await p.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,{...seed,draft:role,characters}]);
   await p.reload({waitUntil:'networkidle'});
   const d=p.getByRole('region',{name:'傷害木樁',exact:true});if(!await d.isVisible())await returnToDummy(p);await d.waitFor();
   const before=await raw();
   await d.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const e=d.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});
   await e.getByRole('button',{name:'套裝特效',exact:true}).click();
   for(const [id,scope,word] of [['S9','survival','不是額外攻擊'],['S2','modifier','尚未計入本場'],['S11','event-damage','不能顯示為零'],['S16','utility','不獨立計為傷害']]){
    const s=e.locator('[data-set-id="'+id+'"]');await openDummyDetails(s.locator('summary').first());
    const result=s.locator('[data-set-player-result]');await result.waitFor();
    assert.equal(await result.locator('[data-set-result-scope]').getAttribute('data-set-result-scope'),scope,id);
    assert.match(await result.innerText(),new RegExp(word),id);assert.doesNotMatch(await result.innerText(),/觸發次數|傷害總計|—/);
   }
   const inactive=e.locator('[data-set-id="S1"]');await openDummyDetails(inactive.locator('summary').first());assert.match(await inactive.locator('[data-set-player-result]').innerText(),/尚未達成套裝門檻/);
   assert.equal(await raw(),before);assert.deepEqual(errors,[]);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS four set effect purposes, inactive tier, save unchanged '+width+'px');
  }finally{await c.close();}
 }
});
