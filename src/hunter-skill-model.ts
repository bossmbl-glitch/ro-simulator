import {hansSkillComponent} from './hans-skill-components.ts';

/** Independent HANS registration fact, not a JERRY combat model. Source checked
 * 2026-12-29: soul_linker-DllBVIRO.hz79eb5811.js, SHA-256
 * e89abb2669386aaf890bf938b48e77776df3c0eb8a6a1efbe51ffac76d110f67.
 * Existing catalog identity is pinned separately. The source version is unknown.
 * No hit totals, attack-power, skill availability, DPS, or runtime overrides are
 * inferred from registered coefficients. */
const sha='e89abb2669386aaf890bf938b48e77776df3c0eb8a6a1efbe51ffac76d110f67';
const catalogSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const archer=['double_strafe','arrow_shower','arrow_rain','arrow_repel','retreat','arcane_shot','fire_arrow','concentration'] as const;
const hunter=['blitz_beat','detecting','claymore_trap','sandman','beast_strafing','phantasmic_arrow'] as const;
const ranger=['arrow_storm','fear_breeze','cluster_bomb','electric_shocker','warg_strike','aimed_bolt'] as const;
type HunterJob='archer'|'hunter'|'ranger';
type Id=typeof archer[number]|typeof hunter[number]|typeof ranger[number];
const nonDamage:ReadonlySet<Id>=new Set(['concentration','detecting','sandman','fear_breeze']);
/** Known registration constants that the generic ae() extractor cannot read.
 * ko() consumes the separately resolved damage modifier; its base is not proof
 * of effective in-game damage nor a level-growth formula. Warg's registration
 * constant is 99, adjusted by the declared 1.7 registration multiplier and rounded
 * to 168. Blitz, trap, warg and shock all have unresolved runtime modifiers. */
const special:Partial<Record<Id,{base:number;levelGrowth:number|null}>>={
 double_strafe:{base:56/1.5,levelGrowth:.2},
 blitz_beat:{base:33,levelGrowth:null},
 claymore_trap:{base:69,levelGrowth:null},
 warg_strike:{base:168,levelGrowth:null},
 electric_shocker:{base:12,levelGrowth:null},
};

export function hunterSkillRegistration(input:{job:string;skill:string;level:unknown;sourceSha:unknown;catalogSha:unknown}){
 if(input.sourceSha!==sha||input.catalogSha!==catalogSha)return null;
 const lineage:Readonly<Record<HunterJob,readonly Id[]>>={archer,hunter:[...archer,...hunter],ranger:[...archer,...hunter,...ranger]};
 if(!Object.hasOwn(lineage,input.job)||!lineage[input.job as HunterJob].includes(input.skill as Id))return null;
 const id=input.skill as Id;
 const shared=hansSkillComponent(id,input.catalogSha,input.level);
 if(!shared)return null;
 if(nonDamage.has(id))return {kind:'support' as const,id,base:null,levelGrowth:null,scalar:null,cooldown:shared.cooldown};
 const facts=special[id]??shared.component;
 if(!facts)return null;
 // Without known explicit level growth, expose registration base, not a level
 // scalar. In particular a default level of 1 cannot establish resolved mod().
 const valid=typeof input.level==='number'&&Number.isSafeInteger(input.level)&&input.level>0;
 const scalar=valid&&facts.levelGrowth!==null?facts.base*(1+facts.levelGrowth*((input.level as number)-1)):null;
 return {kind:'registration-component' as const,id,base:facts.base,levelGrowth:facts.levelGrowth,
  scalar:scalar!==null&&Number.isFinite(scalar)&&scalar<=Number.MAX_SAFE_INTEGER?scalar:null,cooldown:shared.cooldown};
}
