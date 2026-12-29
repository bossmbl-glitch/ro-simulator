# JERRY V3 automatic reference adapter — RC7 candidate (e18d3d7)

Separate read-only `automaticEffectReference({run,ledger,cards,binding:'same-current-capture-selection',cardStep})` for the currently bound frozen V2 model capture. This is **not** a full V3 DPS engine, ledger extension, game parity result, or a modification of the original V2 total. The adapter returns immutable reference rows, a copy of original V2 DPS, and `addedDamage:null`. It requires no external game code.

## Current scope and counts

As of the isolated RC7 candidate e18d3d7 (after Muse-48), the current rolling-cutter V2 adapter supports 24 canonical partial-reference routes. The separate fixed-observed current-skill adapter supports only the original five. These are not interchangeable ledgers or historical migrations. Registry classification is computed by `classifyAutomaticEffect` and `automaticCatalogCounts`, not by adding the counts of independent panels.

| Canonical classification | Current V2 | Fixed-observed current skill |
|---|---:|---:|
| Partial automatic reference | 24 | 5 |
| Already in shared V2 (partially modeled) | 39 | 39 |
| Explicit event / operands required | 60 | 79 |
| Numeric contract unavailable (300009) | 1 | 1 |
| Total canonical bases | 124 | 124 |

The registry contains 141 ability registrations including 17 aliases; precise catalog versions and socket legality are separate. The 84 executable independent event-reference bases plus one documented-only base (300009) are a different classification axis; the 64 repeated explicit-scenario bridges at this checkpoint are a subset of those 84. No count establishes in-game parity, complete damage coverage or an actual trigger.

## Five common partial-reference routes

| Card | Safe reference output | Explicit boundary |
|---|---|---|
| 4988 Opening immunity | Conditional registered opening duration, hypothetically clipped to model duration if model time zero really is an eligible encounter start and game mode is applicable. Identical-duration nonstacking copies only one. | Neither adapter confirms game start or game mode: V2 raid/expedition are model labels, not proof of eligible mode; fixed-observed has no mode. PvP, guild-war, battlefield, world-boss excluded by card text. Explicit `openingConfirmed:false`, `modeConfirmed:false`, `conditional:true`; no confirmed immunity, prevented damage, survival result or DPS. Differing duplicate durations unknown. |
| 4134 Bat lifesteal | Existing registered passive rate and 3% max HP per-second cap; clearly already in panel. | Basic attack/proc identity, RNG, chain targets and healing missing. No HP update or damage. |
| 4357 Execute | Exclude actual captured primary direct contributions when scene explicitly labels primary boss. | Static scene primary HP does not prove HP at an execution check. Secondary target kind is absent. No inferred kill, execute stacks or damage. |
| 4472 Bradium shock | Present **only the first** threshold candidate of a **complete positive modeled direct-only** stream, with exact source event ID. | Conditional start-zero direct count reference, not a game proc. No assumed reset or later cycle; exact effect basis, center/targets/control and actual hit qualification absent, no damage. |
| 4458 Rock slam | Present first direct-only threshold and immediately following target-hit checkpoint, if present. | Conditional only; armor points/composition and post-empowered counter participation unknown, no subsequent threshold assumed and no damage. |

4988 and the two counter routes use status `conditional-reference`, rather than asserting an actual trigger. A V2 direct target-hit evaluation is **not** a basic attack, cast, or observed game hit. Model wave order is proved from the exact engine loop and actual ledger contributions; no conversion of a damage entry into another event type. A zero-damage evaluation is omitted by V2 `deal`; therefore if positive contribution count/order cannot account for every expected target-hit evaluation, do not run either counter. Effect leaf contributions, pooled burns, causal children, and rollups never count as additional direct hits.

## Integrity gates

