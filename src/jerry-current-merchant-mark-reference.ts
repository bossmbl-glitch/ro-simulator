import type {SkillCatalog} from './skills.ts';
import type {JerryCurrentDescriptor} from './jerry-current-hit.ts';
import {jerryCurrentJobReference} from './jerry-current-job-reference.ts';
import {jobSkillReference} from './job-skill-reference.ts';

const VERSION='0.28.31';
const SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const MARK_DESCRIPTION='在指定範圍落下 3 波金幣，使命中的一般敵人暈眩 1.2 秒，且在 10 秒內受到的金錢攻擊傷害提高 50%。首領在這 10 秒內受到的所有傷害提高 30%，免疫這招的暈眩。';
const HIT_DESCRIPTION='對附近敵人造成極強力的金幣攻擊。';
export type JerryMerchantMarkInput={
 mode:'expedition';target:'normal'|'boss';markedActive:boolean;
 basis:'unmarked-archived-base';
};
export type JerryMerchantMarkResult={
 sourceVersion:string;rawBase:number;multiplier:number;adjustedBase:number|null;
 descriptor:JerryCurrentDescriptor|null;notes:string;dps:null;
};
export function jerryCurrentMerchantMarkReference(catalog:SkillCatalog,job:string,input:JerryMerchantMarkInput):JerryMerchantMarkResult|null{
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.version!==VERSION||catalog.source.sha256!==SHA||
  input?.mode!=='expedition'||input.basis!=='unmarked-archived-base'||typeof input.markedActive!=='boolean'||!['normal','boss'].includes(input.target))return null;
 const groups=jobSkillReference(catalog,job);
 if(!groups||groups.at(-1)?.job.id!==job)return null;
 const match=(id:string,base:number,description:string,origin:'hans-registered'|'wiki-review')=>{
  const rows=groups.flatMap(g=>g.entries.filter(e=>e.id===id&&g.job.id==='merchant').map(e=>e.skill));
  return rows.length===1&&rows[0]?.id===id&&rows[0].baseDamage===base&&rows[0].descriptionSource===origin&&rows[0].description===description&&rows[0].tags.length===0;
 };
 if(!match('mammonite',186,HIT_DESCRIPTION,'hans-registered')||!match('zeny_rain',8,MARK_DESCRIPTION,'wiki-review'))return null;
 const neutral=jerryCurrentJobReference(catalog,job,'mammonite');
 if(!neutral||neutral.kind!=='melee'||neutral.base!==186||neutral.sourceVersion!==VERSION)return null;
 const multiplier=input.markedActive?(input.target==='normal'?1.5:1.3):1;
 const notes=input.target==='boss'?'撒錢術舊版維基審閱文字記載首領全傷增益 +30%；只列已明示標記條件因子，不以普通怪模型計首領傷害。':
  '撒錢術舊版維基審閱文字記載一般怪標記 10 秒內金錢攻擊 +50%；已明示標記狀態，僅套至未含標記的 Lv.1 金錢攻擊基礎單段參考，不推定三波全中、標記時點、疊層或實測 DPS。';
 const adjustedBase=input.target==='normal'?neutral.base*multiplier:null;
 return {sourceVersion:VERSION,rawBase:neutral.base,multiplier,adjustedBase,
  descriptor:adjustedBase===null?null:{...neutral,base:adjustedBase,notes},notes,dps:null};
}
