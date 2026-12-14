import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {equipmentUsableBy,weaponType} from '../src/weapon-filters.ts';
import {legendarySkillAffixPool,thirdJobReforgeOverview,THIRD_JOB_LIST,SKILL_AFFIX_RULES} from '../src/skill-affix.ts';

const item=(id)=>catalog.items.find(x=>x.id===id);
const nonStarter=(x)=>!(x.sources.length>0&&x.sources.every(s=>s.sourceType==='starter'));

test('HZAF rules metadata matches 2026-12-10 client',()=>{
 assert.equal(SKILL_AFFIX_RULES.highTier,3);
 assert.deepEqual(SKILL_AFFIX_RULES.excludedSkills,['frost_diver']);
 assert.deepEqual(SKILL_AFFIX_RULES.noShieldJobs,['archer','hunter','gunslinger']);
 assert.deepEqual(SKILL_AFFIX_RULES.needsShieldSkills,['shield_bash','shield_boomerang','shield_charge']);
 assert.deepEqual(SKILL_AFFIX_RULES.weaponRestrictedSkills,{holy_smite:['클럽','너클','책']});
 assert.equal(THIRD_JOB_LIST.length,16);
});

test('3rd-job characters roll their own 3rd-job skills starting at T3 boundary on usable legendaries',()=>{
 // Glorious Claymore #1187 (2H sword, swordsman)
 const claymore=item(1187);
 const rkT3=legendarySkillAffixPool(claymore,'rune_knight',3);
 assert.equal(rkT3.highTier,true);
 assert.equal(rkT3.canRollThirdJob,true);
 assert.equal(rkT3.isTwoHand,true);
 assert.deepEqual(rkT3.third.map(s=>s.id).sort(),['dragon_breath','hundred_spear','ignition_break','wind_cutter']);
 // HZAF mine includes all 2nd-job skills of the same first job (Knight + Crusader, minus shield skills on 2H).
 assert.ok(rkT3.second.some(s=>s.jobId==='knight')&&rkT3.second.some(s=>s.jobId==='crusader'));
 assert.ok(!rkT3.all.some(s=>['shield_bash','shield_boomerang','shield_charge'].includes(s.id)));
 // Same weapon at T2 only rolls 1st-job swordsman skills (excluding shield_bash on 2H)
 const rkT2=legendarySkillAffixPool(claymore,'rune_knight',2);
 assert.equal(rkT2.highTier,false);
 assert.equal(rkT2.canRollThirdJob,false);
 assert.ok(rkT2.first.length>0&&rkT2.second.length===0&&rkT2.third.length===0);
 assert.ok(!rkT2.all.some(s=>s.id==='shield_bash'));
 // Non-3rd job at T10 gets 2nd-job skills only
 const knightT10=legendarySkillAffixPool(claymore,'knight',10);
 assert.equal(knightT10.canRollThirdJob,false);
 assert.ok(knightT10.second.length>0);
 // Warlock cannot use 2H sword, so Warlock 3rd-job skills must NOT appear on Claymore
 const warlockClaymore=legendarySkillAffixPool(claymore,'warlock',10);
 assert.equal(warlockClaymore.canRollThirdJob,false);
});

test('Every non-starter catalog item usable by a 3rd job enables that 3rd job pool at T3+',()=>{
 for(const it of catalog.items.filter(nonStarter)){
  for(const j of THIRD_JOB_LIST){
   if(equipmentUsableBy(it,j.id)){
    const pool=legendarySkillAffixPool(it,j.id,3);
    assert.equal(pool.canRollThirdJob,true,`Expected 3rd-job skills for ${j.id} on #${it.id} ${it.name}`);
   }
  }
 }
});

test('Frost Diver excluded, non-starter shields exclude archer/hunter/gunslinger, and holy_smite respects weapon types',()=>{
 const robe=catalog.items.find(x=>nonStarter(x)&&x.slot==='armor'&&x.jobs.includes('mage'));
 const mageT1=legendarySkillAffixPool(robe,'mage',1);
 assert.ok(mageT1.first.length>0);
 assert.ok(!mageT1.all.some(s=>s.id==='frost_diver'));
 const warlockT10=legendarySkillAffixPool(robe,'warlock',10);
 assert.deepEqual(warlockT10.third.map(s=>s.id).sort(),['comet','crimson_rock','jack_frost','summon_spheres','tetra_vortex']);

 const shield=catalog.items.find(x=>nonStarter(x)&&x.slot==='shield'&&x.jobs.length===0);
 assert.ok(shield);
 const rangerShield=legendarySkillAffixPool(shield,'ranger',10);
 assert.ok(rangerShield.all.length>0&&rangerShield.third.length>0);
 assert.ok(!rangerShield.all.some(s=>s.jobId==='archer'||s.jobId==='hunter'));
 const rebShield=legendarySkillAffixPool(shield,'rebellion_rank3',10);
 assert.ok(rebShield.all.length>0&&rebShield.third.length>0);
 assert.ok(!rebShield.all.some(s=>s.jobId==='gunslinger'));

 const starterMace=item(1501);
 assert.equal(legendarySkillAffixPool(starterMace,'acolyte',1).isStarter,true);
 assert.deepEqual(legendarySkillAffixPool(starterMace,'acolyte',1).all,[]);
 const mace=item(1504);
 const rod=item(1604);
 const knuckle=catalog.items.find(x=>nonStarter(x)&&weaponType(x)==='knuckle');
 const book=catalog.items.find(x=>nonStarter(x)&&weaponType(x)==='book');
 assert.ok(knuckle&&book);
 assert.ok(legendarySkillAffixPool(mace,'acolyte',1).all.some(s=>s.id==='holy_smite'));
 assert.ok(legendarySkillAffixPool(knuckle,'acolyte',1).all.some(s=>s.id==='holy_smite'));
 assert.ok(legendarySkillAffixPool(book,'acolyte',1).all.some(s=>s.id==='holy_smite'));
 assert.ok(!legendarySkillAffixPool(rod,'acolyte',1).all.some(s=>s.id==='holy_smite'));
});

