# JERRY V3 automatic reference adapter — RC3

Separate read-only `automaticEffectReference({run,ledger,cards,binding:'same-current-capture-selection',cardStep})` for the currently bound frozen V2 model capture. This is **not** a full V3 DPS engine, ledger extension, game parity result, or a modification of the original V2 total. The adapter returns immutable reference rows, a copy of original V2 DPS, and `addedDamage:null`. It requires no external game code.

## What can be automatic

| Card | Safe reference output | Explicit boundary |
|---|---|---|
| 4988 Opening immunity | Registered immunity window at encounter start, clipped reference visibility to model duration. Identical-duration nonstacking copies only one. | No actual incoming damage prevented, no DPS, no survival simulation; differing duplicate durations unknown. Current scene raid/expedition ordinary only. |
| 4134 Bat lifesteal | Existing registered passive rate and 3% max HP per-second cap; clearly already in panel. | Basic attack/proc identity, RNG, chain targets and healing missing. No HP update or damage. |
| 4357 Execute | Exclude actual captured primary direct contributions when scene explicitly labels primary boss. | Static scene primary HP does not prove HP at an execution check. Secondary target kind is absent. No inferred kill, execute stacks or damage. |
| 4472 Bradium shock | Present each threshold checkpoint of a **complete positive modeled direct-only** stream, with exact source event ID. | Conditional start-zero direct count reference, not a game proc. Exact effect basis, center/targets/control and game hit/reset semantics absent, no damage. |
| 4458 Rock slam | Present first direct-only threshold and immediately following target-hit checkpoint, if present. | Conditional only; armor points/composition and post-empowered counter participation unknown, no subsequent threshold assumed and no damage. |

The last two use distinct status `conditional-reference`. A V2 direct target-hit evaluation is **not** a basic attack, cast, or observed game hit. Model wave order is proved from the exact engine loop and actual ledger contributions; no conversion of a damage entry into another event type. A zero-damage evaluation is omitted by V2 `deal`; therefore if positive contribution count/order cannot account for every expected target-hit evaluation, do not run either counter. Effect leaf contributions, pooled burns, causal children, and rollups never count as additional direct hits.

## Integrity gates

- Exact engine/version/model identity, duration and primary target ID, frozen run validation, complete capture ledger integrity, sequential source ordinals, source-specific event evidence, exact source line sums, hits and primary totals. No new registry calculation changes the V2 amounts.
- All direct events must have captured formula provenance, selected target/critical flag, exact frozen hit amount and complete wave/target order before counter references. A mismatched ledger is rejected, not silently reassembled.
- The original V2 scene captures *modulo registration IDs*, but unmodeled card versions/slots/levels are not frozen in it. Caller must supply the exact current capture selection in matching order with explicit binding; validate legal version and duplicate slots, modeled card level consistency and exact automatic source resolver. This is **not safe reconstruction of older saved history**; do not label an arbitrary current selection as an old capture.
- All rows preserve actual source event IDs and exact selected registered card parameters/provenance. No source model operation mutates HP or feeds a hypothetical output back to V2.
- Duplicate source priority/stacking remains unknown except documented identical nonstacking immunity.

## Coverage and next integration

`classifyAllAutomaticEffects()` returns an explicit classification for every current card ability registration (including hero aliases). Existing frozen V2 effects are `already-v2`, with no duplicate contribution. Selected five are `automatic-partial` only; the remaining registered effects have an explicit manual-required or unsupported classification and a list of missing operands. Generic fallback uses the registered trigger type when no individually audited category exists. This is a separate coverage list, not a claim of complete V3 modeling.

Smallest next controls:
1. Record actual skill cast/basic attack/eligible hit identity and per-source hit counters rather than duplicating the existing direct ledger. For any cast-derived effect record actual skill cooldown before/after, not damage-wave counts.
2. Explicit per-event target kind/HP and confirmed kill/attribution, positive hurt after mitigation, owner HP/check, successful dodge and revival; no death inference from damage totals.
3. Explicit RNG result and timer opportunity/first phase, independent actual target geometry, exact before-effect hit/average hit/other damage basis, armor/stat units and key/set state. Do not apply global multipliers to all effects.
4. If/when extending the immutable capture, preserve current V2 version identity and add an independent versioned V3 event stream; include exact source selection in capture rather than using current loadout to reconstruct old runs.

`node --test tests/effect-v3-automatic-reference.test.mjs` verifies actual synthetic V2 runs for both model versions, 24 direct target-evaluations despite additional pooled burn events, zero omitted direct evaluation, boss-only exclusion and no inferred death from static HP, duplicates, frozen input unchanged, fail-closed mismatch/source provenance, and complete registration classification. No real user character data.
