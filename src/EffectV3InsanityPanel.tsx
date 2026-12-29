import {EFFECT_V3_INSANITY_SCHEMA,EFFECT_V3_INSANITY_IMPLEMENTED,simulateEffectV3InsanityBatch,type InsanityEvent} from './effect-v3-insanity-batch';
import {EFFECT_V3_BOUNDLESS_SECONDARY_IDS,simulateBoundlessSecondaryV3,type BoundlessSecondaryEvent} from './effect-v3-boundless-secondary';
import {EFFECT_V3_SCHEMA} from './effect-v3-event-contract';
import {ControlledReferencePanel,includes,event,start,ok,failed,n,t,select,bool,kinds,time,later,roll,target,damage,average,base,hp,reader,type Spec,type ReferenceUiProps,type Executor} from './EffectV3ControlledPanel';
export const hasInsanityEffectReference=(id:number)=>[EFFECT_V3_INSANITY_IMPLEMENTED,EFFECT_V3_BOUNDLESS_SECONDARY_IDS].some(ids=>includes(ids,id));
const kill=[t('killId','明確被擊殺目標 ID',true),select('killKind','被擊殺目標類型',kinds,true),select('cause','擊殺來源',[['ordinary','一般擊殺'],['servant4685','僕從'],['chest4686','寶箱'],['fox4687','狐火'],['unknown','未知']],true)];
const count=n('count','本次前明確計數');
const spawn=[n('spawnTime','明確實體出現時間（秒）',false,0,7200),t('entityId','明確實體 ID')];
const setFields=[select('policy','S8 套裝處理',[['external','外部分開處理（不重複覆寫）'],['local-reference','本次獨立採本地配對參考']]),n('rageTime','此前明確狂怒開始時間（秒）',false,0,7200),n('ragePoints','明確狂怒點數'),select('rageConfirmed','確認狂怒已達門檻',bool)];
const dps=n('dps','獨立輸出速率基準（DPS）');
const key=select('key','確認鑰匙效果已啟動',bool);
const specs:Record<number,Spec>={
 4683:{trigger:'明確受擊反傷；來傷基準須獨立確認，承傷代價不等同傷害。',fields:[time,select('confirmed','明確確認受到命中',bool),t('attacker','攻擊者 ID'),select('attackerKind','攻擊者類型',kinds),base,...setFields]},
 4684:{trigger:'明確擊殺計數後變身，需另確認變身及普攻；損益各自顯示。',fields:[time,...kill,count,n('transform','明確變身時間（秒）',false,0,7200),later,damage,...target,...setFields]},
 4685:{trigger:'明確擊殺及機率後僕從出現、現有 HP 代價及明確攻擊。',fields:[time,...kill,roll,...spawn,n('ownerHp','出現前玩家目前 HP'),later,average,...target,...setFields]},
 4686:{trigger:'明確擊殺出現寶箱並確認爆炸時點，或獨立核對技能冷卻代價。',fields:[select('kind','明確事件',[['kill','擊殺／寶箱'],['cast','施放／冷卻代價']],true),time,t('killId','明確被擊殺目標 ID'),select('killKind','被擊殺目標類型',kinds),select('cause','擊殺來源',[['ordinary','一般擊殺'],['servant4685','僕從'],['chest4686','寶箱'],['fox4687','狐火'],['unknown','未知']]),roll,...spawn,later,average,...target,t('skill','已施放技能 ID'),n('cooldown','代價前明確技能冷卻（秒）'),...setFields]},
 4687:{trigger:'明確移動距離、火跡出現與 tick，或獨立停止移動代價；不推定移速聯動。',fields:[select('kind','明確事件',[['move','移動／火跡'],['stationary','停止移動代價']],true),time,n('moveDistance','離上次火跡明確距離'),...spawn,later,n('speed','移速加成比例（零代表無加成）'),n('speedFactor','獨立確認有效移速倍率'),average,...target,select('stationary','確認玩家靜止不動',bool),...setFields]},
 4688:{trigger:'明確命中計數達門檻的治療及護盾，或自然／移動回復代價。',fields:[select('kind','明確事件',[['hit','合格命中'],['regen','回復代價']],true),time,select('counted','本次命中明確列入計數',bool),count,...hp,select('regenKind','回復來源',[['natural','自然回復'],['movement','移動回復'],['other','其他回復']]),n('regen','代價前明確回復量'),...setFields]},
 27304:{trigger:'明確曾命中的目標及獨立 DPS／穿透比例。僅速率參考。',fields:[time,select('confirmed','確認此前曾命中指定目標',bool),...target,dps,n('penetration','穿透比例（0.2 代表20%）'),key]},
 27308:{trigger:'明確致死選擇及共享冷卻；不得推定和其他保護的優先級。',fields:[time,n('hp','判定前 HP'),damage,n('shared','共享剩餘冷卻（秒）'),select('selected','明確選中此最後恩典效果',bool)]},
 27310:{trigger:'明確祈願聖光機會、目標、基準 DPS、HP 比例與鑰匙狀態。',fields:[time,...target,dps,...hp,key]},
 27329:{trigger:'明確最近目標、基準 DPS、急速比例與鑰匙狀態。僅速率參考。',fields:[time,select('nearest','已確認為最近的目標',bool),...target,dps,n('haste','急速比例（0.2 代表20%）'),key]},
 27328:{trigger:'明確女武神視窗及後續命中，主目標倍率及其他範圍傷害分開。',fields:[time,later,t('primary','明確主目標 ID'),select('primaryKind','主目標類型',kinds),n('primaryDistance','主目標距離（公尺）'),select('primaryAlive','明確主目標存活',bool),damage,n('splashBase','獨立濺射基準'),...target]},
};
const execute:Executor=(props,label,mode,values)=>{
 const {registered,cards,cardStep}=props,id=registered.canonicalId,r=reader(values),explicit=Object.keys(values).length>0;
 try{
  if(includes(EFFECT_V3_INSANITY_IMPLEMENTED,id)){
   const events:InsanityEvent[]=[start];
   if(explicit){
    const e={...event('input',r.reqNum('time')),actor:'player' as const},after=r.num('later');
    if(r.num('rageTime')!==undefined)events.push({...event('rage',r.reqNum('rageTime')),actor:'player',kind:'rage-start',ragePoints:r.num('ragePoints'),confirmed:r.flag('rageConfirmed')});
    function killEvent():Extract<InsanityEvent,{kind:'kill'}>{
     const cause=r.req('cause');if(cause!=='ordinary'&&cause!=='servant4685'&&cause!=='chest4686'&&cause!=='fox4687'&&cause!=='unknown')throw Error('Invalid cause');
     return {...e,kind:'kill' as const,targetId:r.req('killId'),targetKind:r.kind('killKind'),cause};
    }
    if(id===4683){const attacker=r.text('attackerKind');events.push({...e,kind:'hurt',confirmedHit:r.flag('confirmed'),attackerId:r.text('attacker'),attackerKind:attacker?r.kind('attackerKind'):undefined,reflectBasisDamage:r.num('base')});}
    if(id===4684){events.push({...killEvent(),bullCounterBefore:r.reqNum('count')});
     if(r.num('transform')!==undefined)events.push({...event('transform',r.reqNum('transform')),actor:'player',kind:'transform',parentKillId:e.id});
     if(after!==undefined)events.push({...event('after',after),actor:'player',kind:'basic-hit',hitDamage:r.num('damage'),splashTargets:r.targets()});
    }
    if(id===4685||id===4686&&r.req('kind')==='kill'){
     const kill=killEvent(),roll=r.num('roll');
     events.push({...kill,...(roll===undefined?{}:{rolls:id===4685?{4685:roll}:{4686:roll}})});
     if(r.num('spawnTime')!==undefined)events.push({...event('spawn',r.reqNum('spawnTime')),actor:'player',kind:'spawn',source:id,entityId:r.req('entityId'),parentEventId:e.id,ownerHpBefore:r.num('ownerHp')});
     if(after!==undefined){if(id===4685)events.push({...event('after',after),actor:'player',kind:'tick',source:4685,entityId:r.req('entityId'),averageHit:r.num('average'),selectedTarget:r.targets()?.[0]});
      else events.push({...event('after',after),actor:'player',kind:'explode',entityId:r.req('entityId'),averageHit:r.num('average'),targets:r.targets()});
     }
    }else if(id===4686&&r.req('kind')==='cast')events.push({...e,kind:'cast',skillId:r.req('skill'),cooldownBeforePenalty:r.num('cooldown')});
    if(id===4687){
     if(r.req('kind')==='move'){
      events.push({...e,kind:'move',distanceSinceLastTrail:r.num('moveDistance')});
      if(r.num('spawnTime')!==undefined)events.push({...event('spawn',r.reqNum('spawnTime')),actor:'player',kind:'spawn',source:4687,entityId:r.req('entityId'),parentEventId:e.id});
      if(after!==undefined)events.push({...event('after',after),actor:'player',kind:'tick',source:4687,entityId:r.req('entityId'),averageHit:r.num('average'),targets:r.targets(),moveSpeedBonus:r.num('speed'),effectiveSpeedFactor:r.num('speedFactor')});
     }else if(r.req('kind')==='stationary')events.push({...e,kind:'movement-state',ownerStationary:r.flag('stationary')});
    }
    if(id===4688){
     if(r.req('kind')==='hit')events.push({...e,kind:'hit',countsForDrain:r.flag('counted'),drainCounterBefore:r.reqNum('count'),actorMaxHp:r.num('maxHp'),actorHpBefore:r.num('hp')});
     else {const source=r.req('regenKind');if(source!=='natural'&&source!=='movement'&&source!=='other')throw Error('Unknown source');events.push({...e,kind:'regen',source,amountBeforePenalty:r.num('regen')});}
    }
   }
   // All supplied role slots belong to the player's own current simulator configuration.
   const setPolicy=r.text('policy')==='local-reference'?'local-reference':'external';
   return ok(props,label,simulateEffectV3InsanityBatch({schema:EFFECT_V3_INSANITY_SCHEMA,mode,cards,events,cardStep,setPolicy}),events.length);
  }
  if(includes(EFFECT_V3_BOUNDLESS_SECONDARY_IDS,id)){
   const events:BoundlessSecondaryEvent[]=[start];
   if(explicit){
    const e=event('input',r.reqNum('time')),target=r.targets()?.[0],after=r.num('later'),dps=r.num('dps'),keyEffectActive=r.flag('key');
    if(id===27304)events.push({...e,kind:'guardian-key',previousHitConfirmed:r.flag('confirmed'),target,dps,penetrationRatio:r.num('penetration'),keyEffectActive});
    if(id===27308)events.push({...e,kind:'last-grace-hurt',hpBefore:r.num('hp'),damageBeforeEffect:r.num('damage'),sharedCooldownRemaining:r.num('shared'),graceSelected:r.flag('selected')});
    if(id===27310)events.push({...e,kind:'prayer-light',target,dps,hpBefore:r.num('hp'),maxHp:r.num('maxHp'),keyEffectActive});
    if(id===27329)events.push({...e,kind:'army-dead',target,nearestConfirmed:r.flag('nearest'),dps,hasteRatio:r.num('haste'),keyEffectActive});
    if(id===27328){events.push({...e,kind:'valkyrie-window'});
     if(after!==undefined){const primaryId=r.text('primary'),primaryAlive=r.flag('primaryAlive'),primaryDistance=r.num('primaryDistance');const primary=primaryId&&primaryAlive!==undefined&&primaryDistance!==undefined?{id:primaryId,alive:primaryAlive,distance:primaryDistance,kind:r.kind('primaryKind')}:undefined;
      events.push({...event('hit',after),kind:'valkyrie-hit',windowEventId:e.id,target:primary,damageBeforeEffect:r.num('damage'),splashBase:r.num('splashBase'),splashTargets:target?[target]:undefined});
     }
    }
   }
   return ok(props,label,simulateBoundlessSecondaryV3({schema:EFFECT_V3_SCHEMA,mode,cards,events,cardStep}),events.length);
  }
  return failed(label);
 }catch{return failed(label);}
};
export function EffectV3InsanityPanel(props:ReferenceUiProps){
 const spec=specs[props.registered.canonicalId];if(!spec)return null;
 return <ControlledReferencePanel props={props} spec={spec} execute={execute}/>;
}
