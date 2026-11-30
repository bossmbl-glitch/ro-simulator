import {useEffect,useState,type InputHTMLAttributes} from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>,'value'|'onChange'|'type'|'min'|'max'>{
 value:number;onNumber:(n:number)=>void;min?:number;max?:number;emptyValue?:number;
}
/** 數字欄位：輸入中允許清空與暫時的空白，離開欄位才還原成目前數值。 */
export function NumberInput({value,onNumber,min=0,max=1e9,emptyValue=min,...rest}:Props){
 const [text,setText]=useState(String(value));
 useEffect(()=>{
  setText(current=>current===''&&value===emptyValue||Number(current)===value&&current!==''?current:String(value));
 },[value,emptyValue]);
 return <input {...rest} type="text" inputMode={min<0?'text':'decimal'} autoComplete="off" value={text}
  onChange={e=>{
   const next=e.target.value.replace(/,/g,'');
   if(!(min<0?/^-?\d*\.?\d*$/:/^\d*\.?\d*$/).test(next))return;
   setText(next);
   const n=Number(next);
   onNumber(next===''||next==='-'||next==='.'||!Number.isFinite(n)?emptyValue:Math.min(max,Math.max(min,n)));
  }}
  onFocus={e=>e.currentTarget.select()}
  onBlur={()=>setText(String(value))}/>;
}
