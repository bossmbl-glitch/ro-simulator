import type {SkillCatalog} from './skills.ts';
import type {TalentCatalog} from './talents.ts';

const SKILL_SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const TALENT_SHA='0201182d55c963b52c029016dd74651640e02c783d487f9077a7cd92ce5bf600';
const THIRD_SHA='bc57a80dbd288ca7122c598157a86f9c158b84e2d43eef0f31aa679a5dbdf5b0';
const iconPath='https://ro.hans-webgametw.com/assets/icons/';
const legal=(id:unknown):id is string=>typeof id==='string'&&/^[A-Za-z0-9_-]+$/.test(id);
/** Historical direct source path from the approved Nov20 artwork audit. A name
 * in the archived registry identifies the illustration, not its current HTTP
 * availability or a copyright licence. Never downloads/rehosts artwork. */
export const HANS_ARTWORK_REFERENCE_SOURCE=Object.freeze({
 guide:'https://ro.hans-webgametw.com/talents.html',
 pathPrefix:iconPath,
 documentation:'docs/HANS_TALENTS_SIMULATOR.md',
 verifiedHistoricalDate:'2026-11-20',
 currentAvailability:'not-individually-reverified' as const,
 sourceChannel:'hans' as const
});
export type ArtworkReferencePolicy={audience:'public'|'private-preview';externalArtworkEnabled:boolean};
export type HansArtworkReference={iconId:string;src:string;source:typeof HANS_ARTWORK_REFERENCE_SOURCE;referrerPolicy:'no-referrer'};
type Row={key:string;icon:unknown};
const verifiedSkillCatalog=(skills:SkillCatalog)=>skills.server==='hans'&&skills.schemaVersion===1&&skills.source.sha256===SKILL_SHA&&skills.source.version==='0.28.31';
const verifiedTalentCatalog=(talents:TalentCatalog)=>talents.server==='hans'&&talents.version===3&&talents.sourceCommit==='1b3ae686'&&talents.sha256===TALENT_SHA&&
 talents.gameThirdJobSourceSha256===THIRD_SHA&&talents.officialTalentPage===HANS_ARTWORK_REFERENCE_SOURCE.guide;
function permittedReference(id:unknown,policy?:ArtworkReferencePolicy):HansArtworkReference|null{
 if(policy?.audience!=='private-preview'||policy.externalArtworkEnabled!==true||!legal(id))return null;
 return {iconId:id,src:iconPath+id+'.png',source:HANS_ARTWORK_REFERENCE_SOURCE,referrerPolicy:'no-referrer'};
}
/** Page-local lookup, so skill and talent screens do not need to load each
 * other's catalog. The combined audit below independently checks consistency. */
export function resolveHansSkillArtwork(skills:SkillCatalog,skillId:string,policy?:ArtworkReferencePolicy){
 if(!verifiedSkillCatalog(skills))return null;
 const matched=skills.skills.filter(s=>s.id===skillId);
 return matched.length===1?permittedReference(matched[0].icon,policy):null;
}
export function resolveHansTalentArtwork(talents:TalentCatalog,iconId:unknown,policy?:ArtworkReferencePolicy){
 if(!verifiedTalentCatalog(talents)||!legal(iconId))return null;
 const known=talents.jobs.some(j=>(j.skills??[]).some(s=>s.icon===iconId)||j.branches.some(b=>b.icon===iconId||b.talents.some(n=>n.icon===iconId)));
 return known?permittedReference(iconId,policy):null;
}
/** Scope all references to exact archived approved metadata; a future registry
 * SHA must be audited independently. External loading is off by default, and
 * forbidden for public mode even with the opt-in flag. */
export function createHansArtworkReferenceIndex(skills:SkillCatalog,talents:TalentCatalog){
 if(!verifiedSkillCatalog(skills)||!verifiedTalentCatalog(talents))return null;
 const skillRows:Row[]=skills.skills.map(s=>({key:s.id,icon:s.icon}));
 const talentSkillRows:Row[]=talents.jobs.flatMap(j=>(j.skills??[]).map(s=>({key:s.id,icon:s.icon})));
 const nodeRows:Row[]=talents.jobs.flatMap(j=>j.branches.flatMap(b=>b.talents.map(n=>({key:n.id,icon:n.icon}))));
 const branchRows:Row[]=talents.jobs.flatMap(j=>j.branches.map(b=>({key:j.job+':'+b.id,icon:b.icon})));
 const map=(rows:readonly Row[])=>new Map(rows.filter(r=>legal(r.icon)).map(r=>[r.key,r.icon as string]));
 const skillMap=map(skillRows),nodeMap=map(nodeRows),branchMap=map(branchRows),talentSkillMap=map(talentSkillRows);
 if(new Set(skillRows.map(r=>r.key)).size!==skillRows.length||new Set(nodeRows.map(r=>r.key)).size!==nodeRows.length||
  new Set(branchRows.map(r=>r.key)).size!==branchRows.length||new Set(talentSkillRows.map(r=>r.key)).size!==talentSkillRows.length)return null;
 // Conflicting skill identities are not silently guessed by preferred catalog.
 const conflicts=skillRows.filter(s=>!legal(s.icon)||talentSkillMap.get(s.key)!==s.icon).map(s=>s.key);
 if(conflicts.length||skillMap.size!==talentSkillMap.size)return null;
 const ids=new Set([...skillMap.values(),...nodeMap.values(),...branchMap.values()]);
 const reference=(id:unknown,policy?:ArtworkReferencePolicy):HansArtworkReference|null=>{
  return legal(id)&&ids.has(id)?permittedReference(id,policy):null;
 };
 const counts=(rows:readonly Row[])=>({total:rows.length,mapped:rows.filter(r=>legal(r.icon)).length,
  missing:rows.filter(r=>r.icon===null||r.icon===undefined||r.icon==='').length,
  invalid:rows.filter(r=>r.icon!==null&&r.icon!==undefined&&r.icon!==''&&!legal(r.icon)).length,
  unique:new Set(rows.map(r=>r.icon).filter(legal)).size});
 return {
  counts:{skills:counts(skillRows),talentSkills:counts(talentSkillRows),nodes:counts(nodeRows),branches:counts(branchRows),uniqueIcons:ids.size},
  resolveSkill:(skillId:string,policy?:ArtworkReferencePolicy)=>reference(skillMap.get(skillId),policy),
  resolveTalentNode:(nodeId:string,policy?:ArtworkReferencePolicy)=>reference(nodeMap.get(nodeId),policy),
  resolveTalentBranch:(jobId:string,branchId:number,policy?:ArtworkReferencePolicy)=>reference(branchMap.get(jobId+':'+branchId),policy),
  resolveIconId:reference
 };
}
