import {simulateSharedV2NativeTimeline,dummyCardIds,type SharedNativeV2Scene,type DummySource,type Current4985NativeHit} from './dummy-v2-engine.ts';
import {createDamageLedger,aggregateDamage,type DamageEvent,type EffectOutcome} from './damage-event-ledger.ts';
import {canonicalJson} from './version-core.ts';
import {cardAbilities} from './card-combat-score.ts';
import {verifyHistoricalConditionalOperand} from './historical-conditional-native-contacts.ts';
import {verifyHistoricalNativeBranchOperand} from './historical-native-critical-branch.ts';
import {hitMultiplierFormula} from './dummy-v2-event-formula.ts';
import type {FormulaResult} from './formula-engine.ts';
import type {Evidence} from './version-core.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';

/** Existing V2 card calculation only. Damage is an estimate from explicit
 * PRE-card hit model input; neither observed game damage nor full simulation. */
const effectIdFor=(source:DummySource)=>source==='direct'?null:source==='pillarBurn'?'card:'+dummyCardIds.pillar+':burn':'card:'+dummyCardIds[source];
const token=(s:unknown):s is string=>typeof s==='string'&&!!s.trim();
/** A separately resolved/observed talent leaf. It is not executed by V2 nor
 * fed back to card hooks. Caller must prove eligibility and version. Unknown
 * resolved amount stays null, and no total may be declared complete. */
