import {releaseCardEvidence,type GameReleaseSnapshot,type ReleaseBundle} from './game-release-data.ts';
import {effectRegistryStatus} from './effect-v3-coverage-registry.ts';
import {hasReleaseCardCalculation} from './game-release-effect-rules.ts';
import {isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const changed=new Set([4145,4533,4601,4603,4980,4981,4982,4983,4984,4985,4986,4987]);
const paramsChanged=new Set([4143,4145,4456,4534,4601,4980,4983,4985]);
const added=new Set([4693,4694,4695,4696,4697,4699,4700,4701,4702,4703,4704,4705,4706,4707,4708]);
/** Requires hash-verified source packs. Evidence metadata, never a new
 * battle model or permission to apply a known old ability to a new version. */
export function checkpointCardCoverage(s:GameReleaseSnapshot,catalog:ReleaseBundle,mechanics:ReleaseBundle){
 if(!isJerryReferenceCheckpoint(s))return null;
 const c=catalog['public/data/catalog.json'],a=mechanics['src/data/hans-card-abilities.json'],g=mechanics['src/data/hans-card-sets.json'],d=mechanics['src/data/hans-mvp-descriptions.json'];
 if(!record(c)||!Array.isArray(c.cards)||c.cards.length!==482||!record(a)||Object.keys(a).length!==170||!record(g)||!Array.isArray(g.sets)||g.sets.length!==17||!record(g.special)||Object.keys(g.special).length!==61||!record(d)||!record(d.descriptions)||Object.keys(d.descriptions).length!==109)return null;
 const ids=new Set<number>();
 for(const row of c.cards){if(!record(row)||typeof row.id!=='number'||!Number.isSafeInteger(row.id)||row.id<1||ids.has(row.id)||typeof row.name!=='string')return null;ids.add(row.id);}
 if(g.sets.some((set,i)=>!record(set)||set.id!=='S'+(i+1)))return null;
 const names=Object.keys(a);
 if(names.some(id=>!ids.has(Number(id))||String(Number(id))!==id))return null;
 if([...Object.keys(g.special),...Object.keys(d.descriptions)].some(id=>!Object.hasOwn(a,id)))return null;
 const rows=[];
 for(const row of c.cards){
  const id=row.id as number,e=releaseCardEvidence(mechanics,String(id)),hasSpecial=Object.hasOwn(g.special,String(id)),hasMvp=Object.hasOwn(d.descriptions,String(id)),registered=Object.hasOwn(a,String(id));
  if(registered&&(hasSpecial===hasMvp||e.levels.length!==22))return null;
  const description=hasSpecial?e.special:hasMvp?e.descriptions:[];
  if(registered&&(description.length!==22||description.some(x=>!x.trim())||e.levels.some(p=>!record(p))))return null;
  rows.push({id,name:row.name as string,registered,descriptionSource:hasSpecial?'special':hasMvp?'mvp':null,
   ranks:description.map((text,index)=>({rankIndex:index,description:text,parameters:structuredClone(e.levels[index])})),
   added:added.has(id),catalogStatsChanged:changed.has(id),parametersChanged:paramsChanged.has(id),
   legacyCapability:registered?effectRegistryStatus(id):null,
   previewExample:registered&&hasReleaseCardCalculation(s.version,mechanics,id),
   checkpointRuntime:'reference-only' as const,liveGameVerified:false as const});
 }
 return {sourceCommit:s.commit,version:s.version,rows,groupIds:g.sets.map(set=>String(set.id))};
}
