import {useEffect,useState} from 'react';
import type {SkillCatalog} from './skills';
/** One upstream skill catalog fetch, enabled only when a consumer needs it.
 * Keep the source on role workspace while changing schemes, not one fetch per
 * independently mounted damage view. */
export function useRoleSkillSource(enabled:boolean){
 const [catalog,setCatalog]=useState<SkillCatalog|null>(null),[error,setError]=useState(false);
 useEffect(()=>{
  if(!enabled||catalog||error)return;
  const controller=new AbortController();
  fetch(import.meta.env.BASE_URL+'data/skills.json?schema=1',{signal:controller.signal,cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Skills unavailable');return r.json()})
   .then((data:SkillCatalog)=>{if(data.server!=='hans'||data.schemaVersion!==1||!Array.isArray(data.jobs)||!Array.isArray(data.skills)||!data.source?.sha256)throw Error('Invalid skill registry');setCatalog(data)})
   .catch(e=>{if(e.name!=='AbortError')setError(true)});
  return ()=>controller.abort();
 },[enabled,catalog,error]);
 return {catalog,error};
}
