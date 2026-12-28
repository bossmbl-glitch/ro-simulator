import type {Diagnostics} from './dummy-v2-diagnostics.ts';
import {dummyV2Sources} from './dummy-v2-report.ts';

// The ledger permits the exact end time. Only the last interval includes its right endpoint.
export function damageTimeline(run:Diagnostics['jerry'],scope:'all'|'main',duration:number){
 if(!Number.isFinite(duration)||duration<1||duration>120||run.events.length>20000)return null;
 const summary=run[scope],width=5;
 const bins=Array.from({length:Math.ceil(duration/width)},(_,i)=>({
  start:i*width,end:Math.min((i+1)*width,duration),damage:0,hits:0,
 }));
 const sources=new Map(dummyV2Sources.map(source=>[source,0]));
 let hits=0;
 for(const {time,target,source,damage} of run.events){
  if(!Number.isFinite(time)||time<0||time>duration||!Number.isInteger(target)||target<0||target>=12||
     !sources.has(source)||!Number.isFinite(damage)||damage<=0)return null;
  if(scope==='main'&&target!==0)continue;
  const bin=bins[Math.min(Math.floor(time/width),bins.length-1)];
  bin.damage+=damage;
  bin.hits++;
  hits++;
  sources.set(source,sources.get(source)!+damage);
 }
 // Match the report's addition order even if events arrived out of time order.
 const damage=[...sources.values()].reduce((sum,value)=>sum+value,0);
 if(!Number.isFinite(damage)||damage!==summary.damage||hits!==summary.hits)return null;
 return {bins,damage,hits,incomplete:summary.incomplete};
}
