import snapshot from './data/hans-v0370-advanced-signatures.json' with {type:'json'};
import {currentJobId} from './retired-jobs.ts';

export type SignatureMode='raid'|'expedition';
/** Exact reference value, not a JERRY multiplier or evidence that the player
 * selected a signature. An absent job/skill never defaults to 1. */
export function advancedSignatureReference(job:string,skill:string,mode:SignatureMode){
 if(mode!=='raid'&&mode!=='expedition')return null;
 const found=snapshot.jobs.find(j=>currentJobId(j.id)===currentJobId(job));
 const matches=found?.options.flatMap(option=>option.skills.filter(s=>s.id===skill).map(s=>({option,s})))??[];
 if(matches.length!==1)return null;
 const {option,s}=matches[0];
 const coefficient=s[mode];
 if(!Number.isFinite(coefficient)||coefficient<=0)return null;
 return {job:currentJobId(job),skill,mode,optionId:option.id,optionName:option.name,tier:option.tier,
  isDefaultEntry:option.isDefaultEntry,coefficient,raid:s.raid,expedition:s.expedition,
  sourceVersion:snapshot.source.publishedDataVersion,sourceUrl:snapshot.source.page};
}
