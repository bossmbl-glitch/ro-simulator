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