- Exact engine/version/model identity, duration and primary target ID, frozen run validation, complete capture ledger integrity, sequential source ordinals, source-specific event evidence, exact source line sums, hits and primary totals. No new registry calculation changes the V2 amounts.
- All direct events must have captured formula provenance, selected target/critical flag, exact frozen hit amount and complete wave/target order before counter references. A mismatched ledger is rejected, not silently reassembled.
- The original V2 scene captures *modulo registration IDs*, but unmodeled card versions/slots/levels are not frozen in it. Caller must supply the exact current capture selection in matching order with explicit binding; validate legal version and duplicate slots, modeled card level consistency and exact automatic source resolver. This is **not safe reconstruction of older saved history**; do not label an arbitrary current selection as an old capture.
- All rows preserve actual source event IDs and exact selected registered card parameters/provenance. No source model operation mutates HP or feeds a hypothetical output back to V2.
- Duplicate source priority/stacking remains unknown except documented identical nonstacking immunity.

## Coverage and missing evidence

`classifyAllAutomaticEffects()` returns an explicit classification for every current card ability registration (including hero aliases). Existing frozen V2 effects are `already-v2`, with no duplicate contribution. The current-V2 24 and fixed-observed five are `automatic-partial` only; each scope classifies the remaining registrations as already V2, manual-required or unsupported with missing operands. Generic fallback uses the registered trigger type when no individually audited category exists. This is a separate coverage list, not a claim of complete V3 modeling.

Smallest next controls:
1. Record actual skill cast/basic attack/eligible hit identity and per-source hit counters rather than duplicating the existing direct ledger. For any cast-derived effect record actual skill cooldown before/after, not damage-wave counts.
2. Explicit per-event target kind/HP and confirmed kill/attribution, positive hurt after mitigation, owner HP/check, successful dodge and revival; no death inference from damage totals.
3. Explicit RNG result and timer opportunity/first phase, independent actual target geometry, exact before-effect hit/average hit/other damage basis, armor/stat units and key/set state. Do not apply global multipliers to all effects.
4. If/when extending the immutable capture, preserve current V2 version identity and add an independent versioned V3 event stream; include exact source selection in capture rather than using current loadout to reconstruct old runs.

`node --test tests/effect-v3-automatic-reference.test.mjs` verifies actual synthetic V2 runs for both model versions, 24 direct target-evaluations despite additional pooled burn events, zero omitted direct evaluation, boss-only exclusion and no inferred death from static HP, duplicates, frozen input unchanged, fail-closed mismatch/source provenance, and complete registration classification. No real user character data.

## Current rolling-cutter preview UI binding (introduced RC3)

`LoadoutTrainingDummy` passes the real resolved active FitSlot list (not catalog choice or counterfactual slots) to `DummyV2Preview`. At calculation time `bindAutomaticPreviewCards` requires every active selected slot key and CardOption identity/order to match the original model cards, preserves socket ID, exact catalog ID, ordinary lap/ascension/raid level and display key, and fails closed on unresolved active slots. The same calculation closure stores the result run and conditions. Expanding **V3 本場自動參考（不計入 DPS）** lazily captures the matching V2 ledger, compares the complete frozen run with the displayed one, and memoizes that trace for the auto reference and the effect catalog. Both selected models run only in comparison mode; single model stays single.

The expandable section shows hit-stream completeness, original totals (unchanged), per-slot exact reference and required missing conditions. Source rows remain reference-only. At most the first 12 non-unknown rows per slot are shown, with the total event count; unknown notes remain visible separately and are never truncated by that limit. If only unknown rows are returned (e.g. 4357 in a nonboss scene without event HP), the panel explicitly states that no usable automatic result was obtained. Binding/trace failure never deletes the V2 report or fills a numerical effect. This rolling-cutter auto panel is not part of V2 saved snapshots, history reader, trial, counterfactual comparison or other-skill models. Other-skill models use the separate current fixed-observed panel below. Any change to active slot IDs/version keys, role, weapon, scene/model, or advanced condition invalidates the captured reference; changing back requires a fresh calculation. Switching trial out and back also drops the capture. No storage or automatic write.

Focused validation: `node --test tests/effect-v3-automatic-preview.test.mjs tests/effect-v3-automatic-reference.test.mjs` tests real catalog option versions and fail-closed selection binding. `node scripts/jerry-v3-auto-reference-smoke.mjs` uses an isolated synthetic five-card current loadout at 390/1280px, checks actual slot binding, unchanged stored state/totals, invalidation and trial exclusion. No production data.

