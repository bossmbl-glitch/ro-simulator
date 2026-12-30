import {JERRY_REFERENCE_CHECKPOINT,isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import type {SkillCatalog} from './skills.ts';
import type {TalentCatalog} from './talents.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {jerryCurrentJobReference} from './jerry-current-job-reference.ts';
import {hansPublicSkillConditionReference} from './hans-public-skill-condition-reference.ts';
import {supportedReferencePower,type PublicCalculatorCase} from './hans-public-calculator-model.ts';
import hunter from './hans-calculator-hunter-cases.json' with {type:'json'};
import melee from './hans-calculator-melee-cases.json' with {type:'json'};
import magic from './hans-calculator-magic-cases.json' with {type:'json'};
import special from './hans-calculator-special-cases.json' with {type:'json'};
import early from './data/hans-calculator-initial-cases.json' with {type:'json'};

type SourceBatch={id:string;source:unknown;cases:readonly PublicCalculatorCase[]};
const groups:readonly SourceBatch[]=[
 {id:'hunter',source:hunter.source,cases:hunter.cases as PublicCalculatorCase[]},
 {id:'melee',source:melee.source,cases:melee.cases as PublicCalculatorCase[]},
 {id:'magic',source:magic.source,cases:magic.cases as PublicCalculatorCase[]},
 {id:'special',source:special.source,cases:special.cases as PublicCalculatorCase[]},
 {id:'initial',source:early.source,cases:early.cases as PublicCalculatorCase[]}
];
const archiveSkillSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const archiveSkillVersion='0.28.31';
const talentAuditSha='bc57a80dbd288ca7122c598157a86f9c158b84e2d43eef0f31aa679a5dbdf5b0';
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
function freezeDeep<T>(value:T):Readonly<T>{
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  for(const v of Object.values(value))freezeDeep(v);
  Object.freeze(value);
 }
 return value;
}
/** The immutable source layers are never merged into a numeric formula.
 * The catalog contains archived registered baseDamage, which may already
 * include an old balance adjustment: it is not necessarily pre-balance
 * coefficient, every-hit value or entire-cast damage. */
function reference(catalog:SkillCatalog,job:string,skillId:string){
 if(!catalog.jobs.some(j=>j.id===job))return null;
 const matches=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>e.id===skillId&&e.skill?.id===skillId).map(e=>({owner:g.job,skill:e.skill!})))??[];
 if(matches.length!==1)return null;
 const {owner,skill}=matches[0],legacy=jerryCurrentJobReference(catalog,job,skillId);
 const condition=hansPublicSkillConditionReference(catalog,job,skillId);
 const publicCases=groups.flatMap(batch=>batch.cases.filter(c=>c.job===job&&c.skill===skillId).map(c=>({
  batch:batch.id,source:batch.source,job:c.job,skill:c.skill,powerSelection:supportedReferencePower(c),
  rawDisplayedBase:finite(c.base)?c.base:null,displayedNormalHit:finite(c.normalHit)?c.normalHit:null,
  displayedFactor:finite(c.normalFactor)?c.normalFactor:null,displayedCriticalHit:finite(c.criticalHit)?c.criticalHit:null,
  hitCount:finite(c.hitCount)?c.hitCount:null,allHitIfEveryHitLands:finite(c.totalIfAllHit)?c.totalIfAllHit:null,
  canCrit:typeof c.canCrit==='boolean'?c.canCrit:null,condition:c.condition??null,scenario:c.scenario??null,
  cooldownCorrection:finite(c.cooldownCorrection)?c.cooldownCorrection:null,notes:c.notes
 })));
 // Public cases are kept individually and their disagreement is visible;
 // never choose a preferred coefficient or copy into the checkpoint.
 const powerSelections=[...new Set(publicCases.flatMap(c=>c.powerSelection?[c.powerSelection]:[]))];
 const archiveBase=finite(skill.baseDamage)?skill.baseDamage:null;
 const raw={
  registeredBase:archiveBase,baseScope:'archived-registration-not-per-hit-proven' as const,
  cooldown:finite(skill.cooldown)?skill.cooldown:null,type:skill.type??null,tags:skill.tags.slice(),cast:skill.cast.slice(),
  description:skill.description??null,upgradeDescription:skill.upgradeDescription??null,descriptionSource:skill.descriptionSource,
  powerSelection:null as null,sourceVersion:archiveSkillVersion,sourceSha:archiveSkillSha
 };
 return freezeDeep({
  checkpointId:JERRY_REFERENCE_CHECKPOINT.id,checkpointVersion:JERRY_REFERENCE_CHECKPOINT.version,
  jobId:job,ownerJobId:owner.id,skillId,name:skill.name,level:1 as const,eligibleByRegistration:true,
  actualLearned:null as null,
  archive:raw,
  legacyJerry:legacy?{...legacy,scope:'isolated-legacy-reference-not-current-runtime' as const}:null,
  publicCondition:condition?structuredClone(condition):null,
  publicCalculator:{cases:structuredClone(publicCases),powerSelections,scope:'third-party-reference-separate-version' as const},
  live:{verification:'unknown' as const,powerSelection:null as null,base:null as null,damage:null as null,dps:null as null},
  missing:[...(archiveBase===null?['archived-base']:[]),...(!legacy?['legacy-reference']:[]),...(!condition?['public-condition-reference']:[]),
   ...(!powerSelections.length?['public-power-selection']:[]),'live-current-version','learned-skill-state','target-and-trigger-state']
 });
}
export type CheckpointSkillReference=NonNullable<ReturnType<typeof reference>>;
/** The exact pack's original UTF-8 JSON.stringify bytes round-trip unchanged
 * (verified at frozen SHA). The digest is recalculated: even a mutation that
 * preserves all metadata or a wrong later node is rejected. An input loaded
 * by loadReleasePack can be passed directly; no network or role read. */
