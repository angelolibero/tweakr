---
name: add-tweak
description: Add a declared Tweakr tweak to a React component or to the Tailwind theme. Trigger when the user asks to add a tweak, expose a knob, make something tweakable, declare a control on a component, or add a design token in a Tweakr (Visual Control Layer) project.
---

# add-tweak

Encodes the Tweakr "add a tweak" convention (the Visual Control Layer engine under `vcl/`) so a fresh Claude Code session can do it correctly without consulting the codebase.

## 1. When to invoke

Trigger phrases (any of these in the user's message):

- "add a tweak", "expose this as a tweak", "make X tweakable"
- "declare a control on Y", "add a knob for Y"
- "add a token", "add a color token", "expose a color"
- "wire X into the panel", "let me control X from the panel"

If the request is to **edit** a value that already exists in the panel: do nothing, tell the user to use the panel.

## 2. Two paths — decide first

| User wants… | Path |
| --- | --- |
| A new editable parameter on a specific component (variant, padding, color of one element, a text string…) | **Component tweak** (§3) |
| A new global design token (a new shared color used via Tailwind utilities) | **Token tweak** (§4) |

If unclear, ask once: "Should this be a control on `<ComponentName>` only, or a global color token?"

## 3. Component tweak procedure

1. **Open the target file** under `src/components/`. Filename matches the component (e.g. `Hero.tsx`).
2. **Find the existing `defineTweaks` block.** It will look like:
   ```ts
   export const tweaks = defineTweaks('Hero', { ... });
   ```
   If it's missing, create one near the top of the file, right after the imports:
   ```ts
   import { defineTweaks, z } from '../../vcl/shared/schema';

   export const tweaks = defineTweaks('Hero', {
     // new entries go here
   });
   ```
   The first arg **must** be a string literal matching the component name.
3. **Add a new `{ schema, value }` entry** to the controls object. Pick the kind from §5 below. Example:
   ```ts
   paddingY: {
     schema: z.number().min(32).max(160).step(8),
     value: 96,
   },
   ```
4. **Update the destructure** inside the function body:
   ```ts
   const { /* existing fields */, paddingY } = tweaks.values;
   ```
5. **Consume the value in the JSX** — inline `style`, conditional class, text node, or attribute. Example:
   ```tsx
   <section style={{ paddingTop: paddingY, paddingBottom: paddingY }}>
   ```
6. **Save.** Do **not** run any build/test/lint command. The Vite plugin's watcher re-extracts on save.

## 4. Token tweak procedure

1. Open `src/index.css`.
2. Inside the `@theme { ... }` block, add ONE line of one of these forms:

   ```css
   /* color token → color picker in the panel */
   --color-<name>: #xxxxxx;

   /* dimensional token → number slider with unit label */
   --text-<name>:    <n>rem;   /* font-size scale */
   --spacing-<name>: <n>px;    /* spacing scale */
   --radius-<name>:  <n>px;    /* radius scale */
   ```

   The unit must be `rem | px | em | %` and must follow the number with no space (`1rem`, not `1 rem`).
3. Save. The extractor auto-scans all `--color-*` AND `--text-* / --spacing-* / --radius-*` entries; no other wiring is required. Color tokens become `colors.<name>` in the panel; dimensional tokens become `<prefix>.<name>` (e.g. `text.base`, `spacing.section`).

## 5. Kind reference

Two declaration surfaces, both supported:

**(A) Raw `z.*` patterns** — the 5 core kinds, kept for backward compatibility:

| Zod pattern | Kind | Extractor demands |
| --- | --- | --- |
| `z.enum(['a', 'b', 'c'])` | enum | Options must be **string literals**, not expressions. |
| `z.number().min(N).max(N).step(M)` | number | All numeric args are **numeric literals**. `.min`/`.max`/`.step` may be omitted. |
| `z.string().regex(/^#[0-9a-fA-F]{6}$/)` | color | Regex literal must be exactly `/^#[0-9a-fA-F]{6}$/`. `value:` is `'#xxxxxx'`. |
| `z.string()` | string | Plain string. Any other `.regex(...)` is allowed but ignored for kind. |
| `z.boolean()` | boolean | No args. `value: true` or `value: false`. |

**(B) `zT.*` helpers** — preferred for anything beyond the 5 core. Import from the same module: `import { defineTweaks, zT } from '../../vcl/shared/schema'`. The extractor recognizes `zT.<method>(...)` calls by name; args carry the meta directly.

| Helper | Kind | `value:` shape | Notes |
| --- | --- | --- | --- |
| `zT.enum([...])` | enum | string literal | Same as `z.enum`. |
| `zT.number({ min, max, step })` | number | numeric literal | All args optional, numeric literals. |
| `zT.string()` | string | string literal | — |
| `zT.color()` | color | `'#xxxxxx'` | — |
| `zT.boolean()` | boolean | `true` / `false` | — |
| `zT.textarea({ maxLength? })` | textarea | string literal | Multi-line `<textarea>` in the panel. |
| `zT.percentage({ min?, max?, step? })` | percentage | numeric literal | 0–100 by default; panel shows `%`. |
| `zT.alignment('horizontal'\|'vertical')` | alignment | string literal | Options auto-populated. |
| `zT.fontWeight()` | fontWeight | string literal | Options `'100'..'900'`. |
| `zT.easing()` | easing | string literal | Options `linear/ease/ease-in/ease-out/ease-in-out`. |
| `zT.dimension({ min, max, step, unit })` | dimension | numeric literal | Unit **required** (`'rem'\|'px'\|'em'\|'%'`). The source literal is the number only; the JSX adds the unit. |

**The `value:` field must be a single literal node** regardless of which surface you use. String literal, numeric literal, or boolean literal — nothing else.

## 6. Common pitfalls (DO NOT)

- ❌ Use computed property keys: `[someConst]: { ... }`. Keys must be identifier or string literal.
- ❌ Wrap `defineTweaks(...)` in any HOC, `memo`, or factory. The extractor matches the call by **name** at the top level of an `export const tweaks = ...`.
- ❌ Use template literals, concatenation, expressions, or references inside `value:`:
  ```ts
  value: `Hello ${name}` // ❌ rejected
  value: 'Hi ' + 'there' // ❌ rejected
  value: DEFAULT_PAD     // ❌ rejected
  value: 16              // ✅
  value: 'Hi there'      // ✅
  ```
- ❌ Use `z.enum` with non-string options (`z.enum([1, 2])`, `z.enum([SOME_CONST])`).
- ❌ Use `z.union`, `z.literal`, `z.array`, `z.object`, `z.tuple`, or any kind not in §5.
- ❌ Reference a non-`z` identifier at the start of the schema chain (no aliases, no `Schema.z`).
- ❌ Edit `tweak-map.json` by hand — it's regenerated.
- ❌ Rely on multi-instance behavior. Each component is used once in `App.tsx`; if you need a second instance with different values, that is Step 0 out-of-scope.
- ❌ Run `pnpm build`, `pnpm test`, or any codegen step after editing. The dev server handles it.

## 7. Worked example

**Before — `src/components/Card.tsx`:**
```tsx
export function Card() {
  return <div className="p-4">Hi</div>;
}
```

**User request:** "Add tweaks to Card: a title string, a padding number 0–48 step 4, an accent color, and a boolean to show a badge."

**After:**
```tsx
import { defineTweaks, z } from '../../vcl/shared/schema';

export const tweaks = defineTweaks('Card', {
  title: {
    schema: z.string(),
    value: 'Hi',
  },
  padding: {
    schema: z.number().min(0).max(48).step(4),
    value: 16,
  },
  accentColor: {
    schema: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    value: '#3b82f6',
  },
  showBadge: {
    schema: z.boolean(),
    value: true,
  },
});

export function Card() {
  const { title, padding, accentColor, showBadge } = tweaks.values;
  return (
    <div style={{ padding, color: accentColor }}>
      {showBadge && <span className="text-xs uppercase">new</span>}
      <h2>{title}</h2>
    </div>
  );
}
```

That's the entire change. No other file is touched.

## 8. Verification

Just save the file(s). The Vite plugin (`vcl/build/plugin.ts`) watches:
- All `.tsx` files under `src/components/`.
- `src/index.css`.

On each save it re-extracts. If a schema or value is malformed, the extractor throws with `[vcl] <file> (line N, col M): <reason>` in the **dev server console**. Read that message, fix the offending node, save again.

If the dev server is not running, no verification is possible from the agent side — leave that to the user. Do **not** start the dev server yourself; do **not** run `vite`, `pnpm dev`, `npm run dev`, or any build command.