## Current other-skill fixed-observed UI binding

`ObservedSkillDummy` passes the exact current resolved slots and selected socket-key map, confirmed scene inputs, job/skill and exact card step to `runObservedSkillWithAutomaticReference` (`effect-v3-observed-reference.ts`). The wrapper generates the original observed result and its matching direct-input ledger together, never accepts an external/historical ledger, and returns the unchanged V2 value separately from the five V3 reference routes. If exact slot binding or reference validation fails, the original V2 calculation remains available and V3 is explicitly unknown.

The collapsed `固定命中 V3 自動參考（不計入 DPS）` panel summarizes references and bounded source-event samples; uncertainty notes remain visible. Both V2 sides are run only in comparison mode, a single side stays single. V3 uses the same project baseline registry on each side; the pure V2 parameter A/B is not a HANS V3 parameter comparison. Fixed hit values are manually confirmed inputs passed through modeled cadence and critical selection, not a verified real-game hit log. No actual cast, basic attack, kill, opening, mode or HP progression is inferred. Inputs, role/loadout identity, slot version/selection, source skill, comparison mode and rules version invalidate the current capture; there is no V3 save or history field. Focused tests: `tests/effect-v3-observed-reference.test.mjs`; original observed history remains V2-only.

## RC3 five additional current-V2 direct-only condition checkpoints (historical expansion)

`effect-v3-automatic-more.ts` adds five **conditional-reference** routes to the same immutable current V2 adapter and UI, using `EFFECT_V3_CURRENT_AUTO_IDS`. The original `EFFECT_V3_AUTO_IDS` remains exactly five; the fixed-observed adapter explicitly classifies with `fixed-observed` scope, its row detail union excludes the two new kinds, and it does not run the new counters/RNG candidates. No fixed-observed damage or renderer behavior is changed. Only the already validated complete positive model direct stream is used; no conversion of damage to actual hits/casts/basic attacks.

| Card | Candidate from complete direct stream | Missing / never inferred |
|---|---|---|
| 4367 鷹眼／獵鷹 | First sealed level n checkpoint; exact unique ordinary 4365 partner enables same sealed level setN as manual handler, records partner slot/exact card level. | Hero alias or duplicate partner/primary versions unknown (no fallback to base threshold); actual eligible count, player distance, current target HP, average hit, cooldown, reset/overload interaction. |
| 300272 墮天審判 | First registered level n checkpoint only. | Exact eligible count/rebase/reset, separate main and splash operands and actual target geometry. |
| 300148 潮汐召喚 | First n checkpoint from exact displayed level text cross-checked against registered hit mode n/max (structured level object empty). | No damage multiplier calculated here; actual eligible hit, range stat unit, key state, base, targets and reset unknown. |
| 4305 怒爆 | First recorded positive direct evaluation as an RNG-condition candidate with the per-level registered chance (not independently crosschecked or runtime measured). | Actual qualifying hit/readiness/roll/geometry and basis; no sample, trigger or later cooldown inferred. |
| 4318 冰凍 | First direct evaluation not explicitly primary boss as an RNG-condition candidate with exact level chance. Explicit primary nonboss vs secondary unknown preserved. | Boss-only direct target excludes candidate, secondary kind not inferred. Actual qualifying hit/nonboss/previous frozen state/roll/kill/geometry missing. |

Only first thresholds are shown for the three new counters: no assumed subsequent-cycle reset, no actual activation, no additional DPS. RNG candidates are explicitly not roll results, and actual eligibility/readiness are not established. At that expansion the previous five routes were retained; the current Muse-48 corrections above supersede the old opening and repeated 4472 checkpoint behavior. `tests/effect-v3-automatic-more.test.mjs` tests exact first source IDs, exact pair/hero/duplicate ambiguity, target typing, missing/short stream, no RNG/damage, unchanged V2 totals and actual fixed-observed scope isolation. `scripts/jerry-v3-auto-more-smoke.mjs` checks all five new entries plus exact partner in a synthetic current loadout, preserves stale/trial guards.