test('2nd-job weapons (katar), EXTRA/REMOVE weapon rules (bow), unspecified job union, Ninja/Gunslinger, and Super Novice',()=>{
 const katar=catalog.items.find(x=>nonStarter(x)&&weaponType(x)==='katar');
 assert.ok(katar);
 const gxT2=legendarySkillAffixPool(katar,'guillotine_cross',2);
 assert.equal(gxT2.canRollThirdJob,false);
 assert.ok(gxT2.first.every(s=>s.jobId==='thief')&&gxT2.first.length>0);
 const gxT10=legendarySkillAffixPool(katar,'guillotine_cross',10);
 assert.equal(gxT10.canRollThirdJob,true);
 assert.ok(gxT10.second.every(s=>s.jobId==='assassin')&&gxT10.second.length>0);

 // Archer-only bow adds rogue (shadow_chaser can roll 3rd-job skills) and excludes assassin (guillotine_cross cannot)
 const bow=catalog.items.find(x=>nonStarter(x)&&weaponType(x)==='bow'&&x.jobs.length===1&&x.jobs[0]==='archer');
 assert.ok(bow);
 const scBow=legendarySkillAffixPool(bow,'shadow_chaser',10);
 assert.equal(scBow.canRollThirdJob,true);
 assert.ok(scBow.second.length>0&&scBow.second.every(s=>s.jobId==='rogue'));
 assert.equal(legendarySkillAffixPool(bow,'guillotine_cross',10).canRollThirdJob,false);

 // Unspecified job at T3+ returns multi-job union with no 3rd-job skills
 const allJobArmor=catalog.items.find(x=>nonStarter(x)&&x.slot==='armor'&&x.jobs.length===0);
 const unspec=legendarySkillAffixPool(allJobArmor,'',10);
 assert.equal(unspec.third.length,0);
 assert.ok(unspec.second.length>=20);

 // Ninja / Gunslinger 3rd jobs keep 1st-job companion pool at T3+ via legendarySkillAffixPool & overview
 const kagPool=legendarySkillAffixPool(allJobArmor,'kagerou_rank3',10);
 assert.equal(kagPool.third.length,5);
 assert.ok(kagPool.first.every(s=>s.jobId==='ninja')&&kagPool.second.length===0);
 const rebPool=legendarySkillAffixPool(allJobArmor,'rebellion_rank3',10);
 assert.equal(rebPool.third.length,6);
 assert.ok(rebPool.first.every(s=>s.jobId==='gunslinger')&&rebPool.second.length===0);

 // Super Novice rolls only 1st-job skills even at T10, and respects shield/weapon exclusions
 const snArmor=legendarySkillAffixPool(allJobArmor,'super_novice',10);
 assert.equal(snArmor.isSuperNovice,true);
 assert.equal(snArmor.third.length,0);
 assert.equal(snArmor.second.length,0);
 assert.ok(snArmor.first.length>=20&&!snArmor.all.some(s=>s.id==='frost_diver'));
 const shield=catalog.items.find(x=>nonStarter(x)&&x.slot==='shield'&&x.jobs.length===0);
 const snShield=legendarySkillAffixPool(shield,'super_novice',10);
 assert.ok(snShield.all.length>0&&!snShield.all.some(s=>s.jobId==='archer'));
});

test('All 16 third jobs produce valid reforge overviews across armor, twohand, and shield',()=>{
 for(const j of THIRD_JOB_LIST){
  for(const kind of ['armor','twohand','shield']){
   const ov=thirdJobReforgeOverview(j.id,kind);
   assert.ok(ov.third.length>=4,j.id+' '+kind);
   assert.equal(ov.total,ov.third.length+ov.companion.length);
  }
 }
 const rk2h=thirdJobReforgeOverview('rune_knight','twohand');
 const rkArmor=thirdJobReforgeOverview('rune_knight','armor');
 assert.ok(rk2h.total<rkArmor.total,'twohand overview excludes shield-requiring skills');
 const rangerShield=thirdJobReforgeOverview('ranger','shield');
 assert.ok(!rangerShield.companion.some(s=>s.jobId==='hunter'));
});
