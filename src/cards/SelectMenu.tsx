import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import type {CSSProperties,KeyboardEvent as ReactKeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {Check,ChevronDown} from 'lucide-react';
import {lockPageScroll} from '../FilterSheet';
import {menuEntries,menuKey} from '../select-menu';
import type {MenuGroup,MenuOption} from '../select-menu';

const SHEET_QUERY='(max-width: 1023px)';

/*
 * 手機底部選單開啟時會推入一筆同網址的歷史紀錄，讓 Android 返回鍵只關閉選單。
 * 這個監聽在模組載入時註冊，早於頁面其他 popstate 監聽，選單相關的 popstate 不會傳給頁面（避免重讀網址或關掉外層篩選面板）。
 */
let sheetPop:null|(()=>void)=null;
const swallowed:Array<(()=>void)|undefined>=[];
if(typeof window!=='undefined')window.addEventListener('popstate',event=>{
 if(swallowed.length){event.stopImmediatePropagation();swallowed.shift()?.();return;}
 if(sheetPop){const close=sheetPop;sheetPop=null;event.stopImmediatePropagation();close();return;}
 // 選單關閉後留下的同網址紀錄只在按「下一頁」時才會回到；直接再退一筆，不讓頁面停在重複紀錄上。
 if((history.state as {selectMenu?:boolean}|null)?.selectMenu){event.stopImmediatePropagation();swallowed.push(undefined);history.back();}
});
/** 退回選單推入的那筆歷史紀錄；退回完成後才執行 after（例如套用選值）。 */
function popMenuEntry(after?:()=>void){swallowed.push(after);history.back();}

/**
 * 與深色主題一致的自訂下拉選單（WAI-ARIA select-only combobox＋listbox）。
 * 桌機貼齊觸發鈕向下（空間不足時向上）展開；手機（≤1023px）改為底部面板，有標題、可捲動、點背景／Esc／返回鍵關閉，焦點回到觸發鈕。
 * name 為與畫面標籤不同的無障礙名稱（例如畫面寫「屬性」、讀成「關卡屬性」）。
 * 外層篩選面板、詳情視窗看到 [data-select-menu-open] 時，Esc／Tab 先讓給選單。
 */
export function SelectMenu({label,name,value,options,groups,onChange,className,showLabel=true}:{
 label:string;name?:string;value:string;options?:ReadonlyArray<MenuOption>;groups?:ReadonlyArray<MenuGroup>;onChange:(value:string)=>void;className?:string;showLabel?:boolean;
}){
 const id=useId();
 const entries=menuEntries(options,groups);
 const selected=entries.findIndex(entry=>entry.value===value);
 const [open,setOpen]=useState(false);
 const [active,setActive]=useState(-1);
 const [sheet,setSheet]=useState(false);
 const [place,setPlace]=useState<CSSProperties>({position:'fixed',top:0,left:0,visibility:'hidden'});
 const trigger=useRef<HTMLButtonElement>(null);
 const list=useRef<HTMLDivElement>(null);
 const pushed=useRef(false);
 const listId=id+'-list',labelId=id+'-label';
 const optionId=(index:number)=>id+'-opt-'+index;

 const finish=(after?:()=>void,focus=true)=>{
  setOpen(false);setActive(-1);
  if(focus)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  if(pushed.current){
   pushed.current=false;sheetPop=null;
   // 先退回選單推入的歷史紀錄，再套用選值，選值產生的網址才會接在原本那筆後面。
   popMenuEntry(after);
   return;
  }
  after?.();
 };
 const choose=(index:number)=>{
  const entry=entries[index];
  finish(entry&&entry.value!==value?()=>onChange(entry.value):undefined);
 };
 const openMenu=(index:number)=>{
  if(!entries.length)return;
  const mobile=matchMedia(SHEET_QUERY).matches;
  setSheet(mobile);setActive(index);setOpen(true);
  if(mobile){
   history.pushState({...history.state,selectMenu:true},'',location.href);
   pushed.current=true;
   sheetPop=()=>{pushed.current=false;setOpen(false);setActive(-1);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));};
  }
 };

 // 卸載時（例如換頁）收掉推入的歷史紀錄。
 useEffect(()=>()=>{if(pushed.current){pushed.current=false;sheetPop=null;popMenuEntry();}},[]);

 useLayoutEffect(()=>{
  if(!open||sheet){setPlace({position:'fixed',top:0,left:0,visibility:'hidden'});return;}
  const position=()=>{
   const rect=trigger.current?.getBoundingClientRect();
   if(!rect)return;
   const below=innerHeight-rect.bottom-8,above=rect.top-8;
   const up=below<200&&above>below;
   const maxHeight=Math.max(120,Math.min(360,up?above:below));
   setPlace({position:'fixed',left:Math.max(8,Math.min(rect.left,innerWidth-Math.max(rect.width,180)-8)),minWidth:Math.max(rect.width,180),maxWidth:Math.max(rect.width,Math.min(420,innerWidth-16)),maxHeight,
    ...(up?{bottom:innerHeight-rect.top+4}:{top:rect.bottom+4})});
  };
  position();
  addEventListener('resize',position);addEventListener('scroll',position,true);
  return ()=>{removeEventListener('resize',position);removeEventListener('scroll',position,true);};
 },[open,sheet]);

 useEffect(()=>{
  if(!open)return;
  const release=sheet?lockPageScroll():undefined;
  if(sheet)list.current?.focus({preventScroll:true});
  const outside=(event:PointerEvent)=>{
   const target=event.target as Node;
   if(!trigger.current?.contains(target)&&!list.current?.contains(target))finish(undefined,false);
  };
  if(!sheet)document.addEventListener('pointerdown',outside,true);
  return ()=>{release?.();document.removeEventListener('pointerdown',outside,true);};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open,sheet]);

 useEffect(()=>{
  // 只捲動選單本身，不用 scrollIntoView（避免連帶捲動整頁）。
  const el=open&&active>=0?document.getElementById(optionId(active)):null,box=list.current;
  if(el&&box){
   const r=el.getBoundingClientRect(),b=box.getBoundingClientRect();
   if(r.top<b.top)box.scrollTop-=b.top-r.top;else if(r.bottom>b.bottom)box.scrollTop+=r.bottom-b.bottom;
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open,active,place]);

 const onKey=(event:ReactKeyboardEvent)=>{
  const action=menuKey({open,active},event.key,entries,selected,event.altKey);
  if(action.type==='none')return;
  // 桌機焦點留在觸發鈕，Tab 照常移到下一個控制項；手機底部面板的焦點在面板內，Tab 關閉後回到觸發鈕，不跳出外層篩選面板或詳情視窗。
  const nativeTab=event.key==='Tab'&&!sheet;
  if(!nativeTab)event.preventDefault();
  event.stopPropagation();
  if(action.type==='open')openMenu(action.active);
  else if(action.type==='move')setActive(action.active);
  else if(action.type==='select')choose(action.index);
  else finish(undefined,!nativeTab);
 };

 const current=entries[selected];
 const nameProps=name?{'aria-label':name}:{'aria-labelledby':labelId};
 const option=(index:number)=>{
  const entry=entries[index];
  return <div key={entry.value} id={optionId(index)} role="option" aria-selected={index===selected} data-value={entry.value}
   className={'select-menu-option'+(index===active?' is-active':'')+(index===selected?' is-selected':'')}
   onPointerMove={()=>{if(active!==index)setActive(index);}} onClick={()=>choose(index)}>
   <span>{entry.label}</span>{index===selected&&<Check size={17} aria-hidden="true"/>}
  </div>;
 };
 // 連續同組的選項包成 role=group，組名由螢幕閱讀器讀出（對應原生 optgroup）。
 const runs:Array<{group?:string;start:number;indexes:number[]}>=[];
 entries.forEach((entry,index)=>{
  const last=runs[runs.length-1];
  if(last&&last.group===entry.group)last.indexes.push(index);else runs.push({group:entry.group,start:index,indexes:[index]});
 });
 const listbox=<div ref={list} id={listId} role="listbox" {...nameProps} tabIndex={-1}
  aria-activedescendant={sheet&&active>=0?optionId(active):undefined} onKeyDown={onKey}
  className={'select-menu-list'+(sheet?' is-sheet':'')} style={sheet?undefined:place}>
  {runs.map(run=>run.group?<div key={'g'+run.start} role="group" aria-labelledby={id+'-g'+run.start}>
   <div id={id+'-g'+run.start} className="select-menu-group">{run.group}</div>{run.indexes.map(option)}
  </div>:run.indexes.map(option))}
 </div>;

 return <div className={'catalog-select'+(className?' '+className:'')} data-select-menu-open={open||undefined}>
  <span id={labelId} className={showLabel?undefined:'card-sr-only'} onClick={()=>trigger.current?.focus()}>{label}</span>
  <button ref={trigger} type="button" role="combobox" className="select-trigger" data-value={value} {...nameProps} aria-haspopup="listbox"
   aria-expanded={open} aria-controls={open?listId:undefined} aria-activedescendant={open&&!sheet&&active>=0?optionId(active):undefined}
   onClick={()=>open?finish():openMenu(selected<0?0:selected)} onKeyDown={onKey}>
   <span className="select-trigger-value">{current?.label??'—'}</span>
  </button>
  <ChevronDown aria-hidden="true" size={16}/>
  {open&&createPortal(sheet?<div className="select-menu-backdrop" onClick={event=>{if(event.target===event.currentTarget)finish();}}>
   <section className="select-menu-sheet" role="dialog" aria-modal="true" aria-labelledby={labelId+'-sheet'}>
    <header className="select-menu-head"><span className="sheet-grab" aria-hidden="true"/><h2 id={labelId+'-sheet'}>{label}</h2></header>
    {listbox}
   </section>
  </div>:listbox,document.body)}
 </div>;
}
