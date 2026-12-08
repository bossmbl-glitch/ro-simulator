import {useEffect,useId,useRef,useState} from 'react';
import {formatPrice} from './format-price';
import {feedbackUrl} from './feedback';
import './card-price-report.css';

const sources = ['近期成交均價','拍賣掛價'] as const;
const taiwanDate = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

export function CardPriceReport({tradeKey,name}:{tradeKey:string;name:string}) {
 const [open,setOpen] = useState(false);
 return <>
  <button type="button" className="price-report-trigger" aria-haspopup="dialog" aria-label={'回報價格：'+name}
   onClick={() => setOpen(true)}>回報價格</button>
  {open && <PriceReportDialog tradeKey={tradeKey} name={name} onClose={() => setOpen(false)}/>}
 </>;
}

function PriceReportDialog({tradeKey,name,onClose}:{tradeKey:string;name:string;onClose:()=>void}) {
 const dialog = useRef<HTMLDialogElement>(null);
 const draft = useRef<HTMLTextAreaElement>(null);
 const title = useId();
 const [price,setPrice] = useState('');
 const [source,setSource] = useState('');
 const [today] = useState(taiwanDate);
 const [date,setDate] = useState(today);
 const [ready,setReady] = useState(false);
 const [copyStatus,setCopyStatus] = useState('');
 const points = Number(price);
 const valid = points > 0 && Number.isSafeInteger(points*10) && sources.some(value => value === source) && !!date && date <= today;

 useEffect(() => {dialog.current?.showModal()},[]);
 useEffect(() => {if (ready) draft.current?.focus()},[ready]);

 const [cardId,plus,lap] = tradeKey.split(':');
 const context = new URL(location.pathname,location.origin);
 context.search = new URLSearchParams({page:'cards',detail:'card:'+cardId,price_report:tradeKey,price_points:String(points),price_source:source,price_date:date}).toString();
 if (plus !== '0') context.searchParams.set('plus',plus);
 if (lap) context.searchParams.set('lap',lap);
 const report = ['卡價更新',name,'版本識別碼 '+tradeKey,source+' '+points+' 點／張',date].join('\n');
 const formHref = feedbackUrl(context.href,Number(cardId));
 const copyReport = async () => {
  try {
   await navigator.clipboard.writeText(report);
   setCopyStatus('已複製回報內容。');
  } catch {
   setCopyStatus('請手動複製上方的回報內容。');
  }
 };

 return <dialog className="price-report-dialog" ref={dialog} aria-labelledby={title} onClose={onClose}>
  <header><h2 id={title}>回報卡片價格</h2><button type="button" onClick={() => dialog.current?.close()}>關閉</button></header>
  <p><strong>{name}</strong></p>
  {ready ? <div className="price-report-fields">
   <p>{formHref ? '請在回報表單填寫簡述「卡價更新」，貼上回報內容到詳細情況，並可附拍賣截圖。' : '本站的回報表單尚未連接。你可以先複製這份回報內容。'}</p>
   <label>回報內容<textarea ref={draft} rows={5} readOnly value={report} onFocus={event => event.currentTarget.select()}/></label>
   <div role="status">{copyStatus}</div>
   <footer>
    <button type="button" onClick={() => {setReady(false);setCopyStatus('')}}>返回修改</button>
    {formHref ? <a className="price-report-primary" href={formHref}
     target="_blank" rel="noopener noreferrer" onClick={copyReport}>複製並開啟回報表單</a>
     : <button type="button" className="price-report-primary" onClick={copyReport}>複製回報內容</button>}
   </footer>
  </div> : <form className="price-report-fields" onSubmit={event => {
   event.preventDefault();
   if (valid) setReady(true);
  }}>
   <label>單張價格（點）<input type="number" inputMode="decimal" min="0.1" max="900719925474099" step="0.1" required
    value={price} onChange={event => setPrice(event.target.value)} placeholder="例如 4199000"/></label>
   {points > 0 && <output aria-live="polite">{formatPrice(points)} 點／張</output>}
   <label>價格來源<select required value={source} onChange={event => setSource(event.target.value)}>
    <option value="">請選擇</option>
    {sources.map(value => <option key={value}>{value}</option>)}
   </select></label>
   <label>看到價格的日期<input type="date" required max={today} value={date} onChange={event => setDate(event.target.value)}/></label>
   <p>請填單張價格。{formHref ? '回報核對後會更新維基物價和自動配卡的價格。' : '本站目前只提供複製回報內容。'}</p>
   <footer><button type="submit" className="price-report-primary" disabled={!valid}>產生回報內容</button></footer>
  </form>}
 </dialog>;
}
