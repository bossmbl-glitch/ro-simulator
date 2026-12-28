import {assertKey,canonicalJson,immutableJson} from './version-core.ts';
export type SimulationProfile<T>=Readonly<{
 id:string;name:string;rulesVersionId:string;draft:T;
 snapshots:readonly {id:string;at:string;draft:T;rulesVersionId:string}[];
}>;
export type SimulationWorkspace<T>=Readonly<{schemaVersion:1;activeId:string|null;profiles:Readonly<Record<string,SimulationProfile<T>>>;unassignedDraft?:T}>;
export function createSimulationWorkspace<T>():SimulationWorkspace<T>{return immutableJson({schemaVersion:1,activeId:null,profiles:{}});}
export function saveSimulationProfile<T>(workspace:SimulationWorkspace<T>,id:string,name:string,rulesVersionId:string,draft:T):SimulationWorkspace<T>{
 assertKey(id);assertKey(rulesVersionId);
 if(!name.trim()||name.length>80)throw Error('Profile name must contain 1–80 characters');
 return immutableJson({...workspace,activeId:id,profiles:{...workspace.profiles,[id]:{id,name:name.trim(),rulesVersionId,draft,snapshots:workspace.profiles[id]?.snapshots??[]}}});
}
export function selectSimulationProfile<T>(workspace:SimulationWorkspace<T>,id:string|null):SimulationWorkspace<T>{
 if(id!==null&&!Object.hasOwn(workspace.profiles,id))throw Error('Unknown simulation profile');
 return immutableJson({...workspace,activeId:id});
}
/** Save the outgoing editor before changing identity, including the unnamed workspace. */
export function captureSimulationDraft<T>(workspace:SimulationWorkspace<T>,draft:T):SimulationWorkspace<T>{
 const p=workspace.activeId?workspace.profiles[workspace.activeId]:undefined;
 return p?saveSimulationProfile(workspace,p.id,p.name,p.rulesVersionId,draft):immutableJson({...workspace,unassignedDraft:draft});
}
export function switchSimulationDraft<T>(workspace:SimulationWorkspace<T>,id:string|null,draft:T){
 const captured=captureSimulationDraft(workspace,draft);
 const next=selectSimulationProfile(captured,id);
 return {workspace:next,draft:id?next.profiles[id].draft:next.unassignedDraft??draft};
}
export function snapshotSimulationProfile<T>(workspace:SimulationWorkspace<T>,id:string,snapshotId:string,at:string,draft:T):SimulationWorkspace<T>{
 const profile=workspace.profiles[id];assertKey(snapshotId);
 if(!profile||!Number.isFinite(Date.parse(at)))throw Error('Invalid snapshot');
 if(profile.snapshots.some(s=>s.id===snapshotId))throw Error('Duplicate snapshot ID');
 return immutableJson({...workspace,profiles:{...workspace.profiles,[id]:{...profile,draft,
  snapshots:[...profile.snapshots,{id:snapshotId,at,draft,rulesVersionId:profile.rulesVersionId}]}}});
}
export function isSimulationWorkspace<T>(value:unknown,validDraft:(draft:unknown)=>draft is T):value is SimulationWorkspace<T>{
 try{
  canonicalJson(value);
  const w=value as SimulationWorkspace<T>;
  return w?.schemaVersion===1&&(w.unassignedDraft===undefined||validDraft(w.unassignedDraft))&&(w.activeId===null||typeof w.activeId==='string')&&!!w.profiles&&typeof w.profiles==='object'&&!Array.isArray(w.profiles)&&
   (w.activeId===null||Object.hasOwn(w.profiles,w.activeId))&&Object.entries(w.profiles).every(([id,p])=>{
    assertKey(id);assertKey(p.rulesVersionId);
    return p.id===id&&typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=80&&validDraft(p.draft)&&Array.isArray(p.snapshots)&&
     new Set(p.snapshots.map(s=>s.id)).size===p.snapshots.length&&p.snapshots.every(s=>{
      assertKey(s.id);assertKey(s.rulesVersionId);return typeof s.at==='string'&&Number.isFinite(Date.parse(s.at))&&validDraft(s.draft);
     });
   });
 }catch{return false;}
}
