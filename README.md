<div align="center">

<img src="assets/tweakr-banner.svg" alt="Tweakr — visual tweaks that edit your real code, with no AI in the edit path" width="100%" />

# Tweakr

[![CI](https://github.com/angelolibero/tweakr/actions/workflows/ci.yml/badge.svg)](https://github.com/angelolibero/tweakr/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/License-MIT-7c3aed.svg)
![AI in the edit path: zero](https://img.shields.io/badge/AI%20in%20the%20edit%20path-zero-06b6d4.svg)
![React](https://img.shields.io/badge/React-18-444.svg)
![Vite](https://img.shields.io/badge/Vite-5-444.svg)
![Tailwind v4](https://img.shields.io/badge/Tailwind-v4-444.svg)

### 🌐 [Live site](https://tweakr-inky.vercel.app) &nbsp;·&nbsp; [▶ Try the tool live](https://stackblitz.com/github/angelolibero/tweakr) &nbsp;·&nbsp; [Deploy your own ▲](https://vercel.com/new/clone?repository-url=https://github.com/angelolibero/tweakr)

<sub><b>Live site</b> is the landing (static — Tweakr is dev-only). <b>Try the tool live</b> boots the <b>real</b> tool in an in-browser dev environment (StackBlitz) — drag a control, watch the source change. Edits are ephemeral and never touch this repo.</sub>

</div>

> [!NOTE]
> **The pitch in one breath:** your AI agent generates the UI. Tweakr lets you fine‑tune it from the browser — sliders, color pickers, toggles — and each edit **rewrites the exact byte of your source file**, deterministically. No model call. No tokens burned. No waiting.

<!-- TODO: drop a 10–15s screen recording here: open panel → drag a slider → source file + page update live.
     A GIF or an MP4 (GitHub renders both). This single asset does 90% of the explaining. -->
<div align="center">
  <em>▶︎ demo GIF goes here — open the panel, drag a control, watch the source file change live</em>
</div>

---

## Why this exists

We now generate whole interfaces with AI in seconds. The bottleneck moved: it's not *building* the UI anymore, it's the **last 10%** — nudge this padding, darken that accent, swap a label, try three radii.

The current answer is to ask an AI to do it. Some visual editors even apply your *manual* drags by sending them through a model. That means **tokens spent, latency paid, and a non‑deterministic round‑trip — to move a button 4px.** For a thousand tiny tweaks a day, that's absurd.

Tweakr takes the opposite stance:

> **Generation is the AI's job. Fine‑tuning shouldn't be.**

A tweak is a known, declared lever with a known location in your source. Changing it is not a reasoning problem — it's a **byte‑range replacement**. So Tweakr does exactly that, instantly and for free, and leaves the generative work to your agent (run on *your* subscription, outside this tool).

The constraint is the feature: **only what you declare is editable.** No free‑for‑all canvas, no drift, no surprise diffs.

---

## How it works (the whole loop in 5 steps)

```
1. DECLARE   you add `defineTweaks(...)` to a component (Zod-typed levers)
2. EXTRACT   a Vite plugin parses the AST and records the exact byte range
             of every `value:` literal → tweak-map.json
3. EDIT      the browser panel renders one control per lever; you change one
4. REWRITE   the edit travels over a local WebSocket to a dev-server bridge,
             which splices the new value into that exact range — nothing else
5. HMR       Vite reloads; the change is on screen and in your file
```

No AI anywhere on that path. It's a parser, a JSON map, a WebSocket, and a string splice. You can read the entire engine in an afternoon (~1,200 lines under [`vcl/`](vcl/)).

---

## Quickstart

```bash
git clone https://github.com/angelolibero/tweakr.git
cd tweakr
npm install
npm run dev          # http://localhost:5174
```

Open the page, click the **Tweakr** pill (bottom‑right), and start dragging controls. The demo landing page **is built with Tweakr**, so everything you see — the hero, the feature grid, the colors — is live‑editable, and your edits land in `src/` as you make them.

---

## The demo is meta

The landing you see on `npm run dev` isn't a throwaway fixture — it's a real page (`Hero`, `FeatureGrid`, `HowItWorks`, `CTABanner`) that declares its own tweaks. Open the panel and you'll find:

- **Components tab** — every declared lever, grouped by component, in the same order they appear on the page.
- **Tokens tab** — the Tailwind `@theme` design tokens (colors as color‑wells, spacing/radius/text as sliders).

Tweak the hero title, drag the padding, recolor an accent — then look at the matching file in `src/components/`. The literal changed. That's the whole idea.

---

## Declaring a tweak

### On a component

Add an inline schema at the top of any `src/components/*.tsx` file. Each entry is exactly `{ schema, value }`:

```tsx
import { defineTweaks, z } from '../../vcl/shared/schema';

export const tweaks = defineTweaks('Hero', {
  title:     { schema: z.string(),                              value: 'Tweakr' },
  align:     { schema: z.enum(['left', 'center']),              value: 'center' },
  paddingY:  { schema: z.number().min(48).max(160).step(8),     value: 96 },
  accent:    { schema: z.string().regex(/^#[0-9a-fA-F]{6}$/),   value: '#7c3aed' },
  showBadge: { schema: z.boolean(),                             value: true },
});

export function Hero() {
  const { title, align, paddingY, accent, showBadge } = tweaks.values;
  return (
    <section style={{ paddingTop: paddingY, color: accent }}>
      {showBadge && <span>new</span>}
      <h1>{title}</h1>
    </section>
  );
}
```

Save. The plugin re‑extracts on the next file‑watch tick and the panel updates — no restart, no registration step.

The `value:` literal is the single source of truth: its exact source location is what gets rewritten. So `value` must be a **plain literal** — a string, number, or boolean — never an expression, template, or reference.

**The five core kinds:**

| Zod                                     | Panel control       |
| --------------------------------------- | ------------------- |
| `z.enum(['a', 'b'])`                    | select              |
| `z.number().min(0).max(64).step(4)`     | slider              |
| `z.string()`                            | text field          |
| `z.string().regex(/^#[0-9a-fA-F]{6}$/)` | color well          |
| `z.boolean()`                           | toggle              |

Six more kinds (`textarea`, `percentage`, `alignment`, `fontWeight`, `easing`, `dimension`) are available via the `zT.*` helper namespace. See [`CLAUDE.md`](CLAUDE.md) for the full table.

### On a design token

Tokens live in `src/index.css` inside Tailwind v4's `@theme` block. Add one line:

```css
@theme {
  --color-brand: #7c3aed;   /* → color well in the Tokens tab */
  --spacing-gutter: 24px;   /* → slider */
}
```

`--color-*` becomes a color, and `--text-* / --spacing-* / --radius-*` become dimension sliders. No other wiring.

---

## No AI — and it's enforced, not just promised

The claim "no AI in the tool" is easy to make and hard to trust. So it's a checked invariant:

```bash
npm run check:no-ai
```

[`scripts/check-no-ai.mjs`](scripts/check-no-ai.mjs) scans the engine (`vcl/`) for model SDKs and outbound HTTP clients and **fails** if any appear. It runs in CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) on every push and PR — so a change that smuggles a `fetch()` to some model API turns the build red. The only network call in the whole engine is a WebSocket to your own dev server on `localhost`.

### Prove the loop end‑to‑end

With `npm run dev` running, in a second shell:

```bash
npm run verify
```

[`scripts/verify-loop.mjs`](scripts/verify-loop.mjs) drives the real WebSocket protocol: it edits one tweak of every kind (enum, number, color, string, boolean, token), then fires ten consecutive numeric edits on the same field to prove byte‑range stability across re‑extraction — and restores every touched file at the end.

---

## Teach your AI agent to add tweaks while it builds UI

The point isn't to add levers by hand — it's to have your coding agent declare them *as it generates components*. This repo ships a Claude Code skill that encodes the exact convention:

[`.claude/skills/add-tweak/SKILL.md`](.claude/skills/add-tweak/SKILL.md)

A fresh Claude Code session auto‑loads it on prompts like *"add a tweak for the hero padding"* or *"make the accent color editable"*, and produces a correct `defineTweaks` entry without reading the codebase. The workflow that follows:

> **You:** "Build me a pricing section, and make the price, the highlight color, and the CTA label tweakable."
> **Agent:** generates the component *and* the `defineTweaks` block.
> **You:** open the panel and fine‑tune — instantly, with zero further AI.

That's the loop Tweakr is built for: **AI generates, a deterministic tool refines.**

---

## What it is — and isn't

**Is:**
- A starter you clone to build a Tweakr‑powered app, plus the reusable engine in [`vcl/`](vcl/).
- A constrained, declarative control surface: only declared levers are editable.

**Isn't:**
- ❌ A generic drag‑anywhere visual editor. The constraint is the point.
- ❌ An AI tool. No model SDKs, no prompts, no tokens — enforced in CI.
- ❌ A className editor. You can't rewrite `p-4` inside a `className`; tokens are edited via `@theme`.
- ❌ Multi‑instance (yet). Each component is used once; per‑instance values are future work.

---

## Project layout

```
src/                      the demo app — a meta landing built with Tweakr
  index.css               Tailwind v4 entry; @theme { --color-* } is the token source
  components/             Hero · FeatureGrid · HowItWorks · CTABanner (each declares tweaks)
  examples/               extra component samples (not extracted)
vcl/                      the engine (the "Visual Control Layer")
  shared/                 defineTweaks() helper + TweakMap / TweakEntry types
  build/                  Vite plugin · Babel AST extractor · CSS @theme extractor
  bridge/                 WebSocket dev middleware + surgical source writer
  panel/                  injected floating trigger + host-side inspect overlay
  panel-app/              the control panel UI (isolated in an iframe)
scripts/
  verify-loop.mjs         end-to-end integration test against the live dev server
  check-no-ai.mjs         CI guard: fails if any AI SDK / outbound HTTP enters vcl/
```

---

## Honest limitations

- **Dev‑only by design.** The bridge rewrites source files and is meant for one developer on `localhost`. It rejects cross‑origin WebSocket upgrades, but you should never expose a dev server to an untrusted network.
- **Bounded schema parsing.** The extractor understands a deliberate subset of Zod (the kinds above). Anything outside it is rejected with a clear `file:line:col` — by design, not by accident.
- **Read‑then‑write race window.** If an external process mutates the same file between the bridge's read and write, an edit can be lost. In normal use (format‑on‑save fires on *your* save, not the bridge's) this doesn't happen.
- **No undo (yet).** Edits write straight to source; use git as your undo for now.

---

## License

MIT © Angelo Libero — see [LICENSE](LICENSE).

<div align="center">
<sub>Built to show a different way to do UI tweaking in the AI era: let the model generate, and keep the fine‑tuning deterministic.</sub>
</div>
