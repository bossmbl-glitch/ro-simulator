import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
// All accounts and Drive operations are intercepted. No real Google/session/data.
const key='ro-simulator:card-loadout:v1',token='synthetic-stale-save-token';
const defer=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve};};
const gate=()=>({started:defer(),released:defer()});
await withPreview({},async(browser,base)=>{
 const site=new URL('?page=card-loadout&lap=6',base).href;
 async function fixture(){
  const context=await browser.newContext({viewport:{width:390,height:900}});
  const files=[],posts=[],errors=[];let heldList=null,heldWrite=null,malformedPost=false,malformedList=false;
  await context.route('https://accounts.google.com/**',route=>{
   if(route.request().url()!=='https://accounts.google.com/gsi/client')return route.abort();
   return route.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{initTokenClient(c){
    if(c.scope!=='https://www.googleapis.com/auth/drive.appdata'||c.include_granted_scopes!==false)throw Error('Unexpected OAuth scope');
    return {requestAccessToken(){queueMicrotask(()=>c.callback({access_token:'${token}',expires_in:3600}));}};}}}};`});
  });
  await context.route('https://www.googleapis.com/**',async route=>{
   const req=route.request(),url=new URL(req.url());assert.equal(await req.headerValue('authorization'),'Bearer '+token);
   if(req.method()==='POST'){
    assert.equal(url.pathname,'/upload/drive/v3/files');assert.equal(url.searchParams.get('uploadType'),'multipart');
    const boundary=(await req.headerValue('content-type')).split('boundary=')[1];
    const parts=req.postData().split('--'+boundary).slice(1,-1),meta=JSON.parse(parts[0].split('\r\n\r\n')[1]),backup=JSON.parse(parts[1].split('\r\n\r\n')[1]);
    assert.deepEqual(meta.parents,['appDataFolder']);assert.equal(backup.format,'ro-card-loadout-v1');
    posts.push(backup);
    if(heldWrite){const hold=heldWrite;heldWrite=null;hold.started.resolve();await hold.released.promise;}
    const metadata={id:String(files.length+1),createdTime:new Date(Date.UTC(2026,11,29,0,files.length)).toISOString()};
    files.unshift({metadata,backup});
    return route.fulfill({json:malformedPost?{}:metadata});
   }
   if(url.pathname==='/drive/v3/files'){
    assert.equal(url.searchParams.get('spaces'),'appDataFolder');
    if(heldList){const hold=heldList;heldList=null;hold.started.resolve();await hold.released.promise;}
    return route.fulfill({json:{files:malformedList?[{id:'malformed',createdTime:'not-date'}]:files.map(f=>f.metadata)}});
   }
   assert.equal(url.searchParams.get('alt'),'media');
   const item=files.find(f=>f.metadata.id===url.pathname.split('/').at(-1));assert.ok(item);
   return route.fulfill({json:item.backup});
  });
  async function page(){const p=await context.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));await p.goto(site,{waitUntil:'networkidle'});await p.locator('.simulation-profiles').waitFor();return p;}
  const a=await page(),cloud=a.getByText('Google Drive 雲端存檔',{exact:true}).locator('..');
  const state=()=>a.evaluate(k=>localStorage.getItem(k),key);
  const status=cloud.getByRole('status');
  const save=cloud.getByRole('button',{name:'儲存到 Google Drive',exact:true});
  const open=async()=>{await cloud.locator('summary').click();await cloud.getByRole('button',{name:'使用 Google 登入',exact:true}).click();await status.waitFor();await cloud.getByRole('status').filter({hasText:/這個 Google 帳號還沒有配裝存檔|已找到雲端存檔|無法讀取 Google Drive/}).waitFor();};
  const addRole=async(b,name)=>{const profiles=b.locator('.simulation-profiles');await profiles.getByLabel('角色名稱',{exact:true}).fill(name);await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();await b.waitForFunction(({key,name})=>Object.values(JSON.parse(localStorage.getItem(key)).characters.profiles).some(p=>p.name===name),{key,name});};
  const stale=()=>a.getByText(/其他分頁的配裝或庫存已更新，本頁未保存/).first().waitFor();
  const waitIdle=async()=>{await a.waitForFunction(()=>!Array.from(document.querySelectorAll('.loadout-drive-actions [role=status]')).some(e=>e.textContent.includes('正在處理 Google Drive 存檔')));};
  return {context,a,page,cloud,status,save,open,addRole,stale,waitIdle,state,posts,files,errors,
   holdList(g){heldList=g},holdWrite(g){heldWrite=g},badPost(){malformedPost=true},badList(){malformedList=true}};
 }
 const runs=[];
 try{
  const staleTab=await fixture();runs.push(staleTab);await staleTab.open();
  const other=await staleTab.page();await staleTab.addRole(other,'另一分頁新角色');await staleTab.stale();const original=await staleTab.state();
  await staleTab.save.click();await staleTab.waitIdle();
  assert.equal(staleTab.posts.length,0,'stale tab must not append an obsolete cloud head after another tab commits');
  assert.match(await staleTab.status.innerText(),/未上傳/);assert.equal(await staleTab.state(),original);
  const pending=await fixture();runs.push(pending);await pending.open();
  const other2=await pending.page(),hold=gate();pending.holdList(hold);await pending.save.click();await hold.started.promise;
  await pending.addRole(other2,'核對雲端期間新角色');await pending.stale();const during=await pending.state();hold.released.resolve();
  await pending.waitIdle();assert.equal(pending.posts.length,0,'cross-tab change while checking cloud head must prevent POST');
  assert.match(await pending.status.innerText(),/未上傳/);assert.equal(await pending.state(),during);
  const inFlight=await fixture();runs.push(inFlight);await inFlight.open();
  const other3=await inFlight.page(),upload=gate();inFlight.holdWrite(upload);await inFlight.save.click();await upload.started.promise;
  await inFlight.addRole(other3,'實際上傳期間新角色');await inFlight.stale();const committed=await inFlight.state();upload.released.resolve();
  await inFlight.waitIdle();assert.equal(inFlight.files.length,1);
  assert.match(await inFlight.status.innerText(),/先前快照.*已儲存.*其他分頁.*尚未同步/s);assert.equal(await inFlight.state(),committed);
  const bad=await fixture();runs.push(bad);await bad.open();bad.badPost();const beforeBad=await bad.state();await bad.save.click();await bad.waitIdle();
  assert.equal(bad.posts.length,1);assert.equal(bad.files.length,1);
  assert.match(await bad.status.innerText(),/未能核對新備份身分/);assert.doesNotMatch(await bad.status.innerText(),/已儲存到 Google Drive/);
  assert.equal(await bad.state(),beforeBad);
  await bad.save.click();await bad.waitIdle();assert.equal(bad.posts.length,1,'unknown successful response must not silently duplicate remote backup');
  assert.match(await bad.status.innerText(),/雲端最新備份已變更/);
  await bad.addRole(bad.a,'確認取消雲端載入的本機角色');const beforeCancel=await bad.state();
  bad.a.once('dialog',dialog=>dialog.dismiss());await bad.cloud.getByRole('button',{name:'載入雲端存檔',exact:true}).click();await bad.waitIdle();
  assert.match(await bad.status.innerText(),/未套用.*原存檔未覆蓋/s);assert.equal(await bad.state(),beforeCancel);
  const corrupt=await fixture();runs.push(corrupt);
  const brokenRaw=await corrupt.a.evaluate(k=>{const data=JSON.parse(localStorage.getItem(k));data.characters={activeId:'missing',profiles:{}};const raw=JSON.stringify(data);localStorage.setItem(k,raw);return raw;},key);await corrupt.a.reload({waitUntil:'networkidle'});await corrupt.open();
  await corrupt.save.click();await corrupt.waitIdle();
  assert.match(await corrupt.status.innerText(),/原始存檔.*未上傳/);assert.equal(corrupt.posts.length,0);assert.equal(await corrupt.state(),brokenRaw);

  const malformed=await fixture();runs.push(malformed);malformed.badList();const beforeList=await malformed.state();await malformed.open();
  assert.match(await malformed.status.innerText(),/無法讀取 Google Drive 存檔列表/);assert.equal(await malformed.save.count(),0);assert.equal(malformed.posts.length,0);
  assert.equal(await malformed.state(),beforeList);
  for(const f of runs){assert.deepEqual(f.errors,[]);assert.equal(await f.a.evaluate(t=>Object.values(localStorage).some(v=>v.includes(t)),token),false);}
  console.log('PASS mock Drive stale before/during head check, prior frozen write feedback, malformed success/list, original local state and memory-only token');
 }finally{for(const f of runs)await f.context.close();}
});
