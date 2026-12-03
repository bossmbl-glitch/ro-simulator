import {useState} from 'react';
import {ChevronDown,ExternalLink,X} from 'lucide-react';

const DISCORD_NAME='gipo0210';
const DISCORD_URL='https://discord.com/users/560515132698918912';
const DISMISS_KEY='hans-wiki-handover-dismissed';

const readDismissed=()=>{try{return localStorage.getItem(DISMISS_KEY)==='1'}catch{return false}};

function HandoverBody(){
 const [copied,setCopied]=useState<boolean|null>(null);
 const copy=()=>Promise.resolve().then(()=>navigator.clipboard.writeText(DISCORD_NAME)).then(()=>setCopied(true),()=>setCopied(false));
 return <div className="handover-body">
  <p>非常抱歉，近期玩遊戲心有餘力不足，遊玩時間有限，戰力跟不上新進度。</p>
  <p>遊戲改版時，我這陣子還是會協助更新，同時也在尋找有意接手維基的人。</p>
  <p>有興趣請私訊我的 Discord：<strong>{DISCORD_NAME}</strong></p>
  <div className="handover-actions">
   <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer">開啟 Discord 私訊 <ExternalLink size={14} aria-hidden="true"/></a>
   <button type="button" onClick={copy}>複製帳號</button>
   <span role="status">{copied===null?'':copied?'已複製':'無法複製，請手動輸入帳號'}</span>
  </div>
 </div>;
}

/** One line above the header; closing it is remembered on this device. */
export function HandoverNotice(){
 const [dismissed,setDismissed]=useState(readDismissed);
 if(dismissed)return null;
 const dismiss=()=>{setDismissed(true);try{localStorage.setItem(DISMISS_KEY,'1')}catch{/* private mode: hidden until reload */}};
 return <aside className="handover-notice" aria-label="站長公告">
  <div className="handover-inner">
   <details>
    <summary><span>維基徵求接手維護者</span><span className="handover-more">看說明 <ChevronDown size={14} aria-hidden="true"/></span></summary>
    <HandoverBody/>
   </details>
   <button type="button" className="handover-close" aria-label="關閉公告" onClick={dismiss}><X size={18} aria-hidden="true"/></button>
  </div>
 </aside>;
}

/** Stays in the footer so the notice can still be found after it is closed. */
export function HandoverFooter(){
 return <details className="handover-footer">
  <summary>徵求接手維護者 <ChevronDown size={14} aria-hidden="true"/></summary>
  <HandoverBody/>
 </details>;
}
