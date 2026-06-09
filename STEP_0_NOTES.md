# Step 0 — Retrospective notes

Terse log of what we proved, what we chose, and what we punted. Companion to `../STEP_0.md` (the brief) and `README.md` (how to run).

## Proven

- **Check 1 — Declare.** `defineTweaks(...)` is recognized by the Babel-based extractor in `tweakr/build/extractComponent.ts`; `@theme { --color-* }` is scanned by `tweakr/build/extractTokens.ts`. `tweak-map.json` regenerates on dev start and on every save with one entry per declared tweak.
- **Check 2 — Edit deterministically.** All five kinds round-trip (enum, number, string, color, boolean) plus the token kind. `git diff` after each edit shows exactly one literal changed and no surrounding formatting noise. No AI SDK, no AI network call appears anywhere under `tweakr/`.
- **Check 3 — Self-maintain.** Renaming a control field inside `defineTweaks` makes the old entry disappear and the new one appear in the same broadcast; deleting a component file drops its entries; restoring it brings them back. The schema is the only registry.
- **Check 4 — Agent-generated tweak.** `borderRadius` was added to `TestCard` by an agent in a single prompt, picked up without restart, and edited deterministically afterwards.
- **Realistic fixture.** Beyond the original `TestCard`, the app now mounts `Hero`, `Button`, `FeatureGrid`, `PricingCard` (×3) — **28 declared component tweaks plus 5 design tokens**, all roundtripping through the same loop.

## Decisions made

- **Tailwind v3 → v4 migration mid-Step-0.** v3 path hit a stubborn PostCSS ESM cache that wouldn't reload tokens after a write. Briefly tried a CJS detour; that introduced its own ESM/CJS interop friction with the Vite plugin. v4's `@theme { --color-* }` model collapsed the problem: tokens are CSS variables in `src/index.css`, edited as plain CSS, with no PostCSS config in the loop.
- **`--color-*` autoscan in the extractor.** `extractTokens.ts` walks every `--color-*` declaration inside `@theme { ... }` instead of a hardcoded allowlist. New tokens light up without code changes.
- **Babel AST `loc` over string matching.** `extractComponent.ts` parses with `@babel/parser` and reads `node.loc.start` / `node.loc.end` for each `value:` literal. This is what makes the surgical writer robust under reformatting (see below).
- **Re-extract after every write.** Simpler than anchor-based addressing. Range stability is bought by always re-reading source and re-emitting `tweak-map.json` after each successful write.

## Range drift verification

The dangerous case is "we recorded `(line 7, col 12) → (line 7, col 17)`, then something reformats the file, and now those coordinates point at garbage." We checked three failure modes:

- **Prettier reformat between edits.** Format-on-save normalizes quoting and trailing commas around an edited literal — the next extraction picks up the new positions. No drift.
- **Comments inside `defineTweaks`.** Line `//`, block `/* */`, and JSDoc `/** */` comments all coexist with declarations (see `src/components/TestCard.tsx`). Babel skips comment trivia; AST `loc` lands on the literal node, not on text bytes near it.
- **Long string wrapping across lines.** A string `value:` that wraps onto a continuation line still resolves to one Babel `StringLiteral` node with multi-line `loc`. The writer uses `startLine/startCol → endLine/endCol`, not a single-line slice, so wrap-around is fine.

All three are robust because (a) the writer always re-reads the file before splicing and (b) re-extract-after-write resynchronizes coordinates against the new source on every cycle.

## Deferred / known limits

- **Race window.** Writer reads source → splices new value into recorded range → writes back. If an external process mutates the same file between the read and write, we lose. Hasn't bitten in practice (Prettier fires on user-save, not on bridge writes) but the window is real.
- **Dimensional tokens** (`rem`, `px`, etc.). `TweakKind` here is `enum | number | string | color | boolean` — see `tweakr/shared/types.ts`. Adding `'dimension'` is a Step 1 / Slot 3 task; not in scope here.
- **JSX call-site values** (`<Card variant="..." />`). Out of scope. Values live in `defineTweaks`.
- **Tailwind-via-className edits** (`bg-primary` inside `className=""`). Out of scope. Tokens are edited via `@theme` only.
- **Agent skill.** The "add a tweak" know-how at `.claude/skills/` is owned by Slot 2 and not in this slot's diff.

## Engine stats

`wc -l` under `tweakr/`:

```
  53  tweakr/shared/types.ts
  37  tweakr/shared/schema.ts
  92  tweakr/build/plugin.ts
 182  tweakr/build/extractComponent.ts
  91  tweakr/build/extractTokens.ts
 162  tweakr/bridge/devMiddleware.ts
 151  tweakr/bridge/writer.ts
  57  tweakr/panel/inject.tsx
 195  tweakr/panel/Panel.tsx
----
1020 total
```

Whole engine fits comfortably under the "well under 1,000 lines of TypeScript" budget from §13 of the brief, with the panel UI accounting for the largest single file.
