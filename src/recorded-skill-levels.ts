/** User-entered observations, not a learned-skill validator or calculated effect.
 * Preserve old IDs in storage; only explicitly supported models may consume exact observations. */
export type RecordedSkillLevels=Record<string,Record<string,number>>;
const safeId=(id:string)=>/^[a-z0-9_-]+$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)&&
 [Object.prototype,null].includes(Object.getPrototypeOf(value));
const level=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
export function isRecordedSkillLevels(value:unknown):value is RecordedSkillLevels{
 return record(value)&&Object.entries(value).every(([job,skills])=>safeId(job)&&record(skills)&&
  Object.entries(skills).every(([id,value])=>safeId(id)&&level(value)));
}
export function recordSkillLevel(levels:RecordedSkillLevels,job:string,id:string,raw:string):RecordedSkillLevels{
 if(!safeId(job)||!safeId(id)||!isRecordedSkillLevels(levels)||raw!==''&&(!/^\d+$/.test(raw)||!level(Number(raw))))return levels;
 const next={...levels},skills={...(next[job]??{})};
 if(raw==='')delete skills[id];else skills[id]=Number(raw);
 if(Object.keys(skills).length)next[job]=skills;else delete next[job];
 return next;
}

/** Read only an explicitly frozen snapshot; old/empty data is not zero. Keep exact
 * IDs even if the current catalog has changed or no longer recognizes them. */
export function frozenSkillLevelRows(value:unknown):ReadonlyArray<Readonly<{jobId:string;skillId:string;level:number}>>{
 if(!isRecordedSkillLevels(value))return [];
 return Object.keys(value).sort().flatMap(jobId=>Object.keys(value[jobId]).sort().map(skillId=>({jobId,skillId,level:value[jobId][skillId]})));
}
