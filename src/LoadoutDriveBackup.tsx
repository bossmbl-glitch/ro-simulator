import {useEffect,useRef,useState} from 'react';
import {
 DriveError,driveConfigured,listDriveSnapshots,loadGoogleIdentity,readDriveSnapshot,requestDriveAccess,saveDriveSnapshot,
 type DriveSnapshot,
} from './loadout-drive';

type Props = {
 snapshot:string; pristine:boolean;
 onRestore:(backup:unknown,confirmReplace:boolean)=>'restored'|'invalid'|'cancelled';
};
type Session = Awaited<ReturnType<typeof requestDriveAccess>>;
const formatDate=(date:string)=>new Date(date).toLocaleString('zh-TW');
const describe=(error:unknown)=>error instanceof DriveError?error.message:'Google Drive 存取失敗，請稍後再試。';

export function LoadoutDriveBackup({snapshot,pristine,onRestore}:Props){
 const [api,setApi]=useState<Awaited<ReturnType<typeof loadGoogleIdentity>>>();
 const [session,setSession]=useState<Session|null>(null);
 const [files,setFiles]=useState<DriveSnapshot[]>([]);
 const [selected,setSelected]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [savedSnapshot,setSavedSnapshot]=useState<string|null>(null);
 const [retry,setRetry]=useState(0);
 const lifetime=useRef<AbortController|null>(null);
 const latest=useRef({snapshot,pristine,onRestore});
 useEffect(()=>{latest.current={snapshot,pristine,onRestore};},[snapshot,pristine,onRestore]);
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
  setSession(null);setFiles([]);setSelected('');setSavedSnapshot(null);
 };
 const showFiles=(next:DriveSnapshot[])=>{
  setFiles(next);
  setSelected(next[0]?.id ?? '');
 };
 async function run(action:(signal:AbortSignal)=>Promise<void>){
  const signal=lifetime.current!.signal;
  setBusy(true);setMessage('');
  try{await action(signal);}
  catch(error){
   if(!signal.aborted){
    if(error instanceof DriveError&&error.status===401)resetAccount();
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
  return result;
 };
 const signIn=()=>run(async signal=>{
  if(!api)return;
  const before=latest.current.snapshot;
  const access=await requestDriveAccess(api);
  if(signal.aborted)return;
  const next=await listDriveSnapshots(access.token,signal);
  if(signal.aborted)return;
  setSession(access);showFiles(next);
  const file=next[0];
  if(!file){setMessage('這個 Google 帳號還沒有配裝存檔。');return;}
  setMessage('已找到雲端存檔。');
  if(!latest.current.pristine||latest.current.snapshot!==before)return;
  const backup=await readDriveSnapshot(access.token,file,signal);
  if(!signal.aborted&&latest.current.pristine&&latest.current.snapshot===before)apply(backup,false);
 });

 if(!driveConfigured)return <p className="loadout-effects">Google Drive 雲端存檔尚未啟用。你仍可使用配裝存檔碼。</p>;
 const file=files.find(item=>item.id===selected);
 return <div className="loadout-fields loadout-drive-actions">
  {!session ? <>
   <button type="button" className="loadout-primary" disabled={!api||busy} onClick={()=>void signIn()}>使用 Google 登入</button>
   {!api&&message&&<button type="button" onClick={()=>{setMessage('');setRetry(value=>value+1);}}>重新載入</button>}
  </> : <>
   <button className="loadout-primary" type="button" disabled={busy||snapshot===savedSnapshot} onClick={()=>void run(async signal=>{
    const {token}=currentSession();
    const data=latest.current.snapshot;
    const created=await saveDriveSnapshot(token,data,signal);
    if(signal.aborted)return;
    setSavedSnapshot(data);
    showFiles([created,...files].slice(0,10));
    setMessage('已儲存到 Google Drive。');
   })}>儲存到 Google Drive</button>
   {files.length>0&&<label>選擇雲端存檔<select value={selected} disabled={busy} onChange={event=>setSelected(event.target.value)}>
    {files.map(item=><option value={item.id} key={item.id}>{formatDate(item.createdTime)}{item.id===files[0]?.id?'（最新）':''}</option>)}
   </select></label>}
   <button type="button" disabled={busy} onClick={()=>void run(async signal=>{
    const {token}=currentSession();
    const next=await listDriveSnapshots(token,signal);
    if(!signal.aborted){showFiles(next);setMessage(next.length?'已更新雲端存檔列表。':'這個 Google 帳號還沒有配裝存檔。');}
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
    apply(backup,!latest.current.pristine);
   })}>載入雲端存檔</button>
   <button type="button" disabled={busy} onClick={()=>{resetAccount();setMessage('已中斷本次 Google Drive 連線。');}}>中斷連線</button>
  </>}
  {(busy||message)&&<p className="loadout-effects" role="status">{busy?'正在處理 Google Drive 存檔…':message}</p>}
 </div>;
}
