/** Exact catalog registration lookup for navigation, not membership inference.
 * Includes stat-only set members which have no individual special effect. */
import type {CardOption} from './card-loadout.ts';
import {effectGroups,setCoverage,type EffectGroup} from './dummy-card-coverage.ts';
export type SetLink=Pick<ReturnType<typeof setCoverage>[number],'id'|'name'|'tiers'|'unit'|'members'>;
export function exactSetLinks(sets:readonly SetLink[],registrationId:number):SetLink[]{
 return sets.filter(s=>s.members.includes(registrationId));
}
export function statOnlySetGroups(options:readonly CardOption[],cardStep:number,sets:readonly SetLink[],specialGroups:readonly EffectGroup[]=effectGroups(options,cardStep)):EffectGroup[]{
 const memberIds=new Set(sets.flatMap(s=>s.members)),specialIds=new Set(specialGroups.map(g=>g.id));
 const groups=new Map<number,CardOption[]>();
 for(const card of options){
  const id=card.card.id%cardStep;
  if(!memberIds.has(id)||specialIds.has(id))continue;
  const list=groups.get(id)??[];
  if(!list.some(other=>other.key===card.key))list.push(card);
  groups.set(id,list);
 }
 return [...groups].map(([id,versions])=>({id,base:id,versions,defaultCard:versions.find(v=>v.lap===6&&!v.plus&&!v.card.raidVariant)??versions[0]}))
  .sort((a,b)=>a.defaultCard.card.name.localeCompare(b.defaultCard.card.name,'zh-TW'));
}
