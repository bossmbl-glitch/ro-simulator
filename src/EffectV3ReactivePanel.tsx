import {EFFECT_REACTIVE_SCHEMA,EFFECT_REACTIVE_IDS,replayReactiveBatch,type ReactiveEvent} from './effect-v3-reactive-batch';
import {EFFECT_V3_BOUNDLESS_STATUS_SCHEMA,EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED,simulateEffectV3BoundlessStatus,type BoundlessStatusEvent} from './effect-v3-boundless-status-batch';
import {ControlledReferencePanel,includes,event,start,ok,failed,modelHits,n,t,select,bool,time,later,eligible,ready,roll,target,damage,average,base,basis,confirmedBasis,reader,type Spec,type ReferenceUiProps,type Executor} from './EffectV3ControlledPanel';
export const hasReactiveEffectReference=(id:number)=>[EFFECT_REACTIVE_IDS,EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED].some(ids=>includes(ids,id));
const count=n('count','本次前明確計數'),center=t('center','明確效果中心 ID'),hit=t('hitId','明確命中／擊殺目標 ID',true);
const specs:Record<number,Spec>={
 4242:{trigger:'明確受傷前計數、護甲、平均傷害及效果中心；不推定重置。',fields:[time,eligible,count,n('armor','明確護甲值'),average,center,...target]},
 4342:{trigger:'明確受傷基準、先前能量與最大 HP；滿容量須獨立確認放電。',fields:[time,eligible,n('maxHp','最大 HP',false,1),n('energy','先前實際能量'),n('energyBasis','獨立來傷基準'),select('energyKind','來傷基準種類',[['actual-hp-loss','HP 實際損失'],['damage-before-effect','效果前來傷'],['independent-observed-base','獨立確認基準']]),select('discharge','明確確認放電',bool),center,...target]},
 4354:{trigger:'明確閃避就緒或命中計數後同步；複製須提供視窗內的獨立先前命中。',replay:true,fields:[time,eligible,select('kind','啟動事件',[['dodge','明確閃避'],['hit','明確命中']],true),t('hitId','啟動或後續命中目標 ID'),count,ready,n('prior','後續明確直接命中時間（秒）',false,0,7200),select('priorEligible','後續直接命中合格',bool),damage,later,select('copyEligible','明確確認複製事件合格',bool),select('copyAlive','複製時目標仍存活',bool),n('flee','迴避比例（0.2 代表20%）'),select('copyMode','採用明確傷害分率情境假設',bool),select('composition','迴避合成方式（僅情境）',[['multiplicative','倍乘'],['additive-fraction','分率相加']])]},
 4407:{trigger:'明確擊殺前計數、平均傷害、審判範圍及後續增傷。',fields:[time,eligible,hit,count,average,center,...target,select('marked','確認已由 4485 標記',bool)]},
 4698:{trigger:'明確命中前計數；需指定前方有序穿刺路徑，不假定圓形範圍。',replay:true,fields:[time,eligible,hit,count,t('origin','明確穿刺起點 ID'),select('path','確認候選屬於有序前方路徑',bool),base,basis,...target,select('forward','候選確實在前方路徑',bool)]},
 27025:{trigger:'明確擊殺、機率、活召喚數目及唯一召喚 ID；攻擊另須確認時間及基準。',fields:[time,hit,select('confirmed','明確確認擊殺',bool),roll,n('live','目前存活召喚數'),t('summonId','唯一召喚 ID'),later,select('attack','明確確認召喚攻擊',bool),n('lastAttack','明確上次攻擊時間（秒）'),base,basis,confirmedBasis,...target]},
 27125:{trigger:'明確受擊 HP 損失、冷卻、機率與最大 HP 所屬；區分玩家及目標 HP。',fields:[time,select('confirmed','明確確認受擊',bool),n('loss','實際確認 HP 損失'),ready,roll,n('flameHp','明確最大 HP 基準',false,1),select('owner','最大 HP 所屬',[['player','玩家自己'],['target','指定目標']]),t('ownerTarget','指定 HP 所屬目標 ID'),confirmedBasis,...target]},
 27209:{trigger:'明確命中前毒層或單次已確認毒傷 tick；不推定層數刷新與週期。',replay:true,fields:[time,hit,select('kind','明確事件',[['poison-hit','命中堆疊'],['poison-tick','毒傷 tick']],true),select('confirmed','已確認該事件',bool),count,select('stackConfirmed','已確認目標目前精確層數',bool),base,basis,confirmedBasis]},
 27224:{trigger:'明確受擊及無舊盾時的新護盾，另確認同一護盾破裂；不推定吸收量。',fields:[time,select('confirmed','明確確認受擊',bool),n('loss','實際確認 HP 損失'),ready,n('maxHp','最大 HP',false,1),t('shield','唯一護盾 ID'),select('existing','確認已有護盾',bool),later,select('break','明確確認該護盾破裂',bool),base,basis,confirmedBasis,...target]},
 27298:{trigger:'明確命中前計數、護甲點數及該擊確切基準，採敘述顯示精度。',replay:true,fields:[time,hit,select('confirmed','明確確認命中',bool),count,n('armor','護甲點數'),base,basis,confirmedBasis]},
};
const execute:Executor=(props,label,mode,values,run)=>{
 const id=props.registered.canonicalId,{cards,cardStep}=props,r=reader(values),explicit=Object.keys(values).length>0,info:Record<string,string>={};
 try{
  if(includes(EFFECT_REACTIVE_IDS,id)){
   const events:ReactiveEvent[]=[start];
   if(run?.ledger&&(id===4354||id===4698))for(const h of modelHits(run)){info[h.id]=h.targetId+'（'+h.knownKind+'）';events.push({...event(h.id,h.time),kind:'hit',eligible:true,targetId:h.targetId});}
   if(explicit){
    const e={...event('input',r.reqNum('time')),eligible:r.reqFlag('eligible')},counter=r.num('count');
    const area=()=>{const targets=r.targets(),centerId=r.text('center');return targets&&centerId?{centerId,targets}:undefined;};
    if(id===4242)events.push({...e,kind:'hurt',countBefore4242:counter,armor:r.num('armor'),averageHit:r.num('average'),recoilArea:area()});
    if(id===4342){
     const amount=r.num('energyBasis'),kind=r.text('energyKind');if(amount!==undefined&&kind!=='actual-hp-loss'&&kind!=='damage-before-effect'&&kind!=='independent-observed-base')throw Error('Missing basis');
     events.push({...e,kind:'hurt',maxHp:r.num('maxHp'),energyBefore:r.num('energy'),energyDamageBasis:amount!==undefined&&kind?{amount,kind:kind as 'actual-hp-loss'|'damage-before-effect'|'independent-observed-base'}:undefined,dischargeConfirmed:r.flag('discharge'),chargeArea:area()});
    }
    if(id===4354){
     const kind=r.req('kind');if(kind==='dodge')events.push({...e,kind:'dodge',syncReadyBefore:r.flag('ready')});
     else if(kind==='hit')events.push({...e,kind:'hit',targetId:r.req('hitId'),countBefore4354:counter,syncReadyBefore:r.flag('ready')});
     else throw Error('Invalid event');
     if(r.num('prior')!==undefined)events.push({...event('prior-hit',r.reqNum('prior')),kind:'hit',eligible:r.reqFlag('priorEligible'),targetId:r.req('hitId'),damageBeforeEffect:r.num('damage')});
     if(r.num('later')!==undefined){const comp=r.text('composition');if(comp&&comp!=='multiplicative'&&comp!=='additive-fraction')throw Error('Invalid composition');events.push({...event('copy',r.reqNum('later')),kind:'sync-copy',triggerEventId:e.id,priorHitEventId:'prior-hit',targetId:r.req('hitId'),eligible:r.reqFlag('copyEligible'),targetAlive:r.flag('copyAlive'),hitBefore:r.num('damage'),fleeFraction:r.num('flee'),copyMode:r.flag('copyMode')===true?'damage-fraction':undefined,fleeComposition:comp as 'multiplicative'|'additive-fraction'|undefined});}
    }
    if(id===4407)events.push({...e,kind:'kill',targetId:r.req('hitId'),killCountBefore:counter,averageHit:r.num('average'),judgmentArea:area(),markedBy4485:r.flag('marked')});
    if(id===4698){const path=r.targets(),origin=r.text('origin'),forward=r.flag('forward'),confirmed=r.flag('path');
     events.push({...e,kind:'hit',targetId:r.req('hitId'),countBefore4698:counter,drillPath:path&&origin&&forward!==undefined&&confirmed!==undefined?{originId:origin,confirmedOrderedForwardPath:confirmed,targets:path.map(t=>({...t,inForwardPath:forward})),basis:r.damageBasis()}:undefined});}
   }
   return ok(props,label,replayReactiveBatch({schema:EFFECT_REACTIVE_SCHEMA,mode,cards,events}),events.length,info);
  }
  if(includes(EFFECT_V3_BOUNDLESS_STATUS_IMPLEMENTED,id)){
   const events:BoundlessStatusEvent[]=[start];
   if(run?.ledger&&(id===27209||id===27298))for(const h of modelHits(run)){info[h.id]=h.targetId+'（'+h.knownKind+'）';events.push({...event(h.id,h.time),kind:id===27209?'poison-hit':'armor-hit',targetId:h.targetId,confirmedHit:true});}
   if(explicit){
    const e=event('input',r.reqNum('time')),after=r.num('later'),isReady=r.flag('ready');
    if(id===27025){events.push({...e,kind:'kill',targetId:r.req('hitId'),confirmedKill:r.flag('confirmed'),roll:r.num('roll'),liveSummons:r.num('live'),summonId:r.text('summonId')});
     if(after!==undefined)events.push({...event('attack',after),kind:'skeleton-hit',summonId:r.req('summonId'),activationEventId:e.id,confirmedAttack:r.flag('attack'),target:r.targets()?.[0],lastAttackAt:r.num('lastAttack'),basis:r.confirmedOperand()});}
    if(id===27125){const amount=r.num('flameHp'),owner=r.text('owner');if(amount!==undefined&&owner!=='player'&&owner!=='target')throw Error('Missing owner');
     events.push({...e,kind:'hurt',confirmedHit:r.flag('confirmed'),confirmedHpLoss:r.num('loss'),readyBefore:isReady===undefined?undefined:{27125:isReady},roll:r.num('roll'),flameBasis:amount!==undefined&&owner?{amount,owner:owner as 'player'|'target',targetId:r.text('ownerTarget'),confirmed:r.flag('basisConfirmed')===true}:undefined,targets:r.targets()});}
    if(id===27209){const kind=r.req('kind'),targetId=r.req('hitId');if(kind==='poison-hit')events.push({...e,kind,targetId,confirmedHit:r.flag('confirmed'),activeStacksBefore:r.num('count'),stackStateConfirmed:r.flag('stackConfirmed')});
     else if(kind==='poison-tick')events.push({...e,kind,targetId,confirmedTick:r.flag('confirmed'),activeStacks:r.num('count'),stackStateConfirmed:r.flag('stackConfirmed'),basis:r.confirmedOperand()});else throw Error('Invalid kind');}
    if(id===27224){events.push({...e,kind:'hurt',confirmedHit:r.flag('confirmed'),confirmedHpLoss:r.num('loss'),readyBefore:isReady===undefined?undefined:{27224:isReady},maxHp:r.num('maxHp'),shieldId:r.text('shield'),existingShield:r.flag('existing')});
     if(after!==undefined)events.push({...event('break',after),kind:'shield-break',shieldId:r.req('shield'),activationEventId:e.id,confirmedBreak:r.flag('break'),basis:r.confirmedOperand(),targets:r.targets()});}
    if(id===27298)events.push({...e,kind:'armor-hit',targetId:r.req('hitId'),confirmedHit:r.flag('confirmed'),counterBefore:r.num('count'),armorPoints:r.num('armor'),basis:r.confirmedOperand()});
   }
   return ok(props,label,simulateEffectV3BoundlessStatus({schema:EFFECT_V3_BOUNDLESS_STATUS_SCHEMA,mode,cards,events,cardStep}),events.length,info);
  }
  return failed(label);
 }catch{return failed(label);}
};
export function EffectV3ReactivePanel(props:ReferenceUiProps){
 const {registered}=props,id=registered.canonicalId,spec=specs[id];if(!spec)return null;
 if(registered.catalogId!==id||registered.registryId!==id)return <p>此英雄／副本身分沒有本批精確參考，不套用普通卡數值。</p>;
 return <ControlledReferencePanel props={props} spec={spec} execute={execute}/>;
}
