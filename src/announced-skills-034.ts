// HANS 2026-12-24 announcement only. No implicit inheritance or event generation.
type Row = {
  job: string
  skillId: string
  sourceLine: number
  parameter: string
  target: string
  condition: string | null
  after: number
  aggregation: string | null
}
type Query = {
  version: string
  job: string
  skillId: string
  target: 'normal' | 'elite' | 'boss'
  frozen?: boolean
  nextCometAfterSpheres?: boolean
  targetBittenWithin1_5s?: boolean
  trapExplodedWithBlitzBeat?: boolean
  earthDriveEquipped?: boolean
}

export async function loadAnnouncedSkills034(json: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json))
  const digest = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
  if (digest !== 'fb170380422d8cc95f677c12dc92e57b5a9bf91cb7b413ccbdcfeb7577da9e54') {
    throw new Error('Unverified HANS skill changes')
  }
  const { rows, source }: { rows: Row[], source: {version: string, rawSha256: string} } = JSON.parse(json)
  return (q: Query) => {
    if (q.version !== source.version || !['normal', 'elite', 'boss'].includes(q.target)) return null
    const facts = rows.filter(r => r.job === q.job && r.skillId === q.skillId &&
      (r.target === 'all-unspecified' || r.target === q.target ||
        (r.target === 'boss-or-elite' && q.target !== 'normal')))
    if (!facts.length) return null
    function value(parameter: string, conditionMet?: boolean) {
      const matches = facts.filter(r => r.parameter === parameter &&
        (r.condition === null || conditionMet === true))
      return matches.length === 1 ? matches[0].after : null
    }
    const basePerHit = value('base-per-hit')
    const nominalHits = value('nominal-hit-count')
    const warg = q.job === 'ranger' && q.skillId === 'warg_strike'
    const holy = q.job === 'crusader' && q.skillId === 'holy_cross'
    const frozenSpell = q.job === 'wizard' && ['fire_pillar', 'meteor_storm'].includes(q.skillId)
    return {
      version: source.version, rawSha256: source.rawSha256,
      facts: facts.map(r => ({ ...r })),
      basePerHit, nominalHits,
      // Only uniform announced segments. Never a final damage value or a proc count.
      nominalBaseSum: (warg || holy) && basePerHit !== null && nominalHits !== null
        ? basePerHit * nominalHits : null,
      cooldownSeconds: value('cooldown'),
      cooldownFactor: value('cooldown-factor'),
      selfHpCostFraction: value('self-hp-cost'),
      shieldPressResetIcdSeconds: value('shield-press-reset-icd'),
      earthDriveImpacts: q.job === 'royal_guard' && q.earthDriveEquipped === true
        ? value('earth-drive-impact-count', true) : null,
      falconFractionOfTrapHit: q.job === 'hunter' && q.trapExplodedWithBlitzBeat === true
        ? value('falcon-followup-fraction', true) : null,
      extraHits: frozenSpell && q.frozen === true ? value('conditional-extra-hit-count', true) : null,
      extraProjectiles: q.job === 'ranger' && q.targetBittenWithin1_5s === true
        ? value('conditional-extra-projectile-count', true) : null,
      castTimeFactor: q.job === 'warlock' && q.nextCometAfterSpheres === true
        ? value('cast-time-factor', true) : null,
    }
  }
}
