# JERRY V3 survival reference batch

Standalone `simulateEffectV3SurvivalBatch({schema:EFFECT_V3_SURVIVAL_SCHEMA,mode,cards,events,cardStep})` model. It does not alter the frozen V2 engine, inventory, saved roles, or other V3 batches. Output rows retain exact event ID, card slot/catalog/registry ID, registered level, model parameters and source provenance. Existing numeric registry SHA-256 is af61b56281bf14056fed02d1b9766f54022ea6abc29967bb10cc2285fee23a9d; displayed per-level templates come from local `card-abilities.ts` and `hans-card-abilities.json`, description reference as in shared resolver. Reference only, not parity with game runtime.

| ID | Reference operation | Missing / not inferred |
|---|---|---|
| 4143 獸人英雄 | Confirmed living HP strictly below registered threshold; explicit ready event; reduction factor and recovery rate/window. Explicit source-linked, positive-interval heal ticks with requested and capped amount. | Health-check scheduling/first tick, exact-expiry ordering, actual HP mutation, competing mitigation stacking. |
| 4197 波利之王 | Confirmed positive fatal hit after competing reduction/protection, retain 1 HP and invulnerability window. | Priority against other protection, actual prevented damage and game outcome; no DPS operation. |
| 4372 白素貞 | Confirmed low HP + readiness -> shield capacity = max HP × registered rate; separate average-hit burst per live supplied target within registered radius. | Actual absorption, shield stacking, implicit target geometry or hit basis. |
| 4490 封印月夜貓 | Confirmed dodge -> time-limited damage bonus, explicit foxfire charge ledger; exact eligible hit and source-linked charge count; chain targets ordered from preceding hop, each × triggering-hit basis. Exact one ordinary 4263 partner swaps set damage bonus and bounce cap. | Charge expiry beyond buff, same-time ordering, surviving-charge refresh, unknown target chain, duplicate source priority. Set override is already included; don't apply twice. |
| 4983 驚駭森靈皇后 | Confirmed successful dodge and ready interval -> request max HP × registered rate, clamp with explicitly provided pre-heal HP. | Actual HP restoration if missing current HP, no generated dodge/heal. |

Only ordinary mode runs; competitive/world-boss scaling is not explicit in these five descriptions, so unknown is returned rather than zero or guessed global multipliers. Ordinary cards accept exact legal levels 1–6 and 8–12; actual raid offsets/levels are allowed for 4143/4983 only according to existing catalog raid difficulty registration. Other aliases and arbitrary matching modulo IDs fail closed. Multiple equipped versions/copies of the same canonical card remain unknown.

## Event contract

Start at zero; timestamps chronological, event IDs unique and evidence explicitly observed/scenario. Every trigger requires `readyBefore[cardId]` supplied; known earlier modeled activation and registered cooldown are cross-checked. No assumed readiness at time zero, no generated timed opportunity.

- `health-check`: `confirmedCheck`, `hpAtCheck`, `maxHp`, readiness, optionally `averageHit` and `targets` (distance from player for 4372).
- `hurt`: supply confirmed positive HP loss, confirmed health check and exact pre/post HP where applicable. Fatal check requires explicit `fatalCheckConfirmed` and incoming damage after other protection, not nominal attack power.
- `heal-tick`: source activation ID and confirmed tick; no automatic ticks. Optional pre-heal HP is needed to compute effective healing; no full-window summed restore.
- `dodge`: successful true and explicit readiness; 4983 uses HP context. This doesn't imply any hit or target.
- `fox-hit`: exact earlier successful dodge activation ID, eligible-hit flag, explicit remaining charge count, actual triggering-hit basis, and ordered live chain candidates. Only supplied candidates within registry range/cap are calculated.
- Shield capacity, mitigation, requested/capped healing, immunity windows and buffs are not direct damage. Model rows must never be re-fed as actual game events.

## Verification

`node --test tests/effect-v3-survival-batch.test.mjs` uses synthetic roles/targets. Six groups cover positive/negative/unknown, legal raid/ordinary registration and level, duplicate/source ambiguity, fatal gate, readiness, target range/identity, boundary/refresh/charge logic, exact set partner and unsupported mode. No private character data, no integration or publication.
