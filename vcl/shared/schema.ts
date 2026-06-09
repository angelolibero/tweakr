import { z, type ZodTypeAny } from 'zod';
import type { DimensionUnit } from './types';

export { z };

export interface TweakControl<S extends ZodTypeAny = ZodTypeAny> {
  schema: S;
  value: z.infer<S>;
}

export type TweakControls = Record<string, TweakControl>;

export type TweakValues<C extends TweakControls> = {
  [K in keyof C]: C[K]['value'];
};

export interface TweakDefinition<C extends TweakControls> {
  name: string;
  controls: C;
  values: TweakValues<C>;
}

/**
 * Declares a curated set of editable tweaks on a component.
 * Runtime: identity wrapper that exposes `.values` for use in JSX.
 * Build time: the extractor finds these calls by name and reads the
 * source range of each `value:` literal so the bridge can rewrite it.
 */
export function defineTweaks<C extends TweakControls>(
  name: string,
  controls: C,
): TweakDefinition<C> {
  const values = {} as TweakValues<C>;
  for (const key of Object.keys(controls) as (keyof C)[]) {
    values[key] = controls[key].value;
  }
  return { name, controls, values };
}

/**
 * `zT` — preferred helper namespace for declaring tweaks.
 *
 * Each helper composes a Zod schema (for runtime validation), but the
 * extractor recognises calls *by name* — `zT.dimension({...})`, `zT.textarea()`,
 * etc. — and maps directly to a `TweakKind`, pulling meta from the args.
 * The raw `z.*` patterns described in CLAUDE.md still work as a fallback for
 * the 5 core kinds; `zT.*` is the canonical surface for everything else.
 */
const FONT_WEIGHTS = [
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  '700',
  '800',
  '900',
] as const;

const EASINGS = [
  'linear',
  'ease',
  'ease-in',
  'ease-out',
  'ease-in-out',
] as const;

const ALIGN_H = ['left', 'center', 'right', 'justify'] as const;
const ALIGN_V = ['top', 'middle', 'bottom'] as const;

export const zT = {
  // Canonical form of the 5 core kinds — equivalent to the raw Zod patterns.
  enum: <T extends readonly [string, ...string[]]>(options: T) =>
    z.enum(options),

  number: (opts: { min?: number; max?: number; step?: number } = {}) => {
    let s = z.number();
    if (opts.min !== undefined) s = s.min(opts.min);
    if (opts.max !== undefined) s = s.max(opts.max);
    if (opts.step !== undefined) s = s.step(opts.step);
    return s;
  },

  string: () => z.string(),

  color: () => z.string().regex(/^#[0-9a-fA-F]{6}$/),

  boolean: () => z.boolean(),

  // New kinds — UI specializations the extractor binds via call-site name.

  /** Multi-line free-form string → `<textarea>` in the panel. */
  textarea: (opts: { maxLength?: number } = {}) => {
    let s = z.string();
    if (opts.maxLength !== undefined) s = s.max(opts.maxLength);
    return s;
  },

  /** Number in `[0, 100]` (default) → slider with `%` readout. */
  percentage: (opts: { min?: number; max?: number; step?: number } = {}) =>
    z
      .number()
      .min(opts.min ?? 0)
      .max(opts.max ?? 100)
      .step(opts.step ?? 1),

  /** Visual alignment picker. Defaults to the horizontal axis. */
  alignment: (axis: 'horizontal' | 'vertical' = 'horizontal') =>
    axis === 'vertical' ? z.enum(ALIGN_V) : z.enum(ALIGN_H),

  /** Numeric font-weight presets (100..900). */
  fontWeight: () => z.enum(FONT_WEIGHTS),

  /** Standard CSS easing curves. */
  easing: () => z.enum(EASINGS),

  /**
   * Dimensional number with an associated unit. The source literal is the
   * numeric part only; the unit is panel-side metadata that the writer
   * preserves when re-serializing.
   */
  dimension: (opts: {
    min?: number;
    max?: number;
    step?: number;
    unit: DimensionUnit;
  }) =>
    z
      .number()
      .min(opts.min ?? 0)
      .max(opts.max ?? 100)
      .step(opts.step ?? 1),

  // ---------------------------------------------------------------------------
  // Tier 3 — compound kinds. `value:` is an object literal with N primitive
  // fields. The extractor records one source-range per field, so the writer
  // can splice them independently.
  // ---------------------------------------------------------------------------

  /** Padding/margin style: top/right/bottom/left numbers. */
  edges: (opts: { min?: number; max?: number; step?: number } = {}) =>
    z.object({
      top: zNumberRanged(opts),
      right: zNumberRanged(opts),
      bottom: zNumberRanged(opts),
      left: zNumberRanged(opts),
    }),

  /** Per-corner border radii: tl/tr/br/bl numbers. */
  cornerRadii: (opts: { min?: number; max?: number; step?: number } = {}) =>
    z.object({
      tl: zNumberRanged(opts),
      tr: zNumberRanged(opts),
      br: zNumberRanged(opts),
      bl: zNumberRanged(opts),
    }),

  /** Box shadow primitive: x/y/blur/spread numbers + a 6-digit hex color. */
  shadow: () =>
    z.object({
      x: z.number(),
      y: z.number(),
      blur: z.number().min(0),
      spread: z.number(),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    }),

  /** A (min, max) numeric pair, e.g. for "items shown" filters. */
  range: (opts: { min?: number; max?: number; step?: number } = {}) =>
    z.object({
      min: zNumberRanged(opts),
      max: zNumberRanged(opts),
    }),

  /** Width/height integers used as an aspect-ratio pair. */
  aspectRatio: () =>
    z.object({
      w: z.number().int().min(1),
      h: z.number().int().min(1),
    }),

  /** Per-breakpoint numeric value: mobile/tablet/desktop. */
  responsiveVariant: (opts: { min?: number; max?: number; step?: number } = {}) =>
    z.object({
      mobile: zNumberRanged(opts),
      tablet: zNumberRanged(opts),
      desktop: zNumberRanged(opts),
    }),

  // ---------------------------------------------------------------------------
  // Tier 4 — references. The `value:` is a string token name; the panel
  // renders a select populated dynamically from the current TweakMap.
  // ---------------------------------------------------------------------------

  /**
   * Pick a token name from `@theme` of the given prefix (`colors`, `text`,
   * `spacing`, `radius`). Source literal is just the token name (e.g.
   * `'primary'`); the consuming JSX dereferences it via `var(--<prefix>-<name>)`
   * or by composing a Tailwind class.
   */
  tokenRef: (tokenPrefix: 'colors' | 'text' | 'spacing' | 'radius') => {
    void tokenPrefix; // captured by the extractor from the source AST
    return z.string();
  },
};

function zNumberRanged(opts: { min?: number; max?: number; step?: number }) {
  let s = z.number();
  if (opts.min !== undefined) s = s.min(opts.min);
  if (opts.max !== undefined) s = s.max(opts.max);
  if (opts.step !== undefined) s = s.step(opts.step);
  return s;
}
