# JERRY V3 kill / spawn batch (standalone reference candidate)

New independent module `src/effect-v3-kill-batch.ts` adds five exact registered card effects to the V3 event contract. It imports the first V3 resolver and shared trace types only: no modification to V2 snapshots, actual equipped cards, previous event handlers, saved roles, or general DPS. All numeric values come from the same exact level/registry ID project baseline and SHA used by the first module. An explicit observed input event is not proof that our calculated output matches game runtime.

Entry: `simulateEffectV3KillBatch({schema:EFFECT_V3_KILL_SCHEMA,mode,cards,events,pairPolicy?})`.

| Card | Reference calculation with explicit events | Not assumed |
|---|---|---|
| 4376 豐收供品 | Elite/boss kill → eligible offering; explicit linked spawn → actual reference entity; explicit pickup within lifetime → damage factor by stack count, base restricted-mode halving | No automatic pickup, guessed drop location or actual loot. Registry pickup distance/cap used as conservative reference; independent per-pick expiration explicitly labeled; cap refresh unknown. |
| 4399 亡魂共鳴 | Explicit hit → timed mark; marked death → exact radius/chain damage using supplied average hit; explicit parent soul-hit + soul kill advances generation up to registered limit (reference first wave = generation 1) | No generated death, inferred chain target, mark from computed damage, or reset of chain generation on ambiguous origin. Exact expiry boundary unknown. |
| 4607 屍爆 | Explicit kill, registered cooldown, radius burst from caller-supplied `corpseDamageBasis`, separate max-HP heal | Source description does not specify the multiplier basis; no assumed average hit. Own-effect recursion and unknown kill attribution unsupported. |
| 4669 熔岩地面 | Kill + explicit RNG → eligible lava zone; linked spawn creates entity; explicit tick supplies average hit and radius targets, exact duration, count cap and documented interval | No automatic zone spawn, tick or damage-based kill. Early first phase, expiration boundary and capacity eviction uncertain. Self-effect recursive kill attribution unknown. |
| 4681 兵蟻隊 | Kill + explicit RNG → eligible ant; explicit linked spawn, lifetime/cap, explicit bite event and selected live target → average-hit multiplier | No automatic ant spawn or bite. Target range/selection undocumented; `target-damage` has `range:null` and caller-selected identity. Early first phase and exact expiration boundary unknown. |

## Event contract

- Single start at zero; every event has unique ID, chronological time in seconds, and `evidence: observed | scenario`. Target IDs represent unique enemy instances; repeated death of the same ID is rejected, not a second kill.
- Kill has targetId/kind and cause. RNG outcomes are independent by card ID via `rolls: {4669: number, 4681: number}` (0 ≤ roll < 1). Missing roll is unknown, not a failed or successful proc. Damage inputs use the caller's explicitly specified pre-effect basis, not V2 total DPS.
- A `spawn-opportunity` is **not** an entity or activation confirmed in game. An explicit `spawn` requires source, unique entityId and eligible parentKillId. Missing RNG may be resolved by an explicit observed linked spawn; a synthetic spawn cannot bypass unknown eligibility. Active capacity and outstanding unresolved opportunities are respected; unknown replacement policy does not evict a modeled entity.
- `despawn` explicitly removes a registered entity. `pickup` requires the actual registered offering ID, must occur within its lifetime, and can provide distance (caller establishes pickup eligibility).
- `hit` distinguishes ordinary, soul4399, servant4488 and unknown origin. A soul hit requires an explicit parentKillId and candidate target from a modeled parent chain. Explicit subsequent soul-caused kill must reference the same parent to advance generation. No inferred kill from damage values.
- `tick` requires explicit entity/source, timestamp, averageHit and target context. Lava targets are radius candidates from zone center; ant bite is caller-selected one target with no inferred range. For chain damage, target list is explicitly selected/ordered by caller with distance for the relevant game range check. Exact expiry-order questions remain unknown.
- Trace detail kinds extend the original V3 trace with `spawn-opportunity`, `entity`, `mark`, `generation`, and `target-damage`. Preserve event/registry/variant/slot/level/parameters/provenance/relatedSources. Output status modeled, eligible, unknown or excluded. Non-damage rows (heal, stacks, mark, spawn) are not DPS.

## Pair ownership (no double-counting)

Default `pairPolicy:'external'` leaves all set overrides to the separate set resolver. Pair presence is disclosed but not applied to base damage factors or servant marks. Optional `pairPolicy:'local-reference'` only applies the exact single ordinary-mode 4997+4376 pair's registered setX to offering bonus, or permits explicit 4488 servant-hit mark and eligible servant spawn on marked death. It does not create the servant. Restricted-mode pair coefficients and duplicate partner priority remain unresolved. All 17 group sets (including S2 capacity, S3, S4, S5) stay separate; do not layer their overrides onto this module unless integration explicitly replaces the corresponding base operands.

## Tests

`node --test tests/effect-v3-kill-batch.test.mjs` verifies 5×22 exact levels, raid ID, both positive/negative events, explicit spawn/pickup and no invented death, parent mark chain and generation cap, basis unknown, cooldown, heal cap, lifespan/interval, capacity/recursion/duplicate kill, pair policy and input immutability. Synthetic fixtures only; no user's saved profile. Browser entry is deferred to the shared integration/UI.
