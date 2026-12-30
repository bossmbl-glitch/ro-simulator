import type {TalentCatalog} from './talents.ts';
import {selectedTalentEventFacts} from './selected-talent-event-reference.ts';
import {replayHistoricalStatus,STATUS_SOURCE} from './historical-status-scheduler.ts';
type Event=Parameters<typeof replayHistoricalStatus>[1][number];
type ModeledRow={id:string;src:string;time:number;target:string|null;damage:number|null;status:string};
const bleeding:Record<string,{node:string;fraction:number}>={sonic_blow:{node:'assassin.0.s1a3',fraction:.15},grimtooth:{node:'assassin.0.s2a2',fraction:.2},chain_combo:{node:'monk.1.s1b3',fraction:.15},blitz_beat:{node:'hunter.0.steel_crow',fraction:.15}};
/** Separate hypothetical ordinary-hit bleed sample. No observed complete parent,
 * and no card/other-bleed contributions. Fixed .5 sec frame grid, live frames
 * may differ. Never merged into native battle totals. */
export function projectIndependentSkillBleed(i:{talentCatalog:TalentCatalog;packedTalent:string;job:string;skill:string;duration:number;dotBonusPercent:number;ledger:readonly ModeledRow[]}){
 const b=bleeding[i.skill];
 if(!b||!Number.isFinite(i.duration)||i.duration<=0||i.duration>120||!Number.isFinite(i.dotBonusPercent)||i.dotBonusPercent<0)return null;
 const node=selectedTalentEventFacts(i.talentCatalog,i.job,i.packedTalent,i.skill).find(t=>t.nodeId===b.node);
 if(!node||!i.ledger.length||i.ledger.some(r=>r.src!==i.skill||r.damage===null||r.time<0||r.time>i.duration)||new Set(i.ledger.map(e=>e.id)).size!==i.ledger.length)return null;
 const targets=new Map<string,Event[]>();
 for(const r of i.ledger){if(r.status!=='hit-estimate'||!(r.damage!>0)||r.target===null)continue;
  const list=targets.get(r.target)??[];list.push({kind:'bleed',at:r.time,source:{skill:i.skill,part:'Sangrado (talento)'},rawHit:r.damage!,fraction:b.fraction*node.rank,dotDamage:i.dotBonusPercent/100});targets.set(r.target,list);}
 const ticks=[];
 for(const events of targets.values()){
  for(let at=.5;at<=i.duration;at+=.5)events.push({kind:'frame',at,dt:.5,hidden:false,petrifiedMultiplier:1,poisonVulnerability:0,burnCritMultiplier:1,hpBefore:1e30});
  events.sort((a,b)=>a.at-b.at||Number(a.kind==='frame')-Number(b.kind==='frame'));
  ticks.push(...replayHistoricalStatus(STATUS_SOURCE,events).ticks);
 }
 ticks.sort((a,b)=>a.at-b.at);
 if(!ticks.length)return null;
 const total=ticks.reduce((n,t)=>n+t.raw,0),first=ticks[0].at;
 return {total,first,dps:total/Math.max(1,i.duration-first),maxHit:Math.max(...ticks.map(t=>t.raw)),hits:ticks.length,actualDamage:null,countsTowardDps:false as const};
}
