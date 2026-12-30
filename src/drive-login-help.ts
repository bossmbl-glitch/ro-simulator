export type DriveLoginIssue='popup'|'origin'|'embedded'|'cancelled'|'unknown';
export function classifyDriveLoginIssue(code:unknown):DriveLoginIssue {
 switch(code){
  case 'popup_failed_to_open':return 'popup';
  case 'origin_mismatch':case 'redirect_uri_mismatch':case 'invalid_client':return 'origin';
  case 'disallowed_useragent':return 'embedded';
  case 'access_denied':case 'popup_closed':return 'cancelled';
  default:return 'unknown';
 }
}
export function driveLoginIssueMessage(issue:DriveLoginIssue){
 switch(issue){
  case 'popup':return 'Google 登入視窗未開啟。請用 Safari 或 Chrome 直接開啟本站，再登入並允許彈出視窗。';
  case 'origin':return 'Google 尚未授權此網站網域。請聯絡網站管理者修正 OAuth 的 JavaScript 來源。';
  case 'embedded':return 'Google 不支援這個內嵌瀏覽器。請用 Safari 或 Chrome 直接開啟本站再登入。';
  case 'cancelled':return 'Google 登入視窗已關閉或授權已取消。';
  default:return 'Google 授權未完成，請重新登入。若 Google 顯示錯誤代碼，請截圖給網站管理者。';
 }
}
/** Keep only the stable page address; never copy imported character links, hashes or OAuth state. */
export function driveLoginExternalLink(href:string){
 try {
  const url=new URL(href);
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
  url.search='';url.hash='';url.searchParams.set('page','card-loadout');
  return url.href;
 }catch{return null;}
}
