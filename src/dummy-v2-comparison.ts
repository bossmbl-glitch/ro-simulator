import type {Diagnostics} from './dummy-v2-diagnostics.ts';

type Counted={damage:number;hits:number};
function compare(jerry?:Counted,reference?:Counted){
 return {jerry,reference,delta:jerry&&reference?{
  damage:reference.damage-jerry.damage,hits:reference.hits-jerry.hits,
 }:null};
}

// Same scene and scope only. Missing event groups do not establish why an effect is absent.
export function compareDiagnosticScope(data:Diagnostics,scope:'all'|'main'){
 const a=data.jerry[scope],b=data.reference[scope];
 const jerry=new Map(a.groups.map(g=>[g.source,g]));
 const reference=new Map(b.groups.map(g=>[g.source,g]));
 const sources=new Set([...jerry.keys(),...reference.keys()]);
 return {incomplete:a.incomplete||b.incomplete,total:compare(a,b),
  rows:Array.from(sources,source=>({source,...compare(jerry.get(source),reference.get(source))}))};
}