export async function createCheckpointSkillRegister(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle){
 if(!isJerryReferenceCheckpoint(snapshot))return null;
 try{
  const serialized=JSON.stringify(bundle),bytes=new TextEncoder().encode(serialized);
  if(bytes.byteLength!==snapshot.packs.profession.bytes||!globalThis.crypto?.subtle)return null;
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==JERRY_REFERENCE_CHECKPOINT.professionSha)return null;
  const copy=JSON.parse(serialized) as ReleaseBundle;
  const catalog=copy['public/data/skills.json'] as SkillCatalog,talents=copy['public/data/talents.json'] as TalentCatalog&{gameAudit?:{version?:string;soulSha256?:string}};
  if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.version!==archiveSkillVersion||catalog.source.sha256!==archiveSkillSha||
   catalog.jobs.length!==40||catalog.skills.length!==246||talents.jobs.length!==40||talents.gameAudit?.version!=='0.17.3'||talents.gameAudit.soulSha256!==talentAuditSha)return null;
  const ids=new Set(catalog.skills.map(s=>s.id));if(ids.size!==246)return null;
  const own=new Set<string>();
  for(const job of catalog.jobs){for(const skill of job.skills){if(!ids.has(skill)||own.has(skill))return null;own.add(skill);}}
  if(own.size!==246||new Set(catalog.jobs.map(j=>j.id)).size!==40)return null;
  const cache=new Map<string,CheckpointSkillReference|null>();
  const get=(job:string,skill:string)=>{const key=JSON.stringify([job,skill]);if(!cache.has(key))cache.set(key,reference(catalog,job,skill));return cache.get(key)??null;};
  const list=(job:string)=>{if(!catalog.jobs.some(j=>j.id===job))return null;return Object.freeze((jobSkillReference(catalog,job)??[]).flatMap(g=>g.entries.flatMap(e=>{const r=get(job,e.id);return r?[r]:[];})));};
  const jobs=freezeDeep(catalog.jobs.map(j=>({id:j.id,name:j.name,rank:j.rank,ownerSkillCount:j.skills.length})));
  return Object.freeze({checkpoint:JERRY_REFERENCE_CHECKPOINT,jobs,skillCount:246,jobCount:40,get,list});
 }catch{return null;}
}
