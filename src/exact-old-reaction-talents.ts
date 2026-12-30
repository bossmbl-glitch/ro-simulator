/** Same-source historical 0.28.31 free-skill trigger trace.
 * Independent per-skill activation gates and explicit random/aim receipts.
 * A triggered cast is not itself a hit or a damage amount. */
export const OLD_REACTION_SOURCE={version:'0.28.31',soulSha:'111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c',serverVerified:false,offsets:{parameters:807252,basicGuard:3458800,hitCallback:3530090,cooldown:3529883,freeCast:3529743,fireBoosted:3234654,nodeRegistration:3531098}};
const definitions=[
 {nodeId:'knight.1.s2af',skill:'spear_boomerang',mult:.1558,offset:3544772},
 {nodeId:'crusader.1.s1af',skill:'holy_cross',mult:.2639,offset:3555584},
 {nodeId:'wizard.0.s2bf',skill:'fire_pillar',mult:.131,offset:3565306},
 {nodeId:'sage.1.s1af',skill:'earth_spike',mult:.1724,offset:3578210},
 {nodeId:'bard.0.s1af',skill:'arrow_vulcan',mult:.2419,offset:3871690},
 {nodeId:'priest.1.s1af',skill:'benedictio',mult:.0626,offset:3885058},
 {nodeId:'monk.0.s2af',skill:'finger_offensive',mult:.2819,offset:3893543},
 {nodeId:'assassin.0.s1af',skill:'sonic_blow',mult:.1467,offset:3902831},
 {nodeId:'rogue.1.s1bf',skill:'divest_weapon',mult:.6,offset:3915485},
 {nodeId:'blacksmith.0.s1af',skill:'axe_tornado',mult:.36,offset:3922664}
] as const;
export const oldReactionTalentDefinitions=()=>definitions.map(x=>({...x,baseChance:.12,rankStep:.02,chanceCap:.3,gateSeconds:.4}));
type Selected={nodeId:string;/** actual owned skill instance rank, not talent rank; null = not owned */ownedRank:number|null};
type Parent={id:string;time:number;src:string;part?:string;target:string};
type Receipt={parentId:string;nodeId:string;/** must include draw even if gate closed: RNG evaluated first */draw:number;aim?:'target'|'no-target'|'no-instance'|'unknown'};
type Input={version:string;soulSha:string;selected:readonly Selected[];parents:readonly Parent[];receipts:readonly Receipt[];completeStream:boolean};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export function replayExactOldReactionTalents(i:Input){
 if(!i||i.version!==OLD_REACTION_SOURCE.version||i.soulSha!==OLD_REACTION_SOURCE.soulSha||!Array.isArray(i.selected)||!Array.isArray(i.parents)||!Array.isArray(i.receipts)||typeof i.completeStream!=='boolean'||i.parents.length>100000||i.receipts.length>1000000)return null;
 const selected=new Map<string,Selected>();
 for(const x of i.selected){
  if(!x||selected.has(x.nodeId)||!definitions.some(d=>d.nodeId===x.nodeId)||x.ownedRank!==null&&(!Number.isInteger(x.ownedRank)||x.ownedRank<1||x.ownedRank>2147483647))return null;
  selected.set(x.nodeId,x);
 }
 const active=definitions.filter(d=>selected.has(d.nodeId));
 const receipts=new Map<string,Receipt>(),seen=new Set<string>(),used=new Set<string>(),gate=new Map<string,number>(),uncertainUntil=new Map<string,number>();
 const key=(parentId:string,nodeId:string)=>JSON.stringify([parentId,nodeId]);
 for(const r of i.receipts){
  if(!r||typeof r.parentId!=='string'||!r.parentId||!selected.has(r.nodeId)||!fin(r.draw)||r.draw>=1||r.aim!==undefined&&!['target','no-target','no-instance','unknown'].includes(r.aim))return null;
  const k=key(r.parentId,r.nodeId);if(receipts.has(k))return null;receipts.set(k,r);
 }
 let last=0,unknownGate=false;
 const decisions:{parentId:string;time:number;nodeId:string;skill:string;chance:number;damageScale:number;status:'roll-miss'|'gate-closed'|'no-target'|'no-instance'|'free-cast'|'aim-unknown'|'receipt-unknown'|'gate-unknown';nextReady:number|null}[]=[];
 for(const p of i.parents){
  if(!p||typeof p.id!=='string'||!p.id||seen.has(p.id)||!fin(p.time)||p.time<last||typeof p.src!=='string'||typeof p.target!=='string'||!p.target||p.part!==undefined&&typeof p.part!=='string')return null;
  seen.add(p.id);last=p.time;
  if(p.part||!p.src.startsWith('atk_'))continue;
  for(const d of active){
   const x=selected.get(d.nodeId)!;
   const chance=Math.min(.3,.12+(x.ownedRank===null?0:x.ownedRank-1)*.02),k=key(p.id,d.nodeId),r=receipts.get(k);
   const ready=gate.get(d.skill)??-99,base={parentId:p.id,time:p.time,nodeId:d.nodeId,skill:d.skill,chance,damageScale:d.mult};
   if(!r){unknownGate=true;uncertainUntil.set(d.skill,p.time+.4);decisions.push({...base,status:'receipt-unknown',nextReady:null});continue;}
   used.add(k);
   if(r.draw>=chance){if(r.aim!==undefined)return null;decisions.push({...base,status:'roll-miss',nextReady:ready+.4});continue;}
   if(p.time-ready<.4){if(r.aim!==undefined)return null;decisions.push({...base,status:'gate-closed',nextReady:ready+.4});continue;}
   if(p.time<(uncertainUntil.get(d.skill)??0)){uncertainUntil.set(d.skill,p.time+.4);decisions.push({...base,status:'gate-unknown',nextReady:null});continue;}
   gate.set(d.skill,p.time);
   decisions.push({...base,status:r.aim==='target'?'free-cast':r.aim==='no-target'?'no-target':r.aim==='no-instance'?'no-instance':'aim-unknown',nextReady:p.time+.4});
  }
 }
 if(used.size!==receipts.size)return null;
 const known=decisions.filter(x=>x.status==='free-cast').length;
 return {source:OLD_REACTION_SOURCE,scope:'historical trigger roll and free-cast gate only; aim/contact/child damage not inferred',decisions,gateUnresolved:unknownGate,knownFreeCasts:known,totalFreeCasts:i.completeStream&&!unknownGate&&!decisions.some(x=>x.status==='aim-unknown')?known:null,actualGameDps:null as null};
}