## RC4 additional six first checkpoints (current V2 only)

`effect-v3-automatic-threshold-extra.ts` adds six current-only references: the original `EFFECT_V3_AUTO_IDS` stays five for fixed-observed; `EFFECT_V3_CURRENT_AUTO_IDS` grows to sixteen. At this expansion the earlier routes and capture binding were retained; the current corrections above supersede the old opening and repeated 4472 behavior. Stale/trial invalidation remains. These six use the same already verified complete positive direct stream. They only display first conditional threshold/roll prerequisite; never generate a new game event.

| Card | First model-direct candidate | Missing inputs retained |
|---|---|---|
| 27298 古代伍坦防禦者 | First 10 count, exact per-level displayed text cross-checked against raw mechanic n/max; numeric rows empty. | Armor points, actual eligible hit and triggering-hit basis, status and reset. No damage coefficient application. |
| 4526 深淵潮湧 | First registered n. | Independent damage basis, center/targets, 4591 pair damage composition not used. |
| 4582 狂笑震地 | First registered n. | Actual condition, effect center/targets, damage basis, nonboss control and attack haste overlap. No stun/haste output. |
| 4592 死亡翻滾 | First registered n. | Actual readiness, four linked bite events/bases/live targets, S11 repeat RNG/feedback. No bite or repeat scheduling. |
| 4698 鑽頭 | First registered n. | Actual eligible hit, ordered forward path/origin and independent basis. No circular area or inferred target selection. |
| 4529 蠻牛衝撞 | First positive direct evaluation as conditional exact per-level chance requiring actual roll and readiness. | First cooldown phase, actual qualifying hit, RNG, impact origin/targets and basis. No proc or later timer. |

Other candidates not added: 4354 (dodge OR hit with ambiguous S2 overclock/counter rules, synchronization and actual dodge readiness missing), 4688 (S8 rage count/penalty plus actor/HP/recipient state missing); timed, cast/basic, kill, hurt and HP handlers cannot be inferred from direct damage contributions. Extra passive/discovery/recovery costs are not treated as new DPS. All six retain exact registered source, first direct ordinal and explicit candidate status; no later cycles or totals added.

Regression `tests/effect-v3-automatic-threshold-extra.test.mjs` verifies first checkpoints on both models, level-dependent chance, duplicate/incomplete/short stream, no inferred partner damage/bite/feedback, unchanged V2 sums, and actual fixed-observed run remaining at the original five. `scripts/jerry-v3-auto-threshold-extra-smoke.mjs` checks all six synthetic current slots at 390/1280px, stale input/trial exclusion, and unchanged storage/DPS.

## RC4 remaining six safe current-only declarations and direct-condition candidates

`effect-v3-automatic-static-extra.ts` expands the current-only adapter to 22 routes. Fixed-observed remains exactly five; its row-detail type excludes the new static and target-count shapes. Earlier routes were retained at this expansion; the current corrections above supersede the old opening and repeated 4472 behavior. Exact capture binding, original totals and stale/trial guards remain.

| Card | Reference output | Deliberately not applied |
|---|---|---|
| 4392 監視者 | Registered same-rank group deployment declaration, 3 per card, ordinary cap 15, visual shot limit; identical rank copies grouped once, mixed rank unknown, possible S2 context leaves effective count null. | No actual turret spawn or shots, basic attack rate/basis, haste, target selection or DPS. |
| 4686 瘋●邪惡箱 | Registered ongoing skill cooldown cost +8%, base cost only when physical S8 member count below 3. | S8 cost adjustment or HP replacement not selected; no actual cooldown, cast, kill, explosion or DPS. |
| 4590 噩夢死神 | First same-target direct-evaluation count reaches registered 6 within duration, from hypothetical zero, strict pre-expiry only. Known primary boss skipped for sleep; secondary type unknown. | No live mark stack, refresh, actual alive/nonboss state, sleep/amp, S10 kill marks or S11 repeat. |
| 27209 封印女王甲蟲 | First same-target direct-evaluation count reaches registered poison cap within duration, strictly before expiry. | No actual poison stack, independent expiry/refresh, poison ticks or DPS. |
| 4674 愛麗莎女僕長 | First captured potentially nonboss target direct-evaluation RNG prerequisite, exact chance; known boss primary skipped; secondary type unknown. S2 capacity ambiguity no candidate. | No actual qualifying hit/living target, existing charm capacity/roll, charm, AI or damage. |
| 27360 火魔巫師 | First captured positive direct-evaluation RNG prerequisite, exact level chance. | No readiness or timer, base/pair multiplier, target selection, sample, proc or damage. |

