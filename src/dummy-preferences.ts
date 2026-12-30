/** User-selected model scene preferences only. No measured damage, trials,
 * result, history, inventory or assumed learned-skill data is stored here. */
export type DummyPreferences=Readonly<{
 schema:1;targetCount:string;targetsHit:string;spread:string;duration:string;gap:string;hurtGap:string;
 level:string;mode:'raid'|'expedition';boss:boolean;signature:boolean;jerrySignature:string;burnCrit:boolean;ranking:'all'|'primary';
}>;
export const defaultDummyPreferences:DummyPreferences=Object.freeze({schema:1,targetCount:'4',targetsHit:'',spread:'1',duration:'30',
 gap:'',hurtGap:'',level:'1',mode:'raid',boss:true,signature:false,jerrySignature:'',burnCrit:false,ranking:'all'});
function numeric(value:unknown,min:number,max:number,integer=false,optional=false){
 if(optional&&value==='')return true;
 if(typeof value!=='string'||value.length>32||!/^\d*(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)||value==='')return false;
 const n=Number(value);return Number.isFinite(n)&&n>=min&&n<=max&&(!integer||Number.isInteger(n));
}
export function isDummyPreferences(value:unknown):value is DummyPreferences{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const p=value as DummyPreferences,keys=Object.keys(defaultDummyPreferences);
 return Object.keys(p).length===keys.length&&keys.every(k=>Object.hasOwn(p,k))&&p.schema===1&&
  numeric(p.targetCount,1,12,true)&&numeric(p.targetsHit,1,Number(p.targetCount),true,true)&&
  numeric(p.spread,0,60)&&numeric(p.duration,1,120)&&numeric(p.gap,.1,120,false,true)&&numeric(p.hurtGap,0,120,false,true)&&
  numeric(p.level,1,30,true)&&numeric(p.jerrySignature,1,100,false,true)&&(p.mode==='raid'||p.mode==='expedition')&&
  [p.boss,p.signature,p.burnCrit].every(v=>typeof v==='boolean')&&(p.ranking==='all'||p.ranking==='primary');
}

/** Validated shared battle environment. Editor strings stay transient; no save migration. */
export type SharedDummyScene=Readonly<{mode:'raid'|'expedition';primaryBoss:boolean;targetCount:number;targetsHit:number;radius:number;duration:number}>;
export function sharedDummyScene(p:Pick<DummyPreferences,'mode'|'boss'|'targetCount'|'targetsHit'|'spread'|'duration'>):SharedDummyScene|null{
 if((p.mode!=='raid'&&p.mode!=='expedition')||typeof p.boss!=='boolean'||!numeric(p.targetCount,1,12,true)||!numeric(p.targetsHit,1,Number(p.targetCount),true,true)||!numeric(p.spread,0,60)||!numeric(p.duration,1,120))return null;
 return {mode:p.mode,primaryBoss:p.boss,targetCount:Number(p.targetCount),targetsHit:p.targetsHit===''?Number(p.targetCount):Number(p.targetsHit),radius:Number(p.spread),duration:Number(p.duration)};
}
export const sharedSceneLabel=(s:SharedDummyScene)=>[s.mode==='raid'?'團本':'一般遠征',s.primaryBoss?'首領':'一般怪',s.targetCount+' 目標',s.targetsHit+' 每波命中',s.radius+' 公尺',s.duration+' 秒'].join(' · ');
