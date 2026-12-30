import {loadDefaultProfessionDisplay} from './default-profession-display';
import {useEffect,useState} from 'react';
import {localizeTalentCatalog,type HANSNames} from './talent-zh';
import type {TalentCatalog} from './talents';

let catalogRequest:Promise<TalentCatalog>|undefined;
function loadTalentCatalog() {
 const load = (path:string)=>fetch(import.meta.env.BASE_URL+'data/'+path).then(response=>{
  if(!response.ok)throw Error(path+': '+response.status);
  return response.json();
 });
 catalogRequest ??= Promise.all([load('talents.json') as Promise<TalentCatalog>,load('skills.json') as Promise<HANSNames>])
  .then(([talents,skills])=>{
   if(talents.server!=='hans'||talents.jobs?.length!==40||skills.server!=='hans')
    throw Error('HANS 天賦或官方技能翻譯資料不完整');
   return localizeTalentCatalog(talents,skills);
  }).catch(error=>{
   catalogRequest=undefined;
   throw error;
  });
 return catalogRequest;
}

let displayRequest:Promise<TalentCatalog>|undefined;
function loadDisplayTalentCatalog(){
 displayRequest??=loadDefaultProfessionDisplay().then(({skills,talents})=>localizeTalentCatalog(talents,skills)).catch(error=>{displayRequest=undefined;throw error;});
 return displayRequest;
}
export function useTalentCatalog(enabled=true,display=false) {
 const [data,setData]=useState<TalentCatalog|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{
  if(!enabled||data)return;
  let active=true;
  void (display?loadDisplayTalentCatalog():loadTalentCatalog()).then(result=>{if(active){setError('');setData(result);}})
   .catch(()=>{if(active)setError('天賦與技能名稱資料載入失敗，請稍後重新整理。');});
  return ()=>{active=false;};
 },[enabled,data,display]);
 return {data,error};
}
