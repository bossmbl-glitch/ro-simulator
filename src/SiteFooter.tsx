import {useEffect,useRef} from 'react';
import {ChevronDown,ExternalLink} from 'lucide-react';
import './site-footer.css';
import updates from './data/wiki-updates.json';
import {SITE_BUILD_VERSION,SITE_BUILD_STAGE} from './site-build-version';

const updatedAt=import.meta.env.VITE_WIKI_UPDATED_AT as string;
const updatedLabel=new Intl.DateTimeFormat('sv-SE',{
 timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',
}).format(new Date(updatedAt)).replace(/-/g,'/');

function UpdateEntries({entries}:{entries:typeof updates}){
 return <div className="wiki-update-entries">{entries.map(entry=><article className="wiki-update-entry" key={entry.date}>
  <time dateTime={entry.date}>{entry.date.replace(/-/g,'/')}</time>
  <h3>{entry.title.replace(/HANS 粉絲維基/g,'上游版本')}</h3>
  <ul>{(entry.items as (string|{text:string;href:string})[]).map(item=>typeof item==='string'?<li key={item}>{item}</li>:<li key={item.text}><a href={item.href}>{item.text}</a></li>)}</ul>
 </article>)}</div>;
}

function WikiUpdates(){
 const ref=useRef<HTMLDetailsElement>(null);
 // The panel floats over the page, so Escape or a press outside closes it.
 useEffect(()=>{
  const close=(event:Event)=>{
   const el=ref.current;
   if(!el?.open)return;
   if(event instanceof KeyboardEvent){
    if(event.key!=='Escape')return;
    el.querySelector('summary')?.focus();
   }else if(el.contains(event.target as Node))return;
   el.open=false;
  };
  document.addEventListener('pointerdown',close);
  document.addEventListener('keydown',close);
  return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',close)};
 },[]);
 return <details className="wiki-updates" ref={ref}>
  <summary>更新紀錄 <ChevronDown size={14} aria-hidden="true"/></summary>
  <div className="wiki-updates-body">
   <p className="wiki-updates-time">網站版本：<strong>{SITE_BUILD_VERSION}</strong> · {SITE_BUILD_STAGE}</p>
   <p className="wiki-updates-time">最後更新：<time dateTime={updatedAt}>{updatedLabel}</time>（台灣時間）</p>
   <p className="wiki-updates-description">本站功能、資料補充與修正紀錄，非遊戲官方更新公告。</p>
   <UpdateEntries entries={updates.slice(0,3)}/>
   {updates.length>3&&<details className="wiki-updates-older"><summary>查看更多更新紀錄 <ChevronDown size={14} aria-hidden="true"/></summary><UpdateEntries entries={updates.slice(3)}/></details>}
  </div>
 </details>;
}

const REPORT_URL='https://github.com/bossmbl-glitch/ro-simulator/issues/new?template=content-removal.yml';
const USAGE_ON=!!(import.meta.env.VITE_USAGE_ENDPOINT as string|undefined);
export function SiteTopLinks({feedbackHref}:{feedbackHref?:string}){
 return <nav className="site-top-links" aria-label="網站工具">
  <div className="site-top-links-inner">
   <WikiUpdates/>
   <a className="private-management-nav" href="?page=private-updates">私人更新管理</a>
   {feedbackHref&&<a href={feedbackHref} target="_blank" rel="noopener noreferrer">問題回報／功能許願</a>}
  </div>
 </nav>;
}

export function SiteFooter({publicMode}:{publicMode:boolean}){
 return <footer className="site-footer" aria-label="網站聲明">
  <div className="site-footer-inner">
   <p className="site-footer-lead">私人維基 · 免費 · 非官方 · {SITE_BUILD_VERSION}</p>
   <p className="site-footer-intro">本站整理《RO 倖存者》的裝備、卡片、怪物、關卡與職業天賦資訊；本網站由玩家獨立製作，與伺服器營運團隊、遊戲開發者及權利人均無隸屬或合作關係。資料來源與適用版本分開標示。</p>
   <details className="site-footer-disclosure">
    <summary>資料來源與著作權聲明 <ChevronDown size={16} aria-hidden="true"/></summary>
    <div className="site-footer-disclosure-body">
     <p>本站依據已記錄來源的公開遊戲資料建立搜尋索引，並將可確認的掉落路徑與僅有怪物關聯的卡片資料分開處理。遊戲可能更新，實際資訊以遊戲內為準，來源不明的內容保持待核。</p>
     <p>本站為玩家獨立製作的非官方免費參考專案，不販售任何遊戲內容或道具。遊戲相關名稱、內容、角色、圖片及商標權利仍歸各權利人所有。開放本站程式碼不代表遊戲素材獲得開放授權。</p>
     {USAGE_ON&&<p>本站只統計匿名的每日進站資訊：進站時段、裝置類型（觸控或電腦）、來源網站類別（例如 Discord、Google），以及這次進站用過哪些功能（只記有沒有用過，不記順序、次數或內容），用來決定要改進哪裡。不使用 cookie，不記錄 IP、搜尋文字或可辨識身分的資料；瀏覽器開啟「請勿追蹤」時不會統計。</p>}
     <p>若權利人對本站內容有疑慮，請使用下方 GitHub Issue 聯絡；請勿於公開 Issue 張貼個人資料或未公開權利證明。</p>
    </div>
   </details>
   <nav className="site-footer-links" aria-label="相關資訊">
    <a href="?page=private-updates">私人更新管理</a>
    <a href={REPORT_URL} target="_blank" rel="noopener noreferrer">內容疑慮／下架聯絡 <ExternalLink size={13} aria-hidden="true"/></a>
    <a href="https://github.com/bossmbl-glitch/ro-simulator" target="_blank" rel="noopener noreferrer">資料站原始碼 <ExternalLink size={13} aria-hidden="true"/></a>
   </nav>
   {publicMode&&<p className="site-footer-note">本站使用內建圖示，不連線載入遊戲原站圖片，也不保存或發布遊戲原始圖片。</p>}
  </div>
 </footer>;
}
