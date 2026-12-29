import {assertKey,canonicalJson,immutableJson} from './version-core.ts';
import {isHistoricalDps,matchesHistory,type HistoricalDps} from './historical-dps.ts';
/** Snapshot values are what the simulator displayed at capture time, not a live game measurement. */
export type SimulationSnapshotResult=Readonly<{
 gs:Readonly<{basis:'model-estimate';value:number|null;scoredEquipment:number;availableEquipment:number;knownCards:number;unknownCardGs:boolean;partialGear:boolean}>;
 dps:HistoricalDps;
}>;
const count=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
export function isSimulationSnapshotResult(value:unknown):value is SimulationSnapshotResult{
 if(!value||typeof value!=='object')return false;
 const v=value as SimulationSnapshotResult,g=v.gs;
 return !!g&&g.basis==='model-estimate'&&count(g.scoredEquipment)&&count(g.availableEquipment)&&g.scoredEquipment<=g.availableEquipment&&
  count(g.knownCards)&&typeof g.unknownCardGs==='boolean'&&typeof g.partialGear==='boolean'&&
  (g.scoredEquipment===0&&g.knownCards===0?g.value===null:typeof g.value==='number'&&Number.isFinite(g.value)&&g.value>=0)&&
  isHistoricalDps(v.dps);
}
export function createSimulationSnapshotResult(gs:number,scoredEquipment:number,availableEquipment:number,knownCards:number,unknownCardGs:boolean,partialGear:boolean):SimulationSnapshotResult{
 const result:SimulationSnapshotResult={gs:{basis:'model-estimate',value:scoredEquipment||knownCards?gs:null,scoredEquipment,availableEquipment,knownCards,unknownCardGs,partialGear},
  dps:{status:'not-recorded',reason:'no-frozen-scenario'}};
 if(!isSimulationSnapshotResult(result))throw Error('Invalid snapshot result');
 return immutableJson(result);
}
export type SimulationProfile<T>=Readonly<{
 id:string;name:string;rulesVersionId:string;draft:T;
 snapshots:readonly {id:string;at:string;draft:T;rulesVersionId:string;result?:SimulationSnapshotResult}[];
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
export function snapshotSimulationProfile<T>(workspace:SimulationWorkspace<T>,id:string,snapshotId:string,at:string,draft:T,result?:SimulationSnapshotResult):SimulationWorkspace<T>{
 const profile=workspace.profiles[id];assertKey(snapshotId);
 if(!profile||!Number.isFinite(Date.parse(at)))throw Error('Invalid snapshot');
 if(profile.snapshots.some(s=>s.id===snapshotId))throw Error('Duplicate snapshot ID');
 if(result!==undefined&&(!isSimulationSnapshotResult(result)||!matchesHistory(result.dps,profile.rulesVersionId,draft)))throw Error('Invalid snapshot result');
 return immutableJson({...workspace,profiles:{...workspace.profiles,[id]:{...profile,draft,
  snapshots:[...profile.snapshots,{id:snapshotId,at,draft,rulesVersionId:profile.rulesVersionId,...(result?{result}:{})}]}}});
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
      assertKey(s.id);assertKey(s.rulesVersionId);return typeof s.at==='string'&&Number.isFinite(Date.parse(s.at))&&validDraft(s.draft)&&(s.result===undefined||(isSimulationSnapshotResult(s.result)&&matchesHistory(s.result.dps,s.rulesVersionId,s.draft)&&(s.result.dps.status!=='recorded-model'||s.result.dps.engine==='rolling-cutter-dummy-v1'||s.rulesVersionId===p.rulesVersionId)));
     });
   });
 }catch{return false;}
}
