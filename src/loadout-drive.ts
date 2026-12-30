import {classifyDriveLoginIssue,driveLoginIssueMessage,type DriveLoginIssue} from './drive-login-help';
const driveOrigin = 'https://www.googleapis.com';
const saveName = 'ro-simulator-loadout.json';
const maxSaveBytes = 4 * 1024 * 1024;
const driveScope = 'https://www.googleapis.com/auth/drive.appdata';
export const googleClientId = import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID?.trim() ?? '';
export const driveConfigured = /^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(googleClientId);

type TokenResponse = {access_token?:string;expires_in?:number|string;error?:string};
type OAuth = {
 initTokenClient(config:{
  client_id:string;scope:string;include_granted_scopes:boolean;
  callback:(response:TokenResponse)=>void;error_callback:(error:{type:string})=>void;
 }):{requestAccessToken(options:{prompt:string}):void};
};
type DriveWindow = Window & {google?:{accounts?:{oauth2?:OAuth}}};
export type DriveSnapshot = {id:string;createdTime:string;size?:string};
function validDriveSnapshot(value:unknown):value is DriveSnapshot {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const file=value as Partial<DriveSnapshot>;
 return typeof file.id==='string'&&!!file.id.trim()&&file.id.trim()===file.id&&typeof file.createdTime==='string'&&Number.isFinite(Date.parse(file.createdTime))&&
  (file.size===undefined||typeof file.size==='string'&&/^\d+$/.test(file.size));
}
export class DriveError extends Error {
 constructor(message:string,readonly status?:number,readonly loginIssue?:DriveLoginIssue) { super(message); }
}

let identityScript:Promise<OAuth>|undefined;
export function loadGoogleIdentity():Promise<OAuth> {
 const get = ()=>(window as DriveWindow).google?.accounts?.oauth2;
 const current=get();
 if (current) return Promise.resolve(current);
 identityScript ??= new Promise<OAuth>((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';
  script.async=true;
  const fail=()=>{
   script.remove();
   reject(new DriveError('無法載入 Google 登入服務，請稍後再試。'));
  };
  const timer=window.setTimeout(fail,15000);
  script.onload=()=>{
   window.clearTimeout(timer);
   const api=get();
   if(api)resolve(api);
   else fail();
  };
  script.onerror=()=>{window.clearTimeout(timer);fail();};
  document.head.append(script);
 }).catch(error=>{
  identityScript=undefined;
  throw error;
 });
 return identityScript;
}

export function requestDriveAccess(api:OAuth) {
 return new Promise<{token:string;expiresAt:number}>((resolve,reject)=>{
  const client=api.initTokenClient({
   client_id:googleClientId,scope:driveScope,include_granted_scopes:false,
   callback:response=>{
    if(response.error||!response.access_token) {
     const issue=classifyDriveLoginIssue(response.error);
     reject(new DriveError(driveLoginIssueMessage(issue),undefined,issue));
     return;
    }
    const ttl=Number(response.expires_in);
    if(!Number.isFinite(ttl)||ttl<=0){
     reject(new DriveError('Google 登入已逾時，請重新登入。'));
     return;
    }
    resolve({token:response.access_token,expiresAt:Date.now()+ttl*1000});
   },
   error_callback:error=>{
    const issue=classifyDriveLoginIssue(error.type);
    reject(new DriveError(driveLoginIssueMessage(issue),undefined,issue));
   },
  });
  client.requestAccessToken({prompt:'select_account'});
 });
}

async function driveRequest(path:string,token:string,signal:AbortSignal,init?:RequestInit) {
 const headers=new Headers(init?.headers);
 headers.set('Authorization','Bearer '+token);
 const response=await fetch(driveOrigin+path,{...init,headers,signal});
 if(response.ok)return response;
 const error=response.status===401?'Google 授權已逾時，請重新登入。'
  : response.status===403?'無法存取 Google Drive。請確認已授權，且帳號可以使用 Drive。'
  : response.status===429?'Google Drive 暫時限制請求次數，請稍後再試。'
  : 'Google Drive 存取失敗，請稍後再試。';
 throw new DriveError(error,response.status);
}

export async function listDriveSnapshots(token:string,signal:AbortSignal):Promise<DriveSnapshot[]> {
 const query=new URLSearchParams({
  spaces:'appDataFolder',q:"name = '"+saveName+"'",
  orderBy:'createdTime desc',fields:'files(id,createdTime,size)',pageSize:'10',
 });
 const response=await driveRequest('/drive/v3/files?'+query,token,signal);
 let result:unknown;
 try{result=await response.json();}catch{throw new DriveError('無法讀取 Google Drive 存檔列表。');}
 const files=result&&typeof result==='object'&&'files' in result?result.files:null;
 if(!Array.isArray(files)||!files.every(validDriveSnapshot)||new Set(files.map(file=>file.id)).size!==files.length)
  throw new DriveError('無法讀取 Google Drive 存檔列表。');
 return files;
}

export async function readDriveSnapshot(token:string,file:DriveSnapshot,signal:AbortSignal):Promise<unknown> {
 if (Number(file.size)>maxSaveBytes) throw new DriveError('雲端存檔超過 4 MB，無法載入。');
 const fileId=encodeURIComponent(file.id);
 const response=await driveRequest('/drive/v3/files/'+fileId+'?alt=media',token,signal);
 const data=await response.blob();
 if (data.size>maxSaveBytes) throw new DriveError('雲端存檔超過 4 MB，無法載入。');
 try { return JSON.parse(await data.text()); }
 catch { throw new DriveError('雲端存檔格式無法讀取。'); }
}

export async function saveDriveSnapshot(token:string,backup:string,signal:AbortSignal):Promise<DriveSnapshot> {
 if (new Blob([backup]).size>maxSaveBytes) throw new DriveError('配裝存檔超過 4 MB，無法上傳。');
 const boundary='ro-loadout-'+crypto.randomUUID();
 const metadata=JSON.stringify({name:saveName,parents:['appDataFolder'],mimeType:'application/json'});
 const body=new Blob([
  '--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',metadata,
  '\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n',backup,
  '\r\n--'+boundary+'--\r\n',
 ]);
 const response=await driveRequest('/upload/drive/v3/files?uploadType=multipart&fields=id,createdTime,size',token,signal,{
  method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body,
 });
 // HTTP success alone does not identify the newly created backup. A
 // malformed response may mean the upload actually completed; do not claim
 // success or encourage duplicate upload before checking the remote list.
 let created:unknown;
 try{created=await response.json();}catch{throw new DriveError('Google Drive 已回應上傳，但未能核對新備份身分；請先更新存檔列表確認，勿重複上傳。');}
 if(!validDriveSnapshot(created))throw new DriveError('Google Drive 已回應上傳，但未能核對新備份身分；請先更新存檔列表確認，勿重複上傳。');
 return created;
}
