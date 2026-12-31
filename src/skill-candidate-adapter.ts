import { scheduleExactOldRanged } from './exact-old-ranged-scheduler.ts'
import { scheduleExactOldMelee } from './exact-old-melee-scheduler.ts'
import { scheduleExactOldMage } from './exact-old-mage-scheduler.ts'
import { loadAnnouncedSkills034 } from './announced-skills-034.ts'

type Lookup = Awaited<ReturnType<typeof loadAnnouncedSkills034>>
type Query = Parameters<Lookup>[0]
type Native =
  | { family: 'ranged', input: Parameters<typeof scheduleExactOldRanged>[0] }
  | { family: 'melee', input: Parameters<typeof scheduleExactOldMelee>[0] }
  | { family: 'mage', input: Parameters<typeof scheduleExactOldMage>[0] }
type Announcement = {
  family: 'announcement'
  input: Query & {
    stigmaStacks?: number
    nearbyBoss?: boolean
    // An explicit same-version reference hit, never a registration coefficient.
    reference?: { version: '0.34.0', skillId: string, amount: number }
  }
}

// Keep the supplied native ledger intact. A missing native contact stays unknown.
function nativeSchedule(candidate: Native) {
  switch (candidate.family) {
    case 'ranged': return scheduleExactOldRanged(candidate.input)
    case 'melee': return scheduleExactOldMelee(candidate.input)
    case 'mage': return scheduleExactOldMage(candidate.input)
    default: return null
  }
}

function announcedInputs(lookup: Lookup, input: Announcement['input']) {
  const rules = lookup(input)
  if (!rules) return null
  const { job, skillId, target, stigmaStacks: stacks, nearbyBoss, reference } = input
  const grandCross = skillId === 'grand_cross'
  const crusader = grandCross && job === 'crusader'
  const guard = grandCross && job === 'royal_guard'
  // Official highlights[3] and [5]. Do not inherit Crusader's recast on Royal Guard.
  const validStacks = typeof stacks === 'number' && Number.isInteger(stacks) && stacks >= 0 && stacks <= 10
  const stigmaBonus = validStacks && (guard || (crusader && target !== 'normal')) ? stacks / 10 : null
  const freeRecast = crusader && validStacks
    ? stacks === 10 || (stacks >= 5 && nearbyBoss === false) ? true
      : stacks < 5 || nearbyBoss === true ? false : null
    : null

  // Highlights[5], [8], [14]. No contact multiplication, rounding or event creation.
  const followup = rules.earthDriveImpacts !== null
    ? { from: 'earth_drive', fraction: 0.35, count: rules.earthDriveImpacts }
    : rules.extraHits !== null
      ? { from: skillId, fraction: 1, count: rules.extraHits }
      : rules.falconFractionOfTrapHit !== null
        ? { from: skillId, fraction: rules.falconFractionOfTrapHit, count: null }
        : null
  const amount = followup && reference?.version === rules.version && reference.skillId === followup.from &&
    Number.isFinite(reference.amount) && reference.amount >= 0
    ? reference.amount * followup.fraction : null
  return {
    kind: 'announced-inputs' as const, job, skillId, target, rules,
    stigmaBonus, freeRecast, followup: followup && { ...followup, unroundedPerHit: amount },
    schedule: null, serverVerified: false as const,
  }
}

// Load once for the announcement branch. Historical runs need no external fixture.
export async function createSkillCandidateAdapter(changesJson?: string) {
  const lookup = changesJson === undefined ? null : await loadAnnouncedSkills034(changesJson)
  return (candidate: Native | Announcement) => {
    if (candidate.family === 'announcement') return lookup && announcedInputs(lookup, candidate.input)
    if (candidate.input.version !== '0.28.31') return null
    const schedule = nativeSchedule(candidate)
    return schedule ? {
      kind: 'historical-native' as const, job: candidate.input.job, skillId: candidate.input.skill,
      schedule, serverVerified: false as const,
    } : null
  }
}
