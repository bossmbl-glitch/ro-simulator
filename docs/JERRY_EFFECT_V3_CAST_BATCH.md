# JERRY V3 cast/basic/kill/move batch (standalone reference candidate)

New module `src/effect-v3-cast-batch.ts` extends the reference event system, not the existing V2 engine. It imports the first V3 resolver only; no changes to the V2 frozen snapshots, user saves, or previous event replay. Use the existing schema `EFFECT_V3_CAST_SCHEMA` for `simulateEffectV3CastBatch({schema,mode,cards,events})`. Exact registry/level/hero parameters and the existing baseline hash are preserved by `resolveEffectV3Card`. Trace rows have the same event/identity/provenance fields and append three distinct detail kinds (`guarantee-double`, `passive-rate`, `proc-skill`). No trace row is a claim that the effect actually activated in game, even when its input event was observed.

| Card | Modeled reference | Explicit limitations |
|---|---|---|
| 4131 九命 | Count caller-classified casts and report guaranteed double on exact Nth eligible cast | Missing cast counting or skill eligibility makes phase unknown; explicit counter-before can rebase. No generated double-cast event. Mercenary excluded per source. |
| 4134 蝙蝠群 | Existing passive lifesteal source/rate and 3% max-HP/s cap; independent explicit basic-hit RNG, ordered targets, hit-based multiplier, per-modeled-target heal | Passive already in character card metrics; don't add twice. Short cooldown field ordering unknown. No guessed target chain. |
| 4980 操線人偶 | Explicit basic-hit RNG, exact selected learned skill, damage factor, registered cooldown | No assumed random skill distribution. Missing roll can leave later cooldown uncertain; no generated skill cast. Mercenary excluded. |
| 4638 願望迴響 | Explicit double-cast event, card-specific RNG, extra cast power of same supplied skill | No inferred double-cast from 4131 result; echo recursion unknown. |
| 4137 掠奪 | Explicit elite/boss kill -> fixed buff factor and window | No inferred kill count or buff stacking/refresh policy. |
| 4146 蟻群 | Explicit kill RNG, known cooldown and explicit ordered live chain targets/average-hit basis | No guessed nearest-target geometry or generated kills. |
| 4123 猛虎撲擊 | Caller-confirmed readiness and base movement threshold (or explicitly confirmed qualification), one next eligible hit, multiplier and separately provided splash basis/targets | Reduced movement threshold (including competitive linkage modifier), overlap/reset timing and splash basis not inferred; missing readiness/eligibility leaves state unknown. |
| 300009 時間支配 | Exact registered text per level, known unsupported calculation | Empty structured params; DPS basis, duration, cadence and exact double-cast formula units unresolved. No guessed numerical result. |

## Events and trace consumers

- `start` at 0, unique sequential IDs, chronological timestamps, `evidence` observed or scenario. Actor defaults to player; explicit mercenary applicability is excluded or unknown as documented. Include actual explicit events only; never re-feed a model output as observed.
- `cast`: skillId, countsForNineLives and canDouble; optional exact nineLivesCounterBefore. An Nth guarantee is a control/eligibility output, not damage or an observed proc.
- `basic-hit`: independent `rolls` by numeric card ID (4134 or 4980); hitDamage and chainTargets for bat, optional maxHp/hpBefore for requested/clamped healing; explicit selectedSkillId in learnedSkillIds and exact skillDamageBeforeEffect for doll. Missing operand is not zero.
- `double-cast`: skillId, separate RNG roll and supplied skillDamageBeforeEffect; explicit fromEcho true remains unknown.
- `kill`: actual or scenario explicit targetId/kind, independent RNG roll, averageHit and ordered chain targets. Distances are from the preceding chain hop; caller must supply geometry compatible with the actual range check. Killed target is excluded. No artificial deaths.
- `move`: continuousSeconds, explicit tigerReady or tigerQualified. Formula-derived readiness and reduced speed threshold are not assumed.
- `hit`: targetId, eligibleForTiger, damageBeforeEffect, optional splashDamageBasis and explicit other targets with distances from the original hit target. Main hit multiplier stays separate from splash damage.

Multiple copies/ambiguous hero priority remain unknown. Output is reference-only; passive rates, cooldowns, guaranteed casts, skill factors and survival cannot be added directly to modeled damage totals. No V2 total-DPS merge. The first V3 and this independent batch must not both claim the same card effects, and set overrides must not be layered on top without explicit version-aware replacement.

## Verification

`node --test tests/effect-v3-cast-batch.test.mjs` covers synthetic events, exact 7×22 registration levels, hero/raid IDs, unknown and failed RNG, cooldowns, counter resets, no fabricated casts or kills, source-specific mercenary exclusions, and missing numerical context. No actual user role is copied into the repository. UI attachment remains separate.
