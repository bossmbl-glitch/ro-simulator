import {useEffect,useId,useRef,useState} from 'react';
import type {CardOption} from './card-loadout';

export function LoadoutCardEffects({card,fallback,versions,label}:{
 card:CardOption|undefined;fallback:string;versions?:readonly {card:CardOption;label:string}[];label?:string;
}) {
 const id = useId();
 const trigger = useRef<HTMLButtonElement>(null);
 const panel = useRef<HTMLSpanElement>(null);
 const closeTimer = useRef<number|undefined>(undefined);
 const [open,setOpen] = useState(false);

 function position() {
  const anchor = trigger.current?.getBoundingClientRect();
  const popup = panel.current;
  if (!anchor || !popup) return;
  const edge = 10;
  const gap = 6;
  const width = popup.offsetWidth;
  const height = popup.offsetHeight;
  const bottom = window.innerHeight-edge;
  const below = anchor.bottom+gap;
  const above = anchor.top-gap-height;
  const top = below+height <= bottom || above < edge ? below : above;
  popup.style.left = Math.max(edge,Math.min(anchor.left,window.innerWidth-width-edge))+'px';
  popup.style.top = Math.max(edge,Math.min(top,bottom-height))+'px';
 }

 useEffect(() => {
  if (!open) return;
  window.addEventListener('resize',position);
  window.addEventListener('scroll',position,true);
  return () => {
   window.removeEventListener('resize',position);
   window.removeEventListener('scroll',position,true);
  };
 },[open]);
 useEffect(() => () => window.clearTimeout(closeTimer.current),[]);

 if (!card) return fallback;
 const name = label ?? card.name;
 const groups = versions ?? [{card,label:''}];
 return <>
  <button ref={trigger} type="button" className="loadout-card-effects-trigger" popoverTarget={id}
   aria-label={name+'，查看效果'}
   onPointerEnter={event => {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(closeTimer.current);
    if (!panel.current?.matches(':popover-open')) panel.current?.showPopover?.();
   }}
   onPointerLeave={event => {
    if (event.pointerType !== 'mouse') return;
    closeTimer.current = window.setTimeout(() => panel.current?.hidePopover?.(),160);
   }}>{name}</button>
  <span ref={panel} id={id} popover="auto" className="loadout-card-effects"
   role="region" aria-label={name+'的效果'} tabIndex={0}
   onToggle={event => {
    const visible = event.newState === 'open';
    if (visible) position();
    setOpen(visible);
   }}
   onPointerEnter={() => window.clearTimeout(closeTimer.current)}
   onPointerLeave={event => {if (event.pointerType === 'mouse') panel.current?.hidePopover();}}>
   <strong>{name}</strong>
   {groups.map(({card:version,label})=>{
    const effects = [...new Set([...version.lines,...version.special])];
    return <span key={version.key} className="loadout-card-effects-version">
     {label&&<b>{label}</b>}
     {effects.length ? effects.map(effect => <span key={effect}>{effect}</span>) : <span>此版本的效果尚無資料。</span>}
    </span>;
   })}
  </span>
 </>;
}
