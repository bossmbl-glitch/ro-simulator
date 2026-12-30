import {cardAbilities} from './card-combat-score.ts';
import {evaluateJerrySetEffects,type SetMembership,type SetMode} from './jerry-set-model.ts';
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e12;
type Known={status:'known';referenceOnly:true;sourceKeys:readonly [string,string];baseRadius:number;setRadius:number;baselineHits:number;setHits:number;perTargetDamage:number;baselineDamage:number;setDamage:number;delta:number};
type Result=Known|{status:'unknown';reason:string};
/** Exact ONE conditional stomp with explicit positions, not an added V2 event.
 * Original frozen V2 scene has no exact partner rank. Keep this side reference
 * separate rather than modifying registered ability parameters or historic DPS. */
export function jerryStompSetReference(membership:SetMembership,mode:SetMode,averageHit:number,hpBonusPercent:number,otherDistances:readonly number[]):Result{
 const unknown=(reason:string):Result=>({status:'unknown',reason});
 if(membership.setId!=='K4996'||membership.kind!=='pair'||!membership.activatedTiers.includes(2))return unknown('未裝備長夜寒冬的精確雙卡');
 if(mode!=='raid'&&mode!=='expedition')return unknown('此模式套裝半徑規則未核對');
 if(!finite(averageHit)||!finite(hpBonusPercent)||otherDistances.length>11||otherDistances.some(d=>!finite(d)))return unknown('請提供有效基準傷害、HP 加成與最多 11 個其他目標距離');
 const sealed=membership.exactCards.filter(c=>c.cardId===4996&&c.baseId===4996);
 const partner=membership.exactCards.filter(c=>c.cardId===4462&&c.baseId===4462);
 if(sealed.length!==1||partner.length!==1||sealed[0].copies!==1||partner[0].copies!==1||membership.exactCards.length!==2)return unknown('需普通來源的兩張精確卡片各一張，副本／英雄與重複版本暫不套用');
 const base=cardAbilities[4462]?.levels[partner[0].level-1];
 if(!base||!finite(base.r)||!finite(base.mult)||!finite(base.hpMul))return unknown('缺精確冰原踐踏登錄值');
 let ops:ReturnType<typeof evaluateJerrySetEffects>;
 try{ops=evaluateJerrySetEffects([membership],{mode});}catch{return unknown('套裝資料或精確階級無法核對');}
 const candidates=ops.flatMap(e=>e.status==='active'&&e.operation?.kind==='card-param-override'&&e.operation.parameter==='r'&&e.operation.target.key===partner[0].key?[e.operation]:[]);
 if(candidates.length!==1||!finite(candidates[0].value)||candidates[0].value<base.r)return unknown('套裝半徑無法核對');
 const setRadius=candidates[0].value,all=[0,...otherDistances];
 const baselineHits=all.filter(d=>d<=base.r+1e-8).length,setHits=all.filter(d=>d<=setRadius+1e-8).length;
 const perTargetDamage=averageHit*base.mult*(1+hpBonusPercent/100*base.hpMul);
 const baselineDamage=baselineHits*perTargetDamage,setDamage=setHits*perTargetDamage;
 if(!Number.isFinite(setDamage))return unknown('計算結果超出合法範圍');
 return {status:'known',referenceOnly:true,sourceKeys:[sealed[0].key,partner[0].key],baseRadius:base.r,setRadius,baselineHits,setHits,perTargetDamage,baselineDamage,setDamage,delta:setDamage-baselineDamage};
}
