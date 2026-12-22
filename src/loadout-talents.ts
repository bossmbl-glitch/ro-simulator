import {decodeCareer,jobLineage,talentList,type TalentCatalog,type TalentNode} from './talents.ts';

const statKeys:Record<string,string> = {
 str:'str',agi:'agi',vit:'vit',int:'int',dex:'dex',luk:'luk',
 '傷害%':'damageMult%','暴擊%':'critChance%','暴擊率%':'critChance%','暴擊傷害%':'critMult%',
 '急速':'haste','護甲':'armor','閃避%':'flee%','最大 HP':'maxHp','HP':'maxHp',
 '最大 HP%':'maxHpPct%','雙重施放%':'doubleChance%','範圍%':'areaMult%',
};

function parsePassive(text:string) {
 const clean=text.trim().replace(/^滿級時[:：]\s*/,'').replace(/[.。]$/,'').trim();
 const prefix=/^([+-]\d+(?:\.\d+)?)(%?)\s+(.+)$/.exec(clean);
 const suffix=/^(.+?)\s+([+-]\d+(?:\.\d+)?)(%?)$/.exec(clean);
 const value=Number(prefix?.[1] ?? suffix?.[2]);
 const label=(prefix?.[3] ?? suffix?.[1] ?? '').trim().replace(/^[A-Z]{3}$/,key=>key==='HP'?key:key.toLowerCase());
 const key=statKeys[label+(prefix?.[2] ?? suffix?.[3] ?? '')];
 return key&&Number.isFinite(value) ? {key,value} : undefined;
}

function passiveAtRank(node:TalentNode,rank:number) {
 if (node.learn||node.weapon||node.path||node.ultimate||node.officialDesc||
  node.notes?.some(note=>!/^.+需投入\s*\d+\s*點[。.]?$/.test(note))) return undefined;
 const start=parsePassive(node.summary ?? '');
 if (!start || node.maxRank===1) return start;
 const maximum=parsePassive(node.maxEffect ?? '');
 if (maximum?.key!==start.key||Math.abs(maximum.value-start.value*node.maxRank)>1e-8) return undefined;
 return {...start,value:start.value*rank};
}

export function loadoutTalentEffects(data:TalentCatalog|null,job:string,packed:string) {
 const totals = new Map<string,number>();
 const applied:{id:string;name:string;key:string;value:number}[] = [];
 const conditional:{id:string;name:string;summary:string}[] = [];
 const selectedJob=data?.jobs.find(entry=>entry.job===job);
 if(!data||!selectedJob||!packed)return {totals,applied,conditional,error:null};
 const {career,error}=decodeCareer(data,packed);
 const jobs=new Set(jobLineage(data,selectedJob).map(entry=>entry.job));
 if(error||!career||career.jobs.some(id=>!jobs.has(id)))return {totals,applied,conditional,error:error ?? '天賦與目前職業不相符'};
 for (const entry of data.jobs.filter(entry=>jobs.has(entry.job))) {
  for(const node of talentList(entry)) {
   const rank=career.builds[entry.job]?.[node.id] ?? 0;
   if (!rank||node.learn)continue;
   const effect=passiveAtRank(node,rank);
   if(!effect) {
    conditional.push({id:node.id,name:node.name,summary:node.officialDesc||node.summary||'效果數值待確認'});
    continue;
   }
   totals.set(effect.key,(totals.get(effect.key) ?? 0)+effect.value);
   applied.push({id:node.id,name:node.name,...effect});
  }
 }
 return {totals,applied,conditional,error:null};
}