Static declarations do not require a positive direct stream; dynamic candidates do. Per-target count only uses first n evaluations of each individual target, strictly inside documented duration, presents at most one earliest candidate per card, never infers refresh or finds a later rolling window, and never merges different targets' counts. RNG requires explicit actual hit eligibility and roll; no actual readiness provided. No old or new output is summed into V2 damage.

Remaining nonautomatic sources require actual event evidence, including 4354 (dodge/alternate counter/S2), 4688 counted-hit/heal/shield dynamic component (its static owner cost now has a partial current-V2 reference, see RC6 below), 27304 (key state and source DPS/penetration units), 4145/4131/300009/4638 (actual cast type, cooldown or double cast), 4001 (actual first entry and context), all movement/kill/hurt/HP/revive/dodge/basic-only handlers and timed effects (explicit opportunity, timer state, target/base). Static reward rate, e.g. discovery, is not a combat DPS source. To validate a condition in game, capture actual trigger/target ID, pre/post relevant counter/status/HP and a matched source effect event with times and version; for damage include the specific pre-effect basis (not total DPS), for RNG provide actual outcome/eligibility, for timed effects record first phase and exact cadence. Existing manual controls are the route for those operands.

Regression `tests/effect-v3-automatic-static-extra.test.mjs` checks same-rank/ambiguous S2/S8/static declarations, strict target count duration and individual targets, boss/unknown target type, incomplete/zero stream, no actual control/tick/damage and fixed-observed scope isolation. `scripts/jerry-v3-auto-static-extra-smoke.mjs` verifies actual current six-slot UI, both model results, original totals/storage, stale/trial controls at 390/1280px.

## RC6: two additional always-registered owner costs and the automatic boundary

Source verification: `hans-card-abilities.json` exact ordinary card and level; `card-abilities.ts` description; `effect-v3-insanity-batch.ts` registered ongoing cost loop; `hans-card-sets.json` S8. This adds only 4683 (owner incoming damage +6%, field `cHurt`) and 4688 (owner natural/movement HP regeneration −50%, `cRegen`, excludes other healing). It neither models an incoming event, HP, reflection, counted-hit heal, shield nor changes cooldown or DPS. The existing 4686 handler is shared. Unknown duplicate stacking remains fail-closed. Physical S8 selections reaching the possible 3-member threshold show the registered fractions but no effective fraction; S8 5-piece HP replacement is not applied. These are current-capture references only; original five fixed-observed sources and all V2 totals stay unchanged.

Canonical registry audit after these two additions remains 24 partial automatic, 39 already V2, 60 manual, 1 unsupported at e18d3d7; see the current scope table above. The following is a **minimal evidence request menu**, not a claim that every mechanic can be computed or that all missing operands can be obtained from an aggregate combat report. For each requested effect capture only the indicated event type first, exact version/skill/target/actor and prestate; provide following causal effects separately if visible. No game access or replay proof is implied.

