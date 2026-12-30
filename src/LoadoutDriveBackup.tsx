import {useEffect,useRef,useState} from 'react';
import {
 DriveError,driveConfigured,listDriveSnapshots,loadGoogleIdentity,readDriveSnapshot,requestDriveAccess,saveDriveSnapshot,
 type DriveSnapshot,
} from './loadout-drive';
import {driveSaveDecision,type DriveConflict} from './drive-save-conflict';
import {driveLoginExternalLink,type DriveLoginIssue} from './drive-login-help';

type Props = {
 snapshot:string; pristine:boolean;readCurrentSnapshot:()=>string;
 onRestore:(backup:unknown,confirmReplace:boolean)=>'restored'|'invalid'|'cancelled';
};
type Session = Awaited<ReturnType<typeof requestDriveAccess>>;
const formatDate=(date:string)=>new Date(date).toLocaleString('zh-TW');
const describe=(error:unknown)=>error instanceof DriveError?error.message:'Google Drive 存取失敗，請稍後再試。';

export function LoadoutDriveBackup({snapshot,pristine,onRestore,readCurrentSnapshot}:Props){
 const [api,setApi]=useState<Awaited<ReturnType<typeof loadGoogleIdentity>>>();
 const [session,setSession]=useState<Session|null>(null);
 const [files,setFiles]=useState<DriveSnapshot[]>([]);
 const [selected,setSelected]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [loginIssue,setLoginIssue]=useState<DriveLoginIssue|null>(null);
 const [linkMessage,setLinkMessage]=useState('');
 const [savedSnapshot,setSavedSnapshot]=useState<string|null>(null);
 const [retry,setRetry]=useState(0);
 const [conflict,setConflict]=useState<DriveConflict|null>(null);
 const knownHead=useRef<string|null>(null);
 const lifetime=useRef<AbortController|null>(null);
 const latest=useRef({snapshot,pristine,onRestore,readCurrentSnapshot});
 useEffect(()=>{latest.current={snapshot,pristine,onRestore,readCurrentSnapshot};},[snapshot,pristine,onRestore,readCurrentSnapshot]);
 useEffect(()=>{
  const controller=new AbortController();
  lifetime.current=controller;
  return ()=>controller.abort();
 },[]);
 useEffect(()=>{
  if(!driveConfigured)return;
  const signal=lifetime.current!.signal;
  void loadGoogleIdentity().then(value=>{if(!signal.aborted)setApi(value);})
   .catch(error=>{if(!signal.aborted)setMessage(describe(error));});
 },[retry]);

 const resetAccount=()=>{
  setSession(null);setFiles([]);setSelected('');setSavedSnapshot(null);setConflict(null);knownHead.current=null;
 };
 const showFiles=(next:DriveSnapshot[])=>{
  setFiles(next);
  setSelected(next[0]?.id ?? '');
 };
 async function run(action:(signal:AbortSignal)=>Promise<void>){
  const signal=lifetime.current!.signal;
  setBusy(true);setMessage('');setLoginIssue(null);setLinkMessage('');
  try{await action(signal);}
  catch(error){
   if(!signal.aborted){
    if(error instanceof DriveError&&error.status===401)resetAccount();
    if(error instanceof DriveError&&error.loginIssue)setLoginIssue(error.loginIssue);
    setMessage(describe(error));
   }
  } finally{if(!signal.aborted)setBusy(false);}
 }
 function currentSession(){
  if(!session||session.expiresAt<=Date.now()){
   resetAccount();
   throw new DriveError('Google 授權已逾時，請重新登入。');
  }
  return session;
 }
 const apply=(backup:unknown,confirmReplace:boolean)=>{
  const result=latest.current.onRestore(backup,confirmReplace);
  if(result==='restored'){
   setSavedSnapshot(JSON.stringify(backup));setMessage('已載入雲端存檔。');
  }
  if(result==='invalid')setMessage('這份雲端存檔不符合目前的配裝格式。');
  if(result==='cancelled')setMessage('雲端存檔未套用：已取消或本機資料／覆蓋前備份未能核對，原存檔未覆蓋。');
  return result;
 };
 const signIn=()=>run(async signal=>{
  if(!api)return;
  const before=latest.current.snapshot;
  const access=await requestDriveAccess(api);
  if(signal.aborted)return;
  const next=await listDriveSnapshots(access.token,signal);
  if(signal.aborted)return;
  setSession(access);showFiles(next);knownHead.current=next[0]?.id??null;setConflict(null);
  const file=next[0];
  if(!file){setMessage('這個 Google 帳號還沒有配裝存檔。');return;}
  setMessage('已找到雲端存檔。');
  if(!latest.current.pristine||latest.current.snapshot!==before)return;
  const backup=await readDriveSnapshot(access.token,file,signal);
  if(!signal.aborted&&latest.current.pristine&&latest.current.snapshot===before)apply(backup,false);
 });

 const changedHead=(next:DriveSnapshot[],data:string)=>{
  setConflict({head:next[0]?.id??null,snapshot:data});showFiles(next);
  setMessage('另一裝置的雲端最新備份已變更，未上傳。請先核對，或明確另存本機為新備份。');
 };
 function checkedSnapshot(){
  try{return latest.current.readCurrentSnapshot();}
  catch(error){setConflict(null);throw new DriveError(error instanceof Error?error.message:'本機存檔無法核對，未上傳。');}
 }
 function save(confirmed?:DriveConflict){return run(async signal=>{
  const {token}=currentSession();
  // A new cloud file can become the auto-restore head. Never upload a stale
  // editor solely because its React props and remote head have not changed.
  const data=checkedSnapshot();
  const next=await listDriveSnapshots(token,signal);
  if(signal.aborted)return;
  const head=next[0]?.id??null;
  const decision=driveSaveDecision(knownHead.current,head,data,checkedSnapshot(),confirmed);
  if(decision==='local-changed'){
   setConflict(null);showFiles(next);
   setMessage('核對雲端期間本機資料已變更，未上傳。請重新確認存檔。');return;
  }
  if(decision==='remote-changed'){changedHead(next,data);return;}
  const created=await saveDriveSnapshot(token,data,signal);
  if(signal.aborted)return;
  if(next.some(file=>file.id===created.id))throw new DriveError('Google Drive 已回應上傳，但未能核對新備份身分；請先更新存檔列表確認，勿重複上傳。');
  knownHead.current=created.id;setConflict(null);setSavedSnapshot(data);
  showFiles([created,...next].slice(0,10));
  // A change while POST is already in flight cannot retract a created file.
  // Report exactly which snapshot is saved, never claim the newer tab is synced.
  try{
   setMessage(checkedSnapshot()===data?'已儲存到 Google Drive。':'先前快照已儲存到 Google Drive；本機有新變更，尚未儲存。');
  }catch{setMessage('先前快照已儲存到 Google Drive；其他分頁或本機存檔有未核對的新變更，尚未同步。');}
 });}

 if(!driveConfigured)return <p className="loadout-effects">Google Drive 雲端存檔尚未啟用。你仍可使用配裝存檔碼。</p>;
 const file=files.find(item=>item.id===selected);
 const externalLink=loginIssue==='popup'||loginIssue==='embedded'?driveLoginExternalLink(window.location.href):null;
 return <div className="loadout-fields loadout-drive-actions">
  {!session ? <>
   <button type="button" className="loadout-primary" disabled={!api||busy} onClick={()=>void signIn()}>使用 Google 登入</button>
   {!api&&message&&<button type="button" onClick={()=>{setMessage('');setRetry(value=>value+1);}}>重新載入</button>}
  </> : <>
   <button className="loadout-primary" type="button" disabled={busy||snapshot===savedSnapshot} onClick={()=>void save()}>儲存到 Google Drive</button>
   {conflict&&<section aria-label="雲端存檔衝突">
    <p>雲端備份和本機保留各自版本。建議先核對最新備份；若確認以本機目前內容另存，原雲端備份不會被刪除或覆蓋。兩裝置同時上傳仍可能各自建立備份，並非自動合併。</p>
    <button type="button" disabled={busy} onClick={()=>void save(conflict)}>確認另存本機為新雲端備份</button>
   </section>}
   {files.length>0&&<label>選擇雲端存檔<select value={selected} disabled={busy} onChange={event=>setSelected(event.target.value)}>
    {files.map(item=><option value={item.id} key={item.id}>{formatDate(item.createdTime)}{item.id===files[0]?.id?'（最新）':''}</option>)}
   </select></label>}
   <button type="button" disabled={busy} onClick={()=>void run(async signal=>{
    const {token}=currentSession();
    const next=await listDriveSnapshots(token,signal);
    if(!signal.aborted){if(knownHead.current!==(next[0]?.id??null))changedHead(next,latest.current.snapshot);
     else {showFiles(next);setConflict(null);setMessage(next.length?'已更新雲端存檔列表。':'這個 Google 帳號還沒有配裝存檔。');}}
   })}>更新存檔列表</button>
   <button type="button" disabled={busy||!file} onClick={()=>void run(async signal=>{
    if(!file)return;
    const {token}=currentSession();
    const before=latest.current.snapshot;
    const backup=await readDriveSnapshot(token,file,signal);
    if(signal.aborted)return;
    if(latest.current.snapshot!==before){
     setMessage('下載期間本機資料已變更，未套用雲端存檔。請核對後重新載入。');
     return;
    }
    if(apply(backup,!latest.current.pristine)==='restored'&&file.id===files[0]?.id){knownHead.current=file.id;setConflict(null);}
   })}>載入雲端存檔</button>
   <button type="button" disabled={busy} onClick={()=>{resetAccount();setMessage('已中斷本次 Google Drive 連線。');}}>中斷連線</button>
  </>}
  {externalLink&&<section aria-label="外部瀏覽器登入"><p>手機請將下方網址貼到 Safari／Chrome 網址列，再按 Google 登入。</p><label>本站網址<input aria-label="本站網址" readOnly value={externalLink} onFocus={e=>e.currentTarget.select()}/></label><button type="button" onClick={()=>void (async()=>{try{await navigator.clipboard.writeText(externalLink);setLinkMessage('已複製網址');}catch{setLinkMessage('請長按網址並手動複製');}})()}>複製本站網址</button>{linkMessage&&<p role="status">{linkMessage}</p>}</section>}
  {(busy||message)&&<p className="loadout-effects" role="status">{busy?'正在處理 Google Drive 存檔…':message}</p>}
 </div>;
}