export type ExternalTalentLeaf=Readonly<{id:string;sourceId:`talent:${string}`;parentNativeId:string;skillId:string;target:number;time:number;amount:number|null;reference:string;basis:'resolved-model-leaf'|'unknown'}>;
export function sharedRoleEventLedger(input:SharedNativeV2Scene,coverage:readonly EffectOutcome[],externalTalentLeaves:readonly ExternalTalentLeaf[]=[],current4985Hits:readonly Current4985NativeHit[]=[]){
 // Use exact registered parameters only; no invented effect IDs or rank fallback.
 const ids=[...input.catalogIds];
 for(const a of input.abilities){
  const i=ids.findIndex(id=>{
   const base=HERO_BASE_CARD[id]??id;
   return dummyCardIds[a.effect]===base&&a.hero===(id!==base)&&Number.isInteger(a.level)&&!!cardAbilities[id]?.levels[a.level-1]&&
    canonicalJson(cardAbilities[id].levels[a.level-1])===canonicalJson(a.params);
  });
  if(i<0)throw Error('Unverified shared ability');
  ids.splice(i,1); // one ability can bind to at most one equipped copy
 }
 // Unbound IDs may be static-only or incompatible current-version effects.
 // This module never fills them with legacy values; caller coverage stays strict.
 // If a historical operand is supplied for a critical/overflow native hit,
 // its evidence must agree before allowing it to drive card triggers. Bare
 // explicit synthetic model contacts remain the existing model-only route.
 for(const e of input.events)if(e.kind==='contact'&&e.operand&&(!verifyHistoricalNativeBranchOperand(e.skillId,e.critical,e.operand)||!verifyHistoricalConditionalOperand(e.skillId,e.operand)))throw Error('Unverified historical native branch');
 const result=simulateSharedV2NativeTimeline(input,current4985Hits);
 const versionId=input.modelVersion+':shared-v2-model',evidence={reference:'RC41 dummy-v2-engine shared runtime',sourceVersion:input.modelVersion,confidence:'estimated' as const,scope:'Explicit pre-card-model contacts, shared historical V2 card state; not server-complete.'};
 const nativeById=new Map(input.events.map(e=>[e.id,e]));
 function capturedFormula(key:string,amount:number,expression:string,substituted:string,inputs:Record<string,unknown>,units:Record<string,string>,rounding:string,note:string,reference:string):FormulaResult{
  const ev:Evidence={...evidence,reference,scope:note};
  return {status:'known',versionId,formulaKey:key,value:amount,unit:'damage',confidence:'estimated',reason:null,trace:{domain:'damage',expression,substituted,inputs,inputUnits:units,rounding,assumptions:[note],resolvedRules:{},evidence:[{key,definedIn:versionId,evidence:ev}]}};
 }
 function formulaFor(e:typeof result.events[number]):FormulaResult|null{
  if(e.source==='direct'){
   const native=nativeById.get(e.observation.nativeEventId??'');
   if(native?.kind!=='contact'||!native.operand)return null;
   const o=native.operand,values=Object.values(o.factors);
   if(o.sourceVersion!=='0.28.31'||o.sourceSha!=='67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b'||o.rounding!=='nearest-min-one'||!Number.isFinite(o.baseComponent)||o.baseComponent<=0||!values.length||!values.every(v=>Number.isFinite(v)&&v>=0))return null;
   const unrounded=o.baseComponent*values.reduce((n,v)=>n*v,1);
   if(Math.abs(unrounded-o.unrounded)>16*Number.EPSILON*Math.max(1,unrounded)||Math.max(1,Math.round(unrounded))!==e.amount||!verifyHistoricalNativeBranchOperand(native.skillId,native.critical,o))return null;
   return capturedFormula(o.branch?'role-native:historical-explicit-critical-branch':'role-native:historical-direct-midpoint',e.amount,'round(max(1, {base} × product({factors})))',`round(max(1, ${o.baseComponent} × ${values.join(' × ')}))`,{base:o.baseComponent,factors:o.factors,unrounded,...(o.branch?{criticalBranch:o.branch}:{}),...(o.component?{nativeComponent:o.component}:{})}, {base:'skill coefficient',factors:'resolved multiplier map',unrounded:'damage',...(o.branch?{criticalBranch:'explicit historical native contact operands'}:{}),...(o.component?{nativeComponent:'exact conditional component reference'}:{})},'Nearest integer; minimum 1',o.branch?'Explicit old native critical/overflow branch; per-contact flags and operands supplied; no current server settlement guarantee.':'Exact historical ordinary midpoint operands; no current server settlement guarantee.','exact-old-hit.ts:'+o.sourceSha);
  }
  const burn=e.observation.burnFormula;
  if(burn&&['ifrit','areaBurn','pillarBurn'].includes(e.source)){
   const {pending,ticks,burnMultiplier}=burn;
   if(ticks>0&&pending/ticks*burnMultiplier===e.amount)return capturedFormula('shared-v2:'+e.source+':burn-tick',e.amount,'{pending} / {ticks} × {burnMultiplier}',`${pending} / ${ticks} × ${burnMultiplier}`,{pending,ticks,burnMultiplier,contributors:e.observation.contributors?.map(c=>({skillId:c.skillId,amount:c.amount}))??[]},{pending:'damage',ticks:'ticks',burnMultiplier:'multiplier',contributors:'attributed model damage'},'None','Shared V2 delayed pool arithmetic, not server burn formula or initial application proof.','dummy-v2-engine.ts:tickBurns');
  }
  return hitMultiplierFormula(versionId,e.source,e.amount,e.observation.calculation);
 }
 const rows:DamageEvent[]=result.events.map(e=>({id:'v2:'+e.observation.ordinal,versionId,time:e.time,targetId:'target:'+e.target,skillId:e.observation.skillId,effectId:effectIdFor(e.source),role:'damage',amount:e.amount,formula:formulaFor(e),evidence,
  ...(e.observation.parentOrdinal===undefined?{}:{parentId:'v2:'+e.observation.parentOrdinal}),reason:'Existing V2 damage contribution: '+e.source}));
 const parents=new Map(result.events.filter(e=>e.source==='direct').map(e=>[e.observation.nativeEventId,e]));
 const leafIds=new Set<string>();
 for(const leaf of externalTalentLeaves){
  const parent=parents.get(leaf.parentNativeId);
  if(!token(leaf.id)||leafIds.has(leaf.id)||!leaf.sourceId.startsWith('talent:')||!token(leaf.reference)||!parent||leaf.skillId!==parent.observation.skillId||
   !Number.isInteger(leaf.target)||leaf.target<0||leaf.target>=input.targetCount||!Number.isFinite(leaf.time)||leaf.time<parent.time||leaf.time>input.duration||
   !(leaf.amount===null&&leaf.basis==='unknown'||typeof leaf.amount==='number'&&Number.isFinite(leaf.amount)&&leaf.amount>=0&&leaf.basis==='resolved-model-leaf'))throw Error('Invalid or unresolved external talent leaf');
  leafIds.add(leaf.id);
  rows.push({id:'talent-leaf:'+leaf.id,versionId,time:leaf.time,targetId:'target:'+leaf.target,skillId:leaf.skillId,effectId:leaf.sourceId,parentId:'v2:'+parent.observation.ordinal,role:'damage',amount:leaf.amount,formula:null,evidence:{...evidence,reference:leaf.reference},reason:'External explicit talent leaf; no runtime recalc or feedback.'});
 }
 // Partial by design. Unresolved skill/event scheduling or unsupported mechanics
 // must not turn known V2 subtotal into an asserted full role DPS.
 const effects:EffectOutcome[]=[...coverage,...(result.unresolvedCardHookEventIds.length?[{effectId:'role:unknown-native-hit-hook',status:'unknown' as const,reason:'Direct reference contacts have unresolved card-hook eligibility; excluded from card trigger state.'}]:[]),{effectId:'role:complete-server-parity',status:'unknown',reason:'Native scheduling, settlement and remaining card/talent/set effects are not verified as complete current server execution.'}];
 const ledger=createDamageLedger(versionId,input.duration,'target:0',rows,effects);
 const activationByDamageEvent=Object.fromEntries(result.events.flatMap(e=>e.observation.activationId?[['v2:'+e.observation.ordinal,e.observation.activationId]]:[]));
 const missingFormulaSources=[...new Set(rows.filter(e=>!e.formula).map(e=>JSON.stringify([e.skillId,e.effectId])))];
 return {...result,ledger,activationByDamageEvent,missingFormulaSources,all:aggregateDamage(ledger,'skill-effect','all'),main:aggregateDamage(ledger,'skill-effect','main')};
}
