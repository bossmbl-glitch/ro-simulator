import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSkillCandidateAdapter } from '../src/skill-candidate-adapter.ts'
import { OLD_RANGED_SOURCE, scheduleExactOldRanged } from '../src/exact-old-ranged-scheduler.ts'
import { scheduleExactOldMelee } from '../src/exact-old-melee-scheduler.ts'
import { scheduleExactOldMage } from '../src/exact-old-mage-scheduler.ts'

const run = await createSkillCandidateAdapter()
const {version,mainSha,soulSha} = OLD_RANGED_SOURCE
const template = {
  version,mainSha,soulSha,level:1,mode:'expedition',duration:2,
  timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,dex:100,castHasteRatio:0,
    skillCastHasteRatio:0,buffCastHasteRatio:0,endlessMultiplier:1,projectileSpeedMultiplier:1,
    skillProjectileSpeedRatio:0,firstReadySeconds:0.4},
  panel:{rangedAtk:0,meleeAtk:0,matk:0,damageBonus:0,skillBonusPct:0,bossUndead:20,
    bossElite:30,areaSkillDmgPct:0,hybridDmgPct:0},
  targets:[{id:'a',category:'normal',undead:false,primary:true,role:'primary'}],
  scenario:'unmodified-direct-midpoint',cb:1,advanced:false,
}
for (const [family,job,skill,count,direct] of [
  ['ranged','hunter','blitz_beat',3,scheduleExactOldRanged],
  ['ranged','ranger','arrow_storm',3,scheduleExactOldRanged],
  ['melee','knight','pierce',3,scheduleExactOldMelee],
  ['mage','warlock','lightning',1,scheduleExactOldMage],
]) test(job + ' / ' + skill + ' preserves historical ledger and unknowns', () => {
  const receipts = Array.from({length:count},(_,i)=>({
    cast:1,slot:i+1,targetId:'a',outcome:'hit',conditionMultiplier:1,
    ...(skill === 'blitz_beat' ? {anchorId:'a'} : {}),
  }))
  const input = {...template,job,skill,receipts,casts:[{cast:1,released:true,anchorId:'a'}]}
  const candidate = run({family,input})
  assert.equal(candidate?.kind,'historical-native')
  assert.deepEqual(candidate.schedule,direct(input))
  assert.equal(candidate.schedule.ledger.length,count)
  assert.ok(candidate.schedule.aggregate.allDamage > 0)
  assert.equal(run({family,input:{...input,receipts:[]}}).schedule.aggregate.allDamage,null)
  for (const change of [{version:'0.34.0'},{version:'0.38'},{mainSha:'unknown'}]) {
    assert.equal(run({family,input:{...input,...change}}),null)
  }
})

test('dynamic contacts require an explicit complete receipt, no Warg fallback', () => {
  for (const [job,skill,times] of [['hunter','claymore_trap',[0.8,1.2]],['ranger','aimed_bolt',[0.7]]]) {
    const input = {...template,job,skill,casts:[{cast:1,released:true,contactsComplete:true}],
      receipts:times.map((time,index)=>({cast:1,slot:index+1,targetId:'a',time,
        conditionMultiplier:1,outcome:'hit',...(skill==='aimed_bolt'?{stunned:false}:{})}))}
    const result = run({family:'ranged',input})
    assert.deepEqual(result.schedule,scheduleExactOldRanged(input))
    assert.ok(result.schedule.aggregate.allDamage > 0)
    const incomplete = {...input,casts:[{cast:1,released:true}]}
    assert.equal(run({family:'ranged',input:incomplete}).schedule.aggregate.allDamage,null)
    assert.equal(run({family:'ranged',input:{...input,skill:'warg_strike'}}),null)
  }
})
