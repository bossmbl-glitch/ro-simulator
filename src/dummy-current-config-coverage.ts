/** Read-only current configuration coverage. Not a source of new DPS,
 * independent card contribution, inferred trigger, or saved role state. */
import type {CardOption,FitSlot} from './card-loadout.ts';
import {bindAutomaticPreviewCards} from './effect-v3-automatic-preview.ts';
import {dummyCardAbility,type DummySource} from './dummy-v2-engine.ts';
import {effectRegistryStatus} from './effect-v3-coverage-registry.ts';
import {classifyAutomaticEffect} from './effect-v3-automatic-reference.ts';
import {automaticJerrySetAudit,type SetAutoStatus} from './jerry-set-auto-audit.ts';
import {setCoverage} from './dummy-card-coverage.ts';
import type {SetMode} from './jerry-set-model.ts';
import type {V2Report} from './dummy-v2-scene.ts';

export type ConfigCategory='shared-v2'|'reference'|'panel-only'|'unknown';
export type ConfigSetCategory='shared-partial'|'reference'|'not-met';
type Report=Readonly<{key:string;label:string;report:V2Report}>;
export type ConfigCardRow=Readonly<{slotId:string;id:number;key:string;name:string;version:string;level:number;category:ConfigCategory;
 sources:readonly DummySource[];sameSourceCount:number;automaticPartial:boolean;hasCatalogLink:boolean}>;
export type ConfigSetRow=Readonly<{id:string;name:string;count:number;unit:'cards'|'pairs';category:ConfigSetCategory;
 tiers:readonly number[];missingRequiredTiers:readonly number[];status:SetAutoStatus}>;
export type ConfigCoverage=Readonly<{cards:readonly ConfigCardRow[];sets:readonly ConfigSetRow[];counts:Readonly<Record<ConfigCategory,number>>}>;
export function currentConfigCoverage(cards:readonly CardOption[],slots:readonly FitSlot[],selected:Readonly<Record<string,string>>,cardStep:number,mode:SetMode,unresolved:boolean):ConfigCoverage|null{
 if(unresolved)return null;
 try{
  const bound=bindAutomaticPreviewCards(cards,slots,selected,cardStep),audit=automaticJerrySetAudit(cards,cardStep,mode,false);
  if(audit.error)return null;
  const setRows=setCoverage(cards,cardStep);
  const abilities=cards.map(c=>dummyCardAbility(c,cardStep));
  const counts:Record<ConfigCategory,number>={'shared-v2':0,reference:0,'panel-only':0,unknown:0};
  const rows=bound.map((b,i):ConfigCardRow=>{
   const card=cards[i],id=b.catalogId%cardStep,a=abilities[i],registry=effectRegistryStatus(id),auto=classifyAutomaticEffect(b.catalogId,cardStep);
   const category:ConfigCategory=a?'shared-v2':!card.special.length?'panel-only':registry==='event-reference'&&auto.status!=='unsupported'?'reference':'unknown';
   counts[category]++;
   return {slotId:b.slotId,id,key:b.key,name:b.name,version:b.version,level:b.level,category,
    sources:a?(a.effect==='pillar'?['pillar','pillarBurn']:[a.effect]):[],
    sameSourceCount:a?abilities.filter(v=>v?.effect===a.effect).length:0,
    automaticPartial:auto.status==='automatic-partial',hasCatalogLink:b.hasSpecial||setRows.some(s=>s.members.includes(id))};
  });
  const sets=audit.rows.filter(row=>row.membership.exactCards.length>0).map(row=>{
   const m=row.membership,definition=setRows.find(s=>s.id===m.setId);
   if(!definition)throw Error('Missing set definition');
   return {id:m.setId,name:m.name,count:m.count,unit:m.unit,
    category:(!m.activatedTiers.length?'not-met':definition.status==='modeled-partial'?'shared-partial':'reference') as ConfigSetCategory,
    tiers:m.activatedTiers,missingRequiredTiers:m.missingRequiredTiers,status:row.status};
  });
  return {cards:rows,sets,counts};
 }catch{return null;}
}
/** Source-level evidence only. This describes rows already present in the
 * captured report; can never apportion damage to an individual card copy. */
export function currentSourceContribution(row:ConfigCardRow,runs:readonly Report[]){
 return runs.map(run=>({label:run.label,sources:row.sources.map(source=>{
  const line=run.report[source];
  return {source,status:!line?'unknown':line.damage>0&&line.hits>0?'positive':line.activations>0?'active-no-damage':'no-positive'} as const;
 })}));
}
