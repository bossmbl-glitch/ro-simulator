/** 自訂選單（取代原生 select）的純邏輯：選項整理與鍵盤操作，供元件與單元測試共用。 */
export type MenuOption=readonly [value:string,label:string];
export type MenuGroup={label:string;options:ReadonlyArray<MenuOption>};
export type MenuEntry={value:string;label:string;group?:string};

/** 平面選項與分組選項合併成一份清單；分組只影響顯示，不影響鍵盤順序。 */
export function menuEntries(options:ReadonlyArray<MenuOption>=[],groups:ReadonlyArray<MenuGroup>=[]):MenuEntry[]{
 return [...options.map(([value,label])=>({value,label})),...groups.flatMap(group=>group.options.map(([value,label])=>({value,label,group:group.label})))];
}

export type MenuState={open:boolean;active:number};
export type MenuAction={type:'none'}|{type:'open';active:number}|{type:'move';active:number}|{type:'select';index:number}|{type:'close'};

/**
 * 依 WAI-ARIA select-only combobox：關閉時 ↓↑／Enter／空白／Home／End 開啟；
 * 開啟時 ↓↑ 移動、Home／End 到頭尾、PageUp／PageDown 跳 10 項、Enter／空白選定、Esc 或 Tab 關閉。
 * 字母鍵跳到下一個以該字開頭的選項。
 */
export function menuKey(state:MenuState,key:string,entries:readonly MenuEntry[],selected:number,alt=false):MenuAction{
 const last=entries.length-1;
 if(last<0)return {type:'none'};
 const base=selected<0?0:selected;
 if(!state.open){
  if(key==='ArrowDown'||key==='ArrowUp')return {type:'open',active:base};
  if(key==='Enter'||key===' ')return {type:'open',active:base};
  if(key==='Home')return {type:'open',active:0};
  if(key==='End')return {type:'open',active:last};
  return {type:'none'};
 }
 const active=state.active<0?base:state.active;
 switch(key){
  case 'ArrowDown':return alt?{type:'select',index:active}:{type:'move',active:Math.min(last,active+1)};
  case 'ArrowUp':return alt?{type:'select',index:active}:{type:'move',active:Math.max(0,active-1)};
  case 'Home':return {type:'move',active:0};
  case 'End':return {type:'move',active:last};
  case 'PageDown':return {type:'move',active:Math.min(last,active+10)};
  case 'PageUp':return {type:'move',active:Math.max(0,active-10)};
  case 'Enter':case ' ':return {type:'select',index:active};
  case 'Escape':case 'Tab':return {type:'close'};
 }
 if(key.length===1&&key.trim()){
  const ch=key.toLocaleLowerCase();
  for(let step=1;step<=entries.length;step++){
   const index=(active+step)%entries.length;
   if(entries[index].label.toLocaleLowerCase().startsWith(ch))return {type:'move',active:index};
  }
 }
 return {type:'none'};
}
