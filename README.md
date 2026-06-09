# visual-control-starter

A pre-wired React + Vite + Tailwind v4 starter that proves the **declarative tweak loop** of the Visual Control Layer: a component declares its editable surface inline (Zod-typed `defineTweaks`), a runtime panel renders one control per declared tweak, and each edit travels over a WebSocket to a dev-server middleware that surgically rewrites the exact byte range of the `value:` literal in source. HMR reflects it instantly. There is **no AI anywhere in the tool** — every edit is a deterministic range replace. Generative work (creating components, adding new tweaks) is the job of *your* agent, run separately on your own subscription.

See `../VISUAL_CONTROL_PLAN.md` for the broader vision and `../STEP_0.md` for the validation brief.

## Run

```bash
npm install
npm run dev
```

Vite usually opens on `http://localhost:5174` (the verify script assumes that port). Open the URL Vite prints.

## What you see

- **Hero** — title / subtitle / alignment / vertical padding / badge toggle
- **Button** — label / variant / size / corner radius
- **FeatureGrid** — heading / columns / gap / icons toggle
- **PricingCard** ×3 — title / price / highlight / accent color / vertical padding
- **TestCard** — original Step 0 fixture: enum / number / color / string / number
- A token swatch using `bg-primary`
- A floating **VCL** button bottom-right — opens the control panel

The panel renders **only declared tweaks** (28 of them across the fixture, plus 5 design tokens). Changing a control rewrites the exact literal in the source file and HMR re-renders.

## Project layout

```
src/                     the app (one page, five components)
  index.css              Tailwind v4 entry; @theme { --color-* } is the token source
  App.tsx                renders the fixture
  components/            each component declares its tweaks inline
vcl/
  shared/                TweakMap, TweakEntry types + defineTweaks() helper
  build/                 Vite plugin + Babel-based component extractor + CSS @theme extractor
  bridge/                WebSocket dev middleware + surgical source writer
  panel/                 injected floating button + control panel UI
tweak-map.json           generated; one entry per declared tweak (gitignored intent)
scripts/verify-loop.mjs  integration test against the live dev server
```

## How to add a tweak by hand (component)

Declare an inline schema at the top of any `src/components/*.tsx` file:

```tsx
import { defineTweaks, z } from '../../vcl/shared/schema';

export const tweaks = defineTweaks('MyComponent', {
  // enum
  variant: { schema: z.enum(['default', 'outline']), value: 'default' },
  // number with bounded slider
  paddingY: { schema: z.number().min(0).max(64).step(4), value: 16 },
  // free-form string
  title: { schema: z.string(), value: 'Hello' },
  // color (string + 6-char hex regex)
  accent: { schema: z.string().regex(/^#[0-9a-fA-F]{6}$/), value: '#3b82f6' },
  // boolean toggle
  showBadge: { schema: z.boolean(), value: true },
});

export function MyComponent() {
  const { variant, paddingY, title, accent, showBadge } = tweaks.values;
  return <div style={{ padding: paddingY, color: accent }}>{title}</div>;
}
```

Save the file. The extractor picks it up on the next file-watch tick; the panel re-renders with the new controls. No restart.

### Zod cheat-sheet — what each schema maps to in the panel

| Zod                                            | Panel control            | Meta extracted          |
| ---------------------------------------------- | ------------------------ | ----------------------- |
| `z.enum(['a', 'b'])`                           | `<select>`               | `options`               |
| `z.number().min(0).max(64).step(4)`            | `<input type="range">`   | `min`, `max`, `step`    |
| `z.string()`                                   | `<input type="text">`    | —                       |
| `z.string().regex(/^#[0-9a-fA-F]{6}$/)`        | `<input type="color">`   | — (regex marks it color)|
| `z.boolean()`                                  | `<input type="checkbox">`| —                       |

Six more kinds are available via the **`zT.*` helper namespace** (preferred for anything beyond the 5 core):

