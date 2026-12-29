import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {createManualInventory,previewManualInventory,commitManualInventory} from '../src/manual-inventory.ts';
import {defaultDummyPreferences} from '../src/dummy-preferences.ts';
// Run against a local public build with dummy VITE_GOOGLE_DRIVE_CLIENT_ID.
// These intercepts simulate a fake account; no account, credentials or Drive API are used.
const token='mock-jerry-drive-test-token',key='ro-simulator:card-loadout:v1';
let journal=createManualInventory({'4678:0:6':10});
journal=commitManualInventory(journal,previewManualInventory(journal,{id:'synthetic-income',at:'2026-12-29T01:00:00Z',operations:[{kind:'income',counts:{'4678:0:6':3}}]}));
journal=commitManualInventory(journal,previewManualInventory(journal,{id:'synthetic-observed-craft',at:'2026-12-29T01:01:00Z',operations:[{kind:'observe-craft',sourceKey:'4678:0:6',outputKey:'4678:1',consumed:5,produced:1,fee:null,confirmed:true}]}));
const files=[];
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve};};
const gate=()=>({started:deferred(),released:deferred()});
function escape(value){return value.split('\r\n\r\n')[1]}
await withPreview({},async(browser,base)=>{
 const site=new URL('?page=card-loadout&lap=6',base).href;
 const devices=[];
 async function device({mediaGate=null,invalid=false}={}){
  const context=await browser.newContext({viewport:{width:390,height:900}}),page=await context.newPage();
  devices.push(context);page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  let nextWrite=null;
  await page.route('https://accounts.google.com/**',route=>{
   if(route.request().url()!=='https://accounts.google.com/gsi/client')return route.abort();
   return route.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{initTokenClient(config){
     if(config.scope!=='https://www.googleapis.com/auth/drive.appdata'||config.include_granted_scopes!==false)throw Error('Unexpected scope');
     return {requestAccessToken(){queueMicrotask(()=>config.callback({access_token:'${token}',expires_in:3600}));}};
    }}}};`});
  });
  await page.route('https://www.googleapis.com/**',async route=>{
   const req=route.request(),url=new URL(req.url());assert.equal(await req.headerValue('authorization'),'Bearer '+token);
   if(req.method()==='POST'){
    assert.equal(url.pathname,'/upload/drive/v3/files');assert.equal(url.searchParams.get('uploadType'),'multipart');
    const boundary=(await req.headerValue('content-type')).split('boundary=')[1];
    const parts=req.postData().split('--'+boundary).slice(1,-1),metadata=JSON.parse(escape(parts[0])),backup=JSON.parse(escape(parts[1]));
    assert.deepEqual(metadata.parents,['appDataFolder']);assert.equal(backup.format,'ro-card-loadout-v1');
    if(nextWrite){const wait=nextWrite;nextWrite=null;wait.started.resolve(backup);await wait.released.promise;}
    const meta={id:String(files.length+1),createdTime:new Date(Date.UTC(2026,11,29,0,files.length)).toISOString()};
    files.unshift({meta,backup});return route.fulfill({json:meta});
   }
   if(url.pathname==='/drive/v3/files'){
    assert.equal(url.searchParams.get('spaces'),'appDataFolder');assert.equal(url.searchParams.get('orderBy'),'createdTime desc');
    return route.fulfill({json:{files:files.map(x=>x.meta)}});
   }
   assert.equal(url.searchParams.get('alt'),'media');
   const item=files.find(x=>x.meta.id===url.pathname.split('/').at(-1));assert.ok(item);
   if(mediaGate){const wait=mediaGate;mediaGate=null;wait.started.resolve();await wait.released.promise;}
   const backup=structuredClone(item.backup);
   if(invalid)backup.data.inventoryJournal.state.history[0].changes[0].after=999;
   return route.fulfill({json:backup});
  });
  await page.goto(site,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
  const cloud=page.getByText('Google Drive 雲端存檔',{exact:true}).locator('..');
  const job=page.getByRole('combobox',{name:'配裝職業',exact:true});
  const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const open=async()=>{await cloud.locator('summary').click();await cloud.getByRole('button',{name:'使用 Google 登入',exact:true}).waitFor();};
  const signIn=()=>cloud.getByRole('button',{name:'使用 Google 登入',exact:true}).click();
  const save=cloud.getByRole('button',{name:'儲存到 Google Drive',exact:true});
  const saved=()=>cloud.getByRole('status').filter({hasText:'已儲存到 Google Drive'}).waitFor();
  const restore=cloud.getByRole('status').filter({hasText:'已載入雲端存檔'});
  const noToken=()=>page.evaluate(token=>Object.values(localStorage).every(value=>!value.includes(token)),token);
  async function selectJob(id){await job.selectOption(id);await page.waitForFunction(({key,id})=>JSON.parse(localStorage.getItem(key)).draft.job===id,{key,id});}
  return {page,cloud,job,state,open,signIn,save,saved,restore,noToken,selectJob,errors,holdRead(g){mediaGate=g},holdWrite(g){nextWrite=g}};
 }
 try{
  const a=await device();
  await a.page.evaluate(({key,journal,preferences})=>{const data=JSON.parse(localStorage.getItem(key));data.owned=journal.state.bag;data.inventoryJournal=journal;
   data.draft.job='guillotine_cross';data.draft.recordedSkillLevels={guillotine_cross:{rolling_cutter:7}};data.draft.dummyPreferences=preferences;data.cardPrices={'4678:0:6':100};
   localStorage.setItem(key,JSON.stringify(data));},{key,journal,preferences:{...defaultDummyPreferences,duration:'15'}});
  await a.page.reload({waitUntil:'networkidle'});
  const profiles=a.page.locator('.simulation-profiles');await profiles.getByLabel('角色名稱',{exact:true}).fill('合成雲端角色');
  await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
  await profiles.getByRole('button',{name:'保存角色快照',exact:true}).click();
  await a.page.waitForFunction(key=>Object.values(JSON.parse(localStorage.getItem(key)).characters.profiles).some(p=>p.snapshots.length===1),key);
  await a.open();await a.signIn();await a.save.click();await a.saved();
  assert.equal(files.length,1);
  const original=structuredClone(files[0].backup);
  assert.deepEqual(original.data.inventoryJournal,journal);assert.equal(original.data.owned['4678:0:6'],8);assert.equal(original.data.owned['4678:1'],1);assert.equal(original.data.draft.dummyPreferences.duration,'15');
  assert.equal(original.data.draft.recordedSkillLevels.guillotine_cross.rolling_cutter,7);
  assert.equal(Object.values(original.data.characters.profiles)[0].snapshots[0].draft.recordedSkillLevels.guillotine_cross.rolling_cutter,7);
  // The upload is a frozen *new* file. A simultaneous edit cannot be incorrectly represented as saved.
  await a.selectJob('mage');const upload=gate();a.holdWrite(upload);
  await a.save.click();const started=await upload.started.promise;assert.equal(started.data.draft.job,'mage');
  await a.selectJob('ranger');upload.released.resolve();await a.saved();
  assert.equal(files[0].backup.data.draft.job,'mage');assert.ok(await a.save.isEnabled());
  await a.save.click();await a.saved();
  assert.equal(files.length,3);assert.equal(files[0].backup.data.draft.job,'ranger');
  assert.deepEqual(files[2].backup,original);
  const fresh=await device();await fresh.open();await fresh.signIn();await fresh.restore.waitFor();
  assert.equal(await fresh.job.inputValue(),'ranger');
  const freshData=await fresh.state();assert.deepEqual(freshData.inventoryJournal,journal);assert.equal(freshData.draft.dummyPreferences.duration,'15');
  assert.equal(freshData.draft.recordedSkillLevels.guillotine_cross.rolling_cutter,7);
  assert.equal(Object.values(freshData.characters.profiles)[0].snapshots[0].draft.recordedSkillLevels.guillotine_cross.rolling_cutter,7);
  // While a pristine device downloads its first backup, an actual local edit invalidates auto-restore.
  const download=gate(),race=await device({mediaGate:download});
  await race.open();await race.signIn();await download.started.promise;
  await race.selectJob('mage');
  const localRole=race.page.locator('.simulation-profiles');await localRole.getByLabel('角色名稱',{exact:true}).fill('下載期間本機新增');
  await localRole.getByRole('button',{name:'新增模擬角色',exact:true}).click();
  await race.page.waitForFunction(key=>Object.values(JSON.parse(localStorage.getItem(key)).characters.profiles).some(p=>p.name==='下載期間本機新增'),key);
  const raceBefore=await race.state();download.released.resolve();
  await race.cloud.getByRole('button',{name:'載入雲端存檔',exact:true}).waitFor();
  await race.cloud.getByRole('status').filter({hasText:'已找到雲端存檔'}).waitFor();
  assert.deepEqual(await race.state(),raceBefore);assert.equal(await race.job.inputValue(),'mage');
  race.page.once('dialog',dialog=>dialog.dismiss());
  await race.cloud.getByRole('button',{name:'載入雲端存檔',exact:true}).click();
  await race.cloud.getByRole('button',{name:'載入雲端存檔',exact:true}).waitFor();
  assert.deepEqual(await race.state(),raceBefore);
  const first=gate(),manualDevice=await device({mediaGate:first});
  await manualDevice.open();await manualDevice.signIn();await first.started.promise;
  await manualDevice.selectJob('mage');first.released.resolve();
  await manualDevice.cloud.getByRole('status').filter({hasText:'已找到雲端存檔'}).waitFor();
  // A job-only edit can still qualify as pristine. A pending manual restore must not discard it.
  const manual=gate();manualDevice.holdRead(manual);
  await manualDevice.cloud.getByRole('button',{name:'載入雲端存檔',exact:true}).click();
  await manual.started.promise;await manualDevice.selectJob('warlock');
  const edited=await manualDevice.state();manual.released.resolve();
  await manualDevice.cloud.getByRole('status').filter({hasText:'下載期間本機資料已變更'}).waitFor();
  assert.deepEqual(await manualDevice.state(),edited);assert.equal(await manualDevice.job.inputValue(),'warlock');
  // Another tab can persist a newer role while this tab is downloading.
  // Snapshot props alone do not observe cross-tab changes; the editor's
  // persisted baseline must reject even the user's explicit confirmation.
  const own=manualDevice.page.locator('.simulation-profiles');
  await own.getByLabel('角色名稱',{exact:true}).fill('還原前角色');
  await own.getByRole('button',{name:'新增模擬角色',exact:true}).click();
  await manualDevice.page.waitForFunction(key=>Object.values(JSON.parse(localStorage.getItem(key)).characters.profiles).some(p=>p.name==='還原前角色'),key);
  const otherTab=await manualDevice.page.context().newPage();
  await otherTab.goto(site,{waitUntil:'networkidle'});
  const otherProfiles=otherTab.locator('.simulation-profiles');await otherProfiles.waitFor();
  const crossTab=gate();manualDevice.holdRead(crossTab);
  await manualDevice.cloud.getByRole('button',{name:'載入雲端存檔',exact:true}).click();
  await crossTab.started.promise;
  await otherProfiles.getByLabel('角色名稱',{exact:true}).fill('另分頁新角色');
  await otherProfiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
  await otherTab.waitForFunction(key=>Object.values(JSON.parse(localStorage.getItem(key)).characters.profiles).some(p=>p.name==='另分頁新角色'),key);
  const crossBefore=await manualDevice.state();
  let crossConfirm='';
  manualDevice.page.once('dialog',async dialog=>{crossConfirm=dialog.message();await dialog.accept();});
  crossTab.released.resolve();
  const backupRegion=manualDevice.page.getByRole('region',{name:'配裝存檔碼',exact:true});
  await backupRegion.getByRole('status').filter({hasText:'已取消載入，原資料未變'}).waitFor();
  assert.match(crossConfirm,/載入將取代配裝/);
  await manualDevice.page.getByText(/其他分頁的配裝或庫存已更新，本頁未保存/).waitFor();
  assert.deepEqual(await manualDevice.state(),crossBefore,'confirmed delayed cloud restore cannot overwrite newer tab');
  assert.ok(Object.values(crossBefore.characters.profiles).some(p=>p.name==='另分頁新角色'));
  assert.equal(await manualDevice.restore.count(),0);
  await otherTab.close();
  console.log('PASS Drive delayed manual restore after another tab persists a new role: explicit confirmation refused, newer snapshot intact');
  // The same validated backup reader refuses tampered journal history instead of overwriting pristine local state.
  const broken=await device({invalid:true});const beforeBroken=await broken.state();
  await broken.open();await broken.signIn();
  await broken.cloud.getByRole('status').filter({hasText:'這份雲端存檔不符合目前的配裝格式'}).waitFor();
  assert.deepEqual(await broken.state(),beforeBroken);
  assert.equal(files.length,3);
  // The second device cannot accidentally supersede a newer remote backup.
  await a.selectJob('mage');await a.save.click();await a.saved();
  assert.equal(files.length,4);
  await fresh.selectJob('warlock');const firstConflictLocal=await fresh.state();
  await fresh.save.click();
  const conflict=fresh.cloud.getByRole('region',{name:'雲端存檔衝突',exact:true});
  await conflict.waitFor();await fresh.cloud.getByRole('status').filter({hasText:'雲端最新備份已變更'}).waitFor();
  assert.equal(files.length,4);assert.deepEqual(await fresh.state(),firstConflictLocal);
  const confirmSave=conflict.getByRole('button',{name:'確認另存本機為新雲端備份',exact:true});
  // A newer backup appears after the user saw the warning. The old confirmation
  // cannot silently apply to a different remote head.
  await a.selectJob('swordsman');await a.save.click();await a.saved();assert.equal(files.length,5);
  await confirmSave.click();await fresh.cloud.getByRole('status').filter({hasText:'雲端最新備份已變更'}).waitFor();
  assert.equal(files.length,5);
  // A local edit also invalidates that exact confirmation.
  await fresh.selectJob('mage');await confirmSave.click();
  await fresh.cloud.getByRole('status').filter({hasText:'核對雲端期間本機資料已變更'}).waitFor();
  assert.equal(files.length,5);
  await fresh.save.click();await conflict.waitFor();
  await confirmSave.click();await fresh.saved();
  assert.equal(files.length,6);assert.equal(files[0].backup.data.draft.job,'mage');
  assert.equal(files[1].backup.data.draft.job,'swordsman');assert.equal(files[2].backup.data.draft.job,'mage');
  assert.deepEqual(files.at(-1).backup,original);
  assert.equal(await conflict.count(),0);
  assert.deepEqual((await fresh.state()).inventoryJournal,journal);
  console.log('PASS cloud head conflict: second-device remote change, stale remote and local confirmation blocked, explicit append preserves all prior backups');
  for(const d of [a,fresh,race,manualDevice,broken]){assert.ok(await d.noToken());assert.deepEqual(d.errors,[]);}
  console.log('PASS Google Drive mock races: frozen uploads, new-device restore, journal and role snapshot, in-flight local edit blocks auto restore, explicit cancel, corrupt receipt rejected, token not persisted');
 }finally{for(const c of devices)await c.close();}
});
