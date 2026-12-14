import {useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';

/** 卡片詳情的卡圖：點一下放大成全螢幕（手機可用），點任何地方、關閉鈕或按 Esc 收起。 */
export function CardImageZoom({src,alt,onError}:{src:string;alt:string;onError:()=>void}){
 const [open,setOpen]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const node=dialog.current;
  if(!node)return;
  if(open&&!node.open){
   if(typeof node.showModal==='function')node.showModal();
   else node.setAttribute('open','');
  }else if(!open&&node.open){
   if(typeof node.close==='function')node.close();
   else node.removeAttribute('open');
  }
 },[open]);
 useEffect(()=>{
  const node=dialog.current;
  if(!node||!open)return;
  // 卡片詳情本身也聽 Esc／Tab；放大圖開著時只關掉放大圖，不讓按鍵傳到詳情面板。
  const onKey=(event:KeyboardEvent)=>{
   event.stopPropagation();
   if(event.key==='Escape'){event.preventDefault();close()}
   else if(event.key==='Tab'){event.preventDefault();node.querySelector<HTMLButtonElement>('.card-zoom-close')?.focus()}
  };
  node.addEventListener('keydown',onKey);
  return ()=>node.removeEventListener('keydown',onKey);
 },[open]);
 const close=()=>{
  setOpen(false);
  trigger.current?.focus({preventScroll:true});
 };
 return <>
  <button ref={trigger} type="button" className="card-zoom-trigger" aria-label={'放大查看'+alt} title="點一下看大圖" onClick={()=>setOpen(true)}>
   <img loading="eager" decoding="async" referrerPolicy="no-referrer" src={src} alt={alt} className="card-image" onError={onError}/>
  </button>
  <dialog ref={dialog} className="card-zoom" aria-label={alt+'大圖'} onClick={close} onClose={()=>setOpen(false)}>
   {open&&<>
    <button type="button" className="card-zoom-close icon-button" aria-label="關閉大圖" onClick={close} autoFocus><X size={22} aria-hidden="true"/></button>
    <img src={src} alt={alt} referrerPolicy="no-referrer" decoding="async"/>
    <p className="card-zoom-hint">點任意處關閉</p>
   </>}
  </dialog>
 </>;
}
