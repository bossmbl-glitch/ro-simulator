# JERRY effect-event extension — v3.1 (reference candidate)

This is an additive event-replay module. It does **not** replace or change a V2 snapshot, a frozen V2 calculation, the character's saved loadout, game state, or a production damage total. It is not verified game runtime. All registry values are exact to the existing project baseline `src/data/hans-card-abilities.json` SHA recorded in the Dec 29 card-parameter audit. Local HANS descriptions are from the existing registered description layer (V0.33.2 reference); the latest audit covers only 39 canonical effects and is not substituted for missing source rows.

## Entry point

`simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode,cards,events})` in `src/effect-v3-event-contract.ts`.

- `cards`: each equipped slot's exact `slotId`, full `catalogId`, registration `level` (use existing `cardAbilityLevel` at the app boundary). Card step is fixed at 1,000,000. Full identity and hero parameter row are preserved. Caller must supply an actually registered variant: lookup alone does not establish equip legality.
- `events`: ordered explicit events, unique IDs, each with seconds `time`, `evidence: observed | scenario`. First event is a single `start` at zero. Observed means the event input was observed; calculated effects are **still modeled**. Do not mark simulated event sequences observed.
- Mode: ordinary / pvp / guild-war / battlefield / world-boss; mode limitations are per-effect, not a global PvP multiplier.
- Damage operands are nonnegative raw amounts **before this specific effect**, not V2 combined DPS. Targets are explicit live/dead identities with kind and distance from effect origin. Chain targets are explicit ordered candidates with distance from the previous hop; no automatic nearest-neighbor or inferred kill.
- Output includes schema, mode, reference-only flag, resolved and unresolved card identities, ordered trace rows (event/registry/canonical/level/slot/provenance/exact numeric params, related pair sources), and limitations. Row kinds separate damage, cooldown, survival, modifiers, control and eligibility. Row status is modeled, eligible, unknown, or excluded. Null/undefined are not numerical zero.
- Do not add rows together as actual DPS. Modifier result/increment damage are separately labeled; cooldown reductions and survival/healing are not DPS. The event module does not mutate HP, cooldown, skill learning, or spawn a new event. Do not feed reference outputs back as actual events. A caller must explicitly model further input events if needed.

## Implemented scope (10 canonical identities; exact ordinary/hero rows)

| Card | Explicit event and model | Unresolved scope |
|---|---|---|
| 4144 重生之怒 | Actual or scenario explicit revival; first revival only, immunity window and radius burst from supplied average hit | No inferred revival or added revive count; no missing-target damage |
| 4145 蠅王之觸 | Explicit timer-ready opportunity at documented minimum interval, next explicit cast uses cooldown reduction | Initial ready phase and reset-after-consumption cadence not asserted; missing cooldown amount remains null |
| 4363 聖母之祈 | Confirmed positive HP loss starts mitigation window; subsequent damage-before-effect and explicit per-second healing ticks use own parameters | Triggering hit not assumed reduced; no heal timing/HP progression fabricated |
| 4403 超頻 | Explicit kill, requested reduction and per-skill clamped amount if remaining cooldown known; ordinary per-second rolling reference cap | Hidden short-interval field ordering unknown, uncertain ordinary budget suppresses calculations until clear; no automatic cast rate |
| 4988 開場庇護 | Opening immunity only in ordinary mode, non-stacking highest duration | No inferred real HP loss or damage prevention where incoming operand unavailable |
| 4994 爆竹驅年 | Explicit kill cause, ordinary RNG supplied or eligible-only; elite/boss guaranteed when cause permits; radius damage, modifier window, mode-specific large burst coefficient; no recursion | Buff refresh/stacking, random probability without result, and unknown kill cause not approximated |
| 4995 賀歲紅包 | Explicit timer + explicit branch; damage buff / heal / next-main attack; competitive next-main coefficient; unknown branch lists alternatives | No uniform RNG assumption, overlapping unconsumed next-main branches unknown |
| 4996 不死之心 | HP before >1 and supplied fatal damage after other mitigation; retained HP, frost radius damage, nonboss freeze, cooldown; documented restricted mode halving | No assumed HP chain; set frost chain needs explicit ordered targets; restricted-mode chain coefficient pending |
| 4357 斬殺 | Exact HP at execute-check (nonboss), report eligibility, never infer death; explicit execute kill -> bloodlust stacks, cap, expiration | Actual HP threshold sampling time not inferred; no implicit kills |
| 4991 魔王降臨 | Explicit basic hit + RNG result + selected ID in supplied learned skill list; selected-skill multiplier; ordered chain with explicit damage-basis operand; cooldown reference | Random skill selection/weights and actual meaning of chain basis require supplied data; unknown chance can leave later cooldown uncertain |

Pair portions are locally modeled only when the exact registries are present: 龍蛇賀歲 (4995's interval and 4994 chance bonus), 魔王之軀 (4991 set chance and bounce count only if 4989's HP threshold and player's HP supplied), 長夜寒冬 (4996 chain with supplied geometry; no alteration to V2 stomping radius). Related source rows preserve each pair's own numerical provenance. The remainder of the 27-set catalog is a separate extension, not claimed implemented here. Multiple copies except explicitly non-stacking 4144/4988 are marked unknown; no guessed hero priority/aggregation.

## Validation

Run `node --test tests/effect-v3-event-contract.test.mjs` and `npm run typecheck`. Tests use only synthetic event fixtures, exact source rows, and no user's save data. Regression coverage verifies 10×22 registration rows, hero and raid identity persistence, SHA, time-order validation, first revival, cooldown consumption, hurt confirmation, kill cap, random unknowns, recursion prevention, set cadence, competitive rules, lethal HP boundary, and explicit learned-skill context. Browser entry deliberately not added until a separate adapter/trace UI is reviewed.
