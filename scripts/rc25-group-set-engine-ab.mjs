import assert from 'node:assert/strict';
import cat from '../public/data/catalog.json' with {type:'json'};
import sets from '../src/data/hans-card-sets.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {automaticJerrySetAudit} from '../src/jerry-set-auto-audit.ts';
import {dummyCardAbility,previewDummyV2} from '../src/dummy-v2-engine.ts';
const step=cat.lapRules.cardStep,options=cardOptions(cat.cards,cat.lapRules,'guillotine_cross');
const chosen={S1:[4346,4347,4348],S2:[4392,4354,4669],S3:[4690,4692,4248],S4:[4678,4088],S5:[4680,4013,4087,4681],S6:[4690,4692],S7:[4462,4352,4242],S8:[4683,4684,4685],S9:[4220,4331],S10:[4586,4587,4589,4583],S11:[4592,4590],S12:[300215,300216,300217],S13:[300001,4476,4470],S14:[27358,27103,4606],S15:[4626,4627,4629],S16:[4591,300195,27209],S17:[4457,27298]};
const get=id=>options.find(c=>c.card.id===id&&c.lap===6&&!c.plus);
const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'100',primaryHp:'100',measured:'100',jerrySignature:'1'};
const scene=cards=>({modelId:'set-ab-rc24',job:'guillotine_cross',skill:'rolling_cutter',level:1,mode:'expedition',skillBonus:0,trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:[],duration:20,gap:1,targetCount:2,targetsHit:1,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,playerMaxHp:500,rawGearCardFlee:0,catalogIds:cards.map(c=>c.card.id),abilities:cards.map(c=>dummyCardAbility(c,step)).filter(Boolean),direct:{basis:'measured-input-estimate',measuredCrit:100,overflow:0}});
const result=[];
for(const set of sets.sets){
 const ids=chosen[set.id],on=ids.map(get),off=ids.slice(0,-1).map(get);assert.ok(on.every(Boolean));
 const member=cards=>automaticJerrySetAudit(cards,step,'expedition',false).rows.find(r=>r.membership.setId===set.id).membership;
 const active=member(on),not=member(off);assert.ok(active.activatedTiers.length,set.id);assert.equal(not.activatedTiers.length,0,set.id);
 const a=scene(on),b=scene(off);assert.deepEqual(a.abilities,b.abilities,set.id);
 const ar=previewDummyV2(a,controls),br=previewDummyV2(b,controls);
 for(const k of ['jerry','reference']){assert.deepEqual(ar[k].report,br[k].report,set.id+':'+k);assert.equal(ar[k].allDps,br[k].allDps);assert.equal(ar[k].primaryDps,br[k].primaryDps);}
 result.push({id:set.id,on:ids,off:ids.slice(0,-1),onTiers:active.activatedTiers,offTiers:not.activatedTiers,sameV2Abilities:a.abilities.map(x=>x.effect),jerry:{allDps:ar.jerry.allDps,primaryDps:ar.jerry.primaryDps},reference:{allDps:ar.reference.allDps,primaryDps:ar.reference.primaryDps},sameReport:true});
}
console.log(JSON.stringify({source:'544d3e187df0457bc1890ac171ff821138e0101b',scope:'fixed direct and matched V2 abilities with one non-V2 member toggled; first tier crossing on/off; not game test or actual equipment stat comparison',passed:result.length,rows:result},null,2));