```tsx
import { defineTweaks, zT } from '../../vcl/shared/schema';

export const tweaks = defineTweaks('Showcase', {
  description: { schema: zT.textarea({ maxLength: 500 }), value: '...' },
  opacity:     { schema: zT.percentage(),                value: 100 },
  textAlign:   { schema: zT.alignment('horizontal'),     value: 'left' },
  weight:      { schema: zT.fontWeight(),                value: '600' },
  curve:       { schema: zT.easing(),                    value: 'ease-in-out' },
  paddingX:    { schema: zT.dimension({ min: 0, max: 96, step: 4, unit: 'px' }), value: 24 },
});
```

`zT.*` helpers render: `textarea` → `<textarea>`; `percentage` → range slider with `%` readout; `alignment` / `fontWeight` / `easing` → `<select>` with pre-populated options; `dimension` (component-level) → range slider with the unit shown next to the readout (source literal is the number only). See `CLAUDE.md` and `.claude/skills/add-tweak/SKILL.md` for the full table.

Rules:
- One `defineTweaks('Name', { ... })` per component file, exported as `tweaks`.
- `value` is the **current value** literal — that exact source location is what the bridge rewrites.
- Comments inside `defineTweaks(...)` are fine (line `//`, block `/* */`, JSDoc `/** */`) — the extractor uses Babel's AST `loc`, so it locates the literal by node, not by string-matching.

## How to add a Tailwind token tweak

Tokens live in `src/index.css` inside `@theme { ... }` (Tailwind v4 convention). Drop a new line:

```css
@theme {
  --color-primary: #ff00ff;
  --color-brand: #7c3aed; /* <- new token, autoscanned */
}
```

The extractor (`vcl/build/extractTokens.ts`) scans `@theme { ... }` and emits two kinds of tokens automatically:

- `--color-<name>: #rrggbb;` → `kind: 'color'` (rendered as a color picker)
- `--text-<name>: <n>rem|px|em|%`, `--spacing-<name>: ...`, `--radius-<name>: ...` → `kind: 'dimension'` (rendered as a number slider with the unit shown next to the readout). Per-prefix slider defaults: text 0–64 step 0.125, spacing 0–96 step 1, radius 0–48 step 1.

No registration step in either case — drop a line and save.

## Verification script

With `npm run dev` running on port 5174, in a second shell:

```bash
node scripts/verify-loop.mjs
```

The script connects to the live WebSocket, drives the panel protocol, edits each of the five tweak kinds once, then runs ten consecutive numeric edits on the same tweak to prove range stability under re-extraction. It restores all touched files at the end.

## What this is NOT

- **Not a generic visual editor.** Only declared tweaks are editable. The constraint is the feature.
- **No AI in the loop.** No model SDKs, no network calls to AI providers, no prompt building under `vcl/`. Heavy/generative work is for your agent on your own subscription.
- **Not a published package.** This is the Step 0 starter we control to validate the loop. Extracting `vcl/` into its own package is a Step 5 concern.
- **No call-site editing.** Values live in `defineTweaks`, not in JSX props (`<Card variant="..." />`). Multi-instance / call-site is deferred.
- **No Tailwind-via-className editing** (e.g. rewriting `p-4` inside a `className=""`). Tokens are edited via the `@theme` block only.

## Known limits

- **Race window during external writes.** The writer reads the source, splices the new value into the recorded range, and writes back. If an external process mutates the same file between read and write, the change is lost or corrupted. In practice this doesn't happen during normal use — Prettier's format-on-save fires on the user's save, not on the bridge's write — but it is a real window.
- **Component-level `dimension` declarations.** The `dimension` kind currently exists only for theme tokens (units come from the CSS value). Declaring it inside a component `defineTweaks(...)` via Zod would need a helper API (e.g. `zT.dimension({ unit: 'px' })`); that's a Step-2 concern.
- **Agent skill for adding tweaks.** Codified at [`.claude/skills/add-tweak/SKILL.md`](.claude/skills/add-tweak/SKILL.md) — auto-loadable by a Claude Code session for one-prompt tweak additions following the convention.
