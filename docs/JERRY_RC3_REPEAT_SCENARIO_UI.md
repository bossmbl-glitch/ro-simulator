# RC3 repeated explicit-event UI (first usable slice)

A new collapsed panel **明確重複事件（情境假設／不加入總 DPS）** is attached as a sibling underneath existing card-effect detail entries. Existing 85 V3 reference entrances, V2 evidence and event/trace panels are not modified. The user may select a precise card version and configure one assumed event, an explicit count and interval, or an explicit interval until the selected scenario's end. First event time, duration, mode and actor are deliberate choices; conditional inputs left blank are not replaced with defaults.

## Actual standalone repeat handlers

The first candidate supports five exact canonical cards, including existing hero registrations when applicable:

| Card | Repeat input | Actual reference handler output |
|---|---|---|
| 4144 重生之怒 | Explicit revival times; optional average hit and explicit single radius candidate | First revival only, immunity and reference damage if basis/target supplied. |
| 4145 蠅王之觸 | Paired explicit ready timer + cast schedule (explicit delay and skill ID), or individual ready/cast series | Existing core next-cast cooldown rows, exact readiness order and requested/clamped cooldown. |
| 4357 斬殺 | Repeated explicitly defined hit/target HP check, or separate confirmed-scenario execute-kill series | Threshold eligibility only for hits; explicit execute kill produces stack modifiers. Does not convert candidate threshold to kills. |
| 4403 超頻 | Explicit kill kind/source and optional exact remaining cooldown by skill | Existing core cooldown requested/clamped reference amounts, cap/unknown behavior. |
| 4131 九命 | Explicit repeated skill casts, count eligibility and skill-double legality | Existing cast handler exact counter and ninth-cast guarantee when confirmed. No generated cast or damage. |

Other card/event combinations can show the generic scenario projection preview only and are clearly marked **僅投影預覽（未執行處理器）**. Their existing single-event entrances remain available. A V2-only/documented-only card has no standalone repeated reference handler. Missing required context omits the corresponding projected event rather than assuming it; eligible/unknown/excluded are displayed distinctly. No new card effect is claimed complete because the builder can schedule an event.

## Scope and boundaries

The UI is single selected card/version isolated reference only, not current equipped aggregation, set or role mutation. It calls the pure `buildExplicitReferenceScenario` then `projectExplicitScenarioForEffect`, and only dispatches the five verified handler paths using the selected exact registration/level. It does not read an automatic V2 ledger, rewrite any save, change V2 snapshots, infer actual behavior, or sum new reference rows into DPS. The same explicitly entered HP/cooldown/skill inputs repeat per scenario occurrence; no inferred HP evolution/cooldown progression. A repeated kill with blank target ID creates distinct *synthetic* scenario target identifiers, not actual monsters or inferred death. The timeline and omission reasons are inspectable; output is bounded for rendering but no hidden extra event is generated.

## Files and verification

- `src/EffectV3RepeatScenarioPanel.tsx` — independent collapsed UI.
- `src/effect-v3-repeat-scenario-ui.ts` — pure UI bridge and dispatcher.
- `src/DummyEffectCatalog.tsx` — only import and sibling insertion.
- `tests/effect-v3-repeat-scenario-ui.test.mjs` — actual handlers exercised through builder/project; no user data.
- `scripts/jerry-v1-v3-repeat-scenario-smoke.mjs` — tests at 390/1280, five handlers, generic preview, no actual save mutation, no page errors/overflow, original entrance retained.

Verification commands: `npm run typecheck`, `npm test`, public-mode build and `node scripts/verify-public-dist.mjs`. Browser requires actual Chromium via `CHROME_PATH`. This independent worktree is not a publication.
