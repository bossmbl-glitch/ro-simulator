import {decodeCareer,jobLineage,talentList,type TalentCatalog,type TalentNode} from './talents.ts';
import {skillDamageAffixNames} from './skill-affix.ts';

const statKeys:Record<string,string> = {
 str:'str',agi:'agi',vit:'vit',int:'int',dex:'dex',luk:'luk',
 '傷害%':'damageMult%','暴擊%':'critChance%','暴擊率%':'critChance%','暴擊傷害%':'critMult%',
 '急速':'haste','急速%':'haste','護甲':'armor','閃避%':'flee%','最大 HP':'maxHp','HP':'maxHp',
 '最大 HP%':'maxHpPct%','雙重施放%':'doubleChance%','範圍%':'areaMult%',
 '雙重施放機率%':'doubleChance%','移動速度%':'speedMult%','移速%':'speedMult%',
 '投射物速度%':'projSpeedMult%','投射物飛行速度%':'projSpeedMult%','投射物飛行速度加成%':'projSpeedMult%','彈道速度%':'projSpeedMult%',
 '詠唱速度':'castHaste','傷害減免%':'damageReduction%','命中時暈眩機率%':'stunChance%',
 '對頭目與菁英怪傷害%':'bossEliteMult%','對頭目與不死系傷害%':'bossUndeadMult%',
 '持續傷害%':'dotDmg%','吸血%':'lifesteal%',
};

function parsePassive(text:string) {
 const clean=text.trim().replace(/^滿級時[:：]\s*/,'').replace(/[.。]$/,'').replace(/\s*（技能效果、光環）$/,'').trim();
 const prefix=/^([+-]\d+(?:\.\d+)?)(%?)\s+(.+)$/.exec(clean);
 const suffix=/^(.+?)\s+([+-]\d+(?:\.\d+)?)(%?)$/.exec(clean);
 const value=Number(prefix?.[1] ?? suffix?.[2]);
 const label=(prefix?.[3] ?? suffix?.[1] ?? '').trim().replace(/^[A-Z]{3}$/,key=>key==='HP'?key:key.toLowerCase());
 const key=statKeys[label+(prefix?.[2] ?? suffix?.[3] ?? '')];
 return key&&Number.isFinite(value) ? {key,value} : undefined;
}

const skillIds = new Map(Object.entries(skillDamageAffixNames).map(([id,name])=>[name,id]));
function namedSkillDamage(text:string) {
 const clean=text.trim().replace(/^滿級時[:：]\s*/,'').replace(/[.。]$/,'').trim();
 const match=/^(.+?)\s*[:：]\s*\+(\d+(?:\.\d+)?)%\s*傷害$/.exec(clean)
  ?? /^(.+?)\s+傷害\s*\+(\d+(?:\.\d+)?)%$/.exec(clean);
 const id = match && skillIds.get(match[1]);
 return id&&match ? {id,bonus:Number(match[2])} : undefined;
}

function passiveAtRank(node:TalentNode,rank:number) {
 if (node.learn||node.weapon||node.path||node.ultimate||node.officialDesc||
  node.notes?.some(note=>!/^.+需投入\s*\d+\s*點[。.]?$/.test(note))) return undefined;
 const summary = node.summary ?? '';
 const named = namedSkillDamage(summary);
 if (named) {
  const maximum = namedSkillDamage(node.maxEffect ?? '');
  if (node.maxRank===1 || maximum?.id===named.id&&maximum.bonus===named.bonus*node.maxRank)
   return [{key:'skillDamage:'+named.id,value:named.bonus*rank}];
 }
 const perRank = /\.p\d+$/.test(node.id) && summary.includes('每級');
 const start=summary.replace('每級','').split(/[,，]\s*/).map(parsePassive);
 if (start.some(effect=>!effect)) return undefined;
 const effects = start.filter(effect=>effect!==undefined);
 if (node.maxRank===1) return effects;
 const maximum=(node.maxEffect ?? '').split(/[,，]\s*/).map(parsePassive);
 if (!perRank && (effects.length!==maximum.length || effects.some((effect,index)=>
  maximum[index]?.key!==effect.key||Math.abs(maximum[index]!.value-effect.value*node.maxRank)>1e-8))) return undefined;
 return effects.map(effect=>({...effect,value:effect.value*rank}));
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
   const effects=passiveAtRank(node,rank);
   if(!effects) {
    conditional.push({id:node.id,name:node.name,summary:node.officialDesc||node.summary||'效果數值待確認'});
    continue;
   }
   for (const effect of effects) {
    totals.set(effect.key,(totals.get(effect.key) ?? 0)+effect.value);
    applied.push({id:node.id,name:node.name,...effect});
   }
  }
 }
 return {totals,applied,conditional,error:null};
}