| Missing first evidence (single event group) | Remaining canonical IDs | Next essential operands |
|---|---|---|
| Opening / revival | 4001, 4144 | Actual opening/revival event before effect; mode, chosen buff/skill or exact average-hit and targets |
| Actual movement state or path | 4123, 4687, 300244 | Start/end or state change, distance/time, eligible trigger and source-relative targets; 4687 owner stationary cost conditional |
| Actual skill cast / selected basic attack | 4131, 4145, 4638, 4980, 4991 | Exact cast/skill and cooldown, true basic attack vs direct damage, requested roll/skill choice and source effect basis |
| Actual kill / marked-target death | 4137, 4146, 4376, 4399, 4403, 4407, 4607, 4669, 4681, 4684, 4685, 4994, 27025 | Victim ID + kind + explicit cause; previous counter/cooldown/mark; eligible roll, spawn/pickup or transform, linked hits/ticks and independent base when effect manifests |
| Confirmed HP check, fatal or hurt event | 4143, 4197, 4242, 4342, 4363, 4372, 4525, 4676, 4690, 4692, 4996, 27125, 27224, 27308, 300249 | Owner HP/max before and after damage prevention, attacker/type, active shield/cooldown and specific input; 4676 energy prestate, capacity basis and confirmed discharge; 4690 count of *received* hits, not dealt; 4692 threshold window and state |
| Successful dodge / exact eligible hit with alternate trigger | 4354, 4490, 4510, 4516, 4672, 4983 | Explicit dodge or true qualifying hit, source/target, pre-count and readiness, S2/set context, per-hit basis and roll as needed. 4354 dodge may activate before 10 hits; raw direct count cannot establish first activation, flee copy-composition convention also unknown |
| Confirmed timer opportunity, state, summon or active-window event | 4419, 4457, 4508, 4509, 4591, 4995, 27225, 27304, 27306, 27310, 27328, 27329, 300019, 300145, 300195, 300199 | Explicit timestamp and preceding timer phase, active stack/summon IDs or shield-break, bounded window and actual target; independent damage or DPS basis with unit and key/set status. Do not substitute simulation elapsed time for observed first phase |
| Numerical contract unavailable | 300009 | Exact displayed description and current same-version coefficient source, skill cast and target, DPS basis/stat units, duration/cadence/key effect; no automated amount until established |

A minimal experiment when the player wants a specific missing trigger: hold exact equipment and level constant, record a short timestamped encounter with the relevant event (e.g. one observed dodge for 4354; one received hit for 4690), note prestate and effect event ID/target; repeat once without that specific card or with the relevant set disabled if practical. Avoid conflating a total DPS difference with the independent source effect, especially when cooldown/HP/target death or sets alter later events. Unknown inputs can remain unknown; no manufactured roll, target selection or HP trajectory. The existing explicit scenario library can calculate supported parts only after those independent inputs are supplied.

### Catalog lookup (current-only classification)

The existing 卡片特效 tab retains its card entries, original model filters and 35-ID pagination. Four additional options in 模型涵蓋篩選 derive from the shared automatic classifier's canonical base counts, not a separate per-card list. The result count distinguishes accessible catalog IDs (including aliases) from unique bases. The current classification is not the fixed-observed five-source adapter, and is not evidence of actual game effects or selected variant support. Search includes trigger names, broad translated operand topics, and the exact registry input terms. Expand an individual card's 自動／待明示事件 detail to read the currently selected version's requirements; the technical input list remains separately collapsed. Chinese topic labels are shared vocabulary inferred from the existing documented inputs, not new numeric/trigger rules; exact requirements are shown without translation loss. No state/ledger/DPS modification or scenario creation.

### Separate explicit reference panels (RC6/RC7 candidate)

The card-effect catalog also mounts the single-card explicit repeat scenario panel (64 compatible canonical execution bridges in RC7), the three-card explicit target reference (4374/4972/4485), and the 4673/4678 attacker/ambush explicit comparison. These take independent user-supplied scenario events and operands; they do not turn an automatic V2 candidate into a game trigger. The isolated independent-addition panel has its own narrow three-/four-card schemas. See `JERRY_RC3_REPEAT_SCENARIO_UI.md`, `JERRY_EXPLICIT_TARGET_REFERENCE_UI.md`, `JERRY_ATTACKER_AMBUSH_REFERENCE_UI.md` and `JERRY_INDEPENDENT_ADDITIONS_UI.md`. Do not add their coverage counts or numerical outputs to the 24/39/60/1 classification or shared DPS.
