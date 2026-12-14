import {useState} from 'react';

const PRICE_KEY='ro-fusion-prices';
type Prices=Record<string,number>;

function loadPrices():Prices{
 try{return JSON.parse(localStorage.getItem(PRICE_KEY)||'{}')||{};}catch{return {};}
}

export function useFusionPrices(){
 const [prices,setPrices]=useState(loadPrices);
 function setPrice(id:number,raw:string){
  const value=Number(raw.replace(/[^\d]/g,''));
  const next=loadPrices();
  if(value>0)next[id]=value;else delete next[id];
  setPrices(next);
  try{localStorage.setItem(PRICE_KEY,JSON.stringify(next));}catch{}
 }
 return {prices,setPrice};
}
