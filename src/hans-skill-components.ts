import snapshot from './data/hans-20261229-skill-components.json' with {type:'json'};
type Component={base:number;levelGrowth:number;matchingCalls:number};
type Row={cooldown:number|null;component:Component|null};
const rows:Readonly<Record<string,Row>>=snapshot.skills;
/** Reference the separate SHA-pinned HANS skill registration, not current JERRY
 * rules. Return an isolated scalar only, never claim damage, hit count, legal
 * skill level, character stats, or DPS. A future mismatched catalog is unknown. */
export function hansSkillComponent(id:string,catalogSha:unknown,level:unknown){
 if(catalogSha!==snapshot.source.catalogSha256||!Object.hasOwn(rows,id))return null;
 const row=rows[id],component=row.component;
 const explicit=typeof level==='number'&&Number.isSafeInteger(level)&&level>0;
 const scalar=component&&explicit?component.base*(1+component.levelGrowth*(level-1)):null;
 const value=scalar!==null&&Number.isFinite(scalar)&&scalar<=Number.MAX_SAFE_INTEGER?scalar:null;
 return {source:snapshot.source,cooldown:row.cooldown,component,value};
}
