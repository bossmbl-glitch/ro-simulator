import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {preview} from 'vite';

// Build with a dummy VITE_GOOGLE_DRIVE_CLIENT_ID before running this check.
// The test intercepts the OAuth script and Drive API. It never signs in to a real account.
const dist=resolve(process.argv[2] ?? 'dist');
const server=await preview({configFile:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || '/usr/bin/chromium'});
const site=new URL('?page=card-loadout&lap=6',server.resolvedUrls.local[0]).href;
const token='mock-drive-token';
const storageKey='ro-simulator:card-loadout:v1';
const rows=[];
let expired=false;
async function device(){
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.route('https://accounts.google.com/gsi/client',route=>route.fulfill({
  contentType:'text/javascript',
  body:`window.google={accounts:{oauth2:{initTokenClient(config){
   if(config.scope!=='https://www.googleapis.com/auth/drive.appdata'||config.include_granted_scopes!==false)throw Error('Unexpected scope');
   return {requestAccessToken(){queueMicrotask(()=>config.callback({access_token:'${token}',expires_in:3600}));}};
  }}}};`,
 }));
 await page.route('https://www.googleapis.com/**',async route=>{
  const request=route.request();
  assert.equal(await request.headerValue('authorization'),'Bearer '+token);
  const url=new URL(request.url());
  if(expired)return route.fulfill({status:401,json:{}});
  if(request.method()==='POST'){
   assert.equal(url.pathname,'/upload/drive/v3/files');
   assert.equal(url.searchParams.get('uploadType'),'multipart');
   const boundary=(await request.headerValue('content-type')).split('boundary=')[1];
   const parts=request.postData().split('--'+boundary).slice(1,-1);
   const decode=part=>JSON.parse(part.split('\r\n\r\n')[1]);
   assert.deepEqual(decode(parts[0]).parents,['appDataFolder']);
   const backup=decode(parts[1]);
   assert.equal(backup.format,'ro-card-loadout-v1');
   const meta={id:String(rows.length+1),createdTime:new Date(Date.UTC(2026,0,1,0,rows.length)).toISOString()};
   rows.unshift({meta,backup});
   return route.fulfill({json:meta});
  }
  if(url.pathname==='/drive/v3/files'){
   assert.equal(url.searchParams.get('spaces'),'appDataFolder');
   assert.equal(url.searchParams.get('orderBy'),'createdTime desc');
   return route.fulfill({json:{files:rows.map(item=>item.meta)}});
  }
  assert.equal(url.searchParams.get('alt'),'media');
  const slot=rows.find(item=>item.meta.id===url.pathname.split('/').at(-1));
  return route.fulfill({json:slot.backup});
 });
 await page.goto(site);
 await page.getByRole('button',{name:'自動配卡',exact:true}).waitFor();
 const cloud=page.locator('details').filter({has:page.getByText('Google Drive 雲端存檔',{exact:true})}).first();
 const open=()=>cloud.locator('summary').click();
 const signIn=()=>cloud.getByRole('button',{name:'使用 Google 登入'}).click();
 const storage=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey);
 const job=page.getByLabel('配裝職業');
 return {page,cloud,open,signIn,storage,job};
}

try{
 const a=await device();
 await a.job.selectOption('guillotine_cross');
 await a.page.getByText('配裝存檔（4 格）',{exact:true}).click();
 await a.page.getByLabel('存檔名稱').fill('無際配裝');
 await a.page.getByRole('button',{name:'儲存配裝',exact:true}).click();
 // Seed a legacy v1 card book (no journal) and let the normal migration path construct it.
 // Keeping a stale journal after changing owned is intentionally invalid.
 await a.page.evaluate(key=>{
  const current=JSON.parse(localStorage.getItem(key));
  current.owned={'300215:0:6':6};
  delete current.inventoryJournal;
  localStorage.setItem(key,JSON.stringify(current));
 },storageKey);
 await a.page.reload();
 await a.open();
 await a.signIn();
 await a.cloud.getByRole('button',{name:'儲存到 Google Drive'}).click();
 await a.cloud.getByRole('status').filter({hasText:'已儲存到 Google Drive'}).waitFor();
 assert.equal(rows[0].backup.data.saves[0].name,'無際配裝');
 assert.equal(rows[0].backup.data.owned['300215:0:6'],6);

 await a.job.selectOption('ranger');
 await a.cloud.getByRole('button',{name:'儲存到 Google Drive'}).click();
 await a.cloud.getByRole('status').filter({hasText:'已儲存到 Google Drive'}).waitFor();
 assert.equal(rows.length,2);
 assert.equal(rows[0].backup.data.draft.job,'ranger');

 const fresh=await device();
 await fresh.open();
 await fresh.signIn();
 await fresh.cloud.getByRole('status').filter({hasText:'已載入雲端存檔'}).waitFor();
 assert.equal(await fresh.job.inputValue(),'ranger');
 assert.equal((await fresh.storage()).owned['300215:0:6'],6);
 assert.equal((await fresh.storage()).saves[0].name,'無際配裝');
 assert.ok(await fresh.page.evaluate(value=>Object.values(localStorage).every(data=>!data.includes(value)),token));

 const local=await device();
 await local.page.getByText('配裝存檔（4 格）',{exact:true}).click();
 await local.page.getByLabel('存檔名稱').fill('原本的本機配裝');
 await local.page.getByRole('button',{name:'儲存配裝',exact:true}).click();
 await local.open();
 await local.signIn();
 await local.cloud.getByRole('status').filter({hasText:'已找到雲端存檔'}).waitFor();
 assert.equal((await local.storage()).saves[0].name,'原本的本機配裝');
 await local.cloud.getByLabel('選擇雲端存檔').selectOption('1');
 const restore=local.cloud.getByRole('button',{name:'載入雲端存檔'});
 const onConfirm=accept=>new Promise((resolve,reject)=>local.page.once('dialog',dialog=>
  (accept?dialog.accept():dialog.dismiss()).then(resolve,reject)));
 await Promise.all([onConfirm(false),restore.click()]);
 assert.equal((await local.storage()).saves[0].name,'原本的本機配裝');
 await Promise.all([onConfirm(true),restore.click()]);
 await local.cloud.getByRole('status').filter({hasText:'已載入雲端存檔'}).waitFor();
 assert.equal(await local.job.inputValue(),'guillotine_cross');
 assert.equal((await local.storage()).saves[0].name,'無際配裝');

 expired=true;
 await fresh.cloud.getByRole('button',{name:'更新存檔列表'}).click();
 await fresh.cloud.getByRole('button',{name:'使用 Google 登入'}).waitFor();
 assert.equal((await fresh.storage()).saves[0].name,'無際配裝');
 console.log('PASS Google Drive mock: OAuth scope, multiple backups, new-device restoration, local conflict, expired access and token storage.');
}finally{
 await browser.close();
 await server.close();
}
