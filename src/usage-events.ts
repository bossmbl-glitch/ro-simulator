// Pure mapping from two View snapshots to anonymous feature keys (see data/usage-features.json).
// No query text, ids or personal data are ever part of a key.
export type UsageView={page:string;slot:string;job:string;tier:string;source:string;query:string;attr:string;mode:string;stageType:string;detail:string|null;stage:string|null;skillId:string|null;t:string};

export function usageEvents(prev:UsageView|null,next:UsageView):string[]{
 const out:string[]=[];
 if(!prev||prev.page!==next.page)out.push('page:'+next.page);
 if(next.detail&&next.detail!==prev?.detail){
  const kind=next.detail.split(':')[0].replace('card-base','card');
  if(kind==='item'||kind==='card'||kind==='monster')out.push('detail:'+kind);
 }
 if(prev&&next.query.trim()&&next.query!==prev.query&&!prev.query.trim())out.push('search:'+next.page);
 // 只算同一頁內切換檢視；從別頁進卡片頁時 mode 由 list 改成 gs 不算一次使用。
 if(prev&&prev.page===next.page&&next.mode!==prev.mode&&(next.mode==='gs'||next.mode==='stages'||next.mode==='sets'))out.push('mode:'+next.mode);
 if(prev&&next.stage&&next.stage!==prev.stage)out.push('stage:open');
 if(prev&&next.skillId&&next.skillId!==prev.skillId)out.push('skills:open');
 if(prev&&next.page==='talents'&&next.t&&next.t!==prev.t)out.push('talents:build');
 if(prev){
  for(const k of ['slot','job','tier','source','attr','stageType'] as const){
   if(next[k]!==prev[k]&&next[k]!=='all')out.push('filter:'+k);
  }
 }
 return out;
}
