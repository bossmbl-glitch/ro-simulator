import {evaluateJerrySetEffects,resolveJerrySets,type SetCardInput,type SetEffect,type SetMembership,type SetMode} from './jerry-set-model.ts';

export type SetAutoStatus='met-static'|'met-partial'|'met-unknown'|'not-met'|'unknown';
export type SetAutomaticRow={membership:SetMembership;status:SetAutoStatus;effects:readonly SetEffect[]};
export type SetAutomaticAudit={mode:SetMode;rows:readonly SetAutomaticRow[];error:boolean};
/** Only the chosen wood-dummy mode and exact resolved socket identities are
 * supplied. No HP, motion, kill/cast, region or cooldown events are fabricated.
 * Do not return a negative membership result if any configured socket is unknown. */
export function automaticJerrySetAudit(equipped:readonly SetCardInput[],cardStep:number,mode:SetMode,unresolved:boolean):SetAutomaticAudit{
 if(unresolved)return {mode,rows:[],error:true};
 try{
  const memberships=resolveJerrySets(equipped,cardStep);
  const effects=evaluateJerrySetEffects(memberships,{mode});
  const rows=memberships.map((membership):SetAutomaticRow=>{
   const result=effects.filter(row=>row.setId===membership.setId);
   const active=result.some(row=>row.status==='active'&&row.operation!==null);
   const pending=result.some(row=>row.status==='unknown'||row.status==='rule-only');
   return {membership,effects:result,status:!membership.activatedTiers.length?'not-met':active?pending?'met-partial':'met-static':'met-unknown'};
  });
  return {mode,rows,error:false};
 }catch{return {mode,rows:[],error:true};}
}
export const setAutoStatusText:Record<SetAutoStatus,string>={
 'met-static':'門檻達成／有靜態參考參數',
 'met-partial':'門檻達成／部分參考',
 'met-unknown':'門檻達成／條件待核',
 'not-met':'未達成員門檻',
 'unknown':'套裝門檻未知',
};
