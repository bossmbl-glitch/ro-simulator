# Jerry V3 interval reference extension (candidate)

This is a pure, caller-supplied event replay extension, not a live server model or
additive V2 DPS. Exact registry ID, hero ID, catalog variant ID, registration level and
the existing shared resolver's provenance are retained. Do not synthesize targets,
attacks, HP loss, shield destruction, elapsed-timer events, RNG outcomes or periodic
payments. All formulas are **estimated reference arithmetic**, not runtime parity.

## Integration

- Use the shared `effect-v3-event-contract.ts` supplied by its own implementer.
  No modification to that contract is included in these two handler batches.
- Dispatch the shared explicit `start` + the corresponding kind of events:
  - `simulateTimedEffectsV3` accepts `TimedEffectScenario`; IDs
    `EFFECT_V3_TIMED_IDS` and kinds `turret-shot`, `shield-grant`,
    `shield-break`, `shield-end`, `bee-spawn`, `bee-sting`, `cone-cast`.
  - `simulateExtraTimedEffectsV3` accepts `ExtraTimedScenario`; IDs
    `EFFECT_V3_EXTRA_TIMED_IDS` and kinds `time-rift-cast`, `holy-ray`,
    `hex-apply`, `hex-payment`.
- Preserve input event ID/time/evidence and output ordinal plus version/registry
  identity. Result rows use shared header fields and add `formula` containing
  expression, actual operand values, substituted text and result. If assembling
  rows together, assign a stable global ordinal and keep original source IDs.
- Only `detail.kind === 'damage'` is a modeled/explicit damage contribution.
  Deployment, shield, treasure/reward modifiers, eligibility, periodic budget
  and cooldown/unknown effects are **not damage**. Even damage rows must not be
  added blindly to V2 totals; the caller controls event provenance and scope.

## First batch

| Exact canonical ID | Explicit events / source formula | Reference limitations |
| --- | --- | --- |
| 4392 監視者 (hero 4640) | Same exact ID/rank copies sum `maxN`, cap 15 or restricted 6; each supplied turret shot: normal attack × `kB` × (1 + supplied haste ratio × `hK`) × (1 + extra hit count × `cK`) for nonboss targets, restricted ×0.5. Supply nearest live target in `range`, actual center-relative hit set within `rT`, at most `vMax`. | Unknown mixed rank/hero stacking; no attack-speed clock or invented shots, 4/s visual grouping is not damage-rate cap. Nonboss means supplied non-boss target category in this reference. |
| 4419 水晶龍 | Explicit grant after `every`, max HP × `shield`; expressly observed grant-linked break only, supplied average hit × `mult` for live targets within `r`. | No incoming-damage guessing, no expiration or duplicate break invented. Overlapping/refresh grants remain unknown until explicit end/break. |
| 4508 黃金甲蟲 | Explicit spawn after `every`, max `maxN`, life `life`; explicit supplied spawn-linked live-target sting no sooner than `iv`, supplied damage basis × `mult`. | No inferred damage basis, target radius, first tick or endpoint tick; no automatically generated stings. |
| 4591 巴科納瓦 | Explicit cast after `every`, caller-supplied damage basis × `mult`, live target distance ≤ `range`, facing offset magnitude ≤ `angle/2`. Treasure +3% separate. | Full cone angle is labelled reference geometry; game hitboxes and nonordinary coefficients unknown. |

## Second batch

| Exact canonical ID | Explicit events / source formula | Reference limitations |
| --- | --- | --- |
| 27225 封印時間支配者 | Explicit cast after `every` (8 sec), live-target 3m/90° reference cone, supplied damage basis × `mult`; +3% treasure separate. | No inferred base damage, facing or nonordinary coefficient. |
| 27306 貝拉雷 | Explicit pulse after `every` (10 sec), caller-identified and confirmed strongest live target, supplied preceding 3-second aggregate damage × `mult`. | No strength/target ranking or fabricated hit. |
| 300145 深海魔女 | Explicit application after `every` (6 sec) to known live target: preceding 3-second aggregate damage × `mult` = periodic budget over `secs` (3 sec). Explicit payments refer to application ID, remain within time/target and remaining budget. | Budget is not an immediate hit, no distribution into made-up ticks or inferred hit count. An explicit paid amount is the user-supplied amount only. |

## Verification scope

Synthetic tests cover positive and negative cases for all seven effects, all 22
registered rank rows (and hero 4640), exact identities, interval/cap constraints,
geometry, missing operands/unknown results, multiple ambiguous copies and delayed
payment constraints. These are model tests, never a verification of actual game
timing or parameters. No private data, original game bundle, game login or release.
