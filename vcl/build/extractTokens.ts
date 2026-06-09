import type { DimensionUnit, SourceRange, TweakEntry } from '../shared/types';

// Prefixes scanned as dimensional tokens. Easy to extend later.
const DIMENSION_PREFIXES = ['text', 'spacing', 'radius'] as const;
type DimPrefix = (typeof DIMENSION_PREFIXES)[number];

// Per-prefix slider defaults. Tuned to be "useful out of the box".
const DIMENSION_DEFAULTS: Record<DimPrefix, { min: number; max: number; step: number }> = {
  text: { min: 0, max: 64, step: 0.125 },
  spacing: { min: 0, max: 96, step: 1 },
  radius: { min: 0, max: 48, step: 1 },
};

const DIM_VALUE_RE = /^(-?\d+(?:\.\d+)?)(rem|px|em|%)$/;

/**
 * Extract design tokens from a Tailwind v4 stylesheet by locating the
 * `@theme { ... }` block and the named token's value literal inside it.
 *
 * Bounded scan — no full CSS parser. We:
 *  1. Find the `@theme {` opening and its matching closing `}` (no nested
 *     blocks in @theme by spec).
 *  2. Inside, find `--<token-name>: <value>;`.
 *  3. Record the exact byte range of the value literal (trimmed of leading
 *     whitespace; trailing semicolon excluded).
 *
 * For Step 0 we only track `--color-primary`. Add more entries to TOKENS
 * to expose them.
 */

function findThemeBlock(src: string): { start: number; end: number } | null {
  const m = /@theme\s*\{/m.exec(src);
  if (!m) return null;
  const start = m.index + m[0].length;
  let depth = 1;
  for (let i = start; i < src.length; i++) {
    const c = src.charCodeAt(i);
    if (c === 123 /* { */) depth++;
    else if (c === 125 /* } */) {
      depth--;
      if (depth === 0) return { start, end: i };
    }
  }
  return null;
}

function offsetToLineCol(src: string, offset: number): { line: number; col: number } {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < offset; i++) {
    if (src.charCodeAt(i) === 10 /* \n */) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, col: offset - lineStart + 1 };
}

function rangeOf(file: string, src: string, start: number, end: number): SourceRange {
  const s = offsetToLineCol(src, start);
  const e = offsetToLineCol(src, end);
  return { file, startLine: s.line, startCol: s.col, endLine: e.line, endCol: e.col };
}

export function extractTokens(filePath: string, src: string): TweakEntry[] {
  const block = findThemeBlock(src);
  if (!block) return [];

  const body = src.slice(block.start, block.end);
  const out: TweakEntry[] = [];

  // Scan ALL `--<name>: <value>;` declarations in the @theme block.
  // We surface --color-* as colors and DIMENSION_PREFIXES as dimensions.
  // Other prefixes are skipped.
  const decl = /(^|;|\n)([ \t]*)(--[a-zA-Z0-9-]+)([ \t]*:[ \t]*)([^;\n}]+)/g;
  let m: RegExpExecArray | null;
  while ((m = decl.exec(body)) !== null) {
    const cssVar = m[3];
    const valueStartInBody = m.index + m[1].length + m[2].length + m[3].length + m[4].length;
    const trimmed = m[5].replace(/\s+$/, '');
    const valueEndInBody = valueStartInBody + trimmed.length;
    const range = rangeOf(
      filePath,
      src,
      block.start + valueStartInBody,
      block.start + valueEndInBody,
    );

    if (cssVar.startsWith('--color-')) {
      const name = cssVar.slice('--color-'.length);
      if (!name) continue;
      out.push({
        id: `token:colors.${name}`,
        scope: 'token',
        owner: 'colors',
        name,
        kind: 'color',
        meta: undefined,
        currentValue: trimmed,
        valueRange: range,
      });
      continue;
    }

    const dim = matchDimensionVar(cssVar, trimmed);
    if (dim) {
      const defaults = DIMENSION_DEFAULTS[dim.prefix];
      out.push({
        id: `token:${dim.prefix}.${dim.name}`,
        scope: 'token',
        owner: dim.prefix,
        name: dim.name,
        kind: 'dimension',
        meta: {
          min: defaults.min,
          max: defaults.max,
          step: defaults.step,
          unit: dim.unit,
        },
        currentValue: dim.numeric,
        valueRange: range,
      });
    }
  }

  return out;
}

function matchDimensionVar(
  cssVar: string,
  trimmed: string,
): { prefix: DimPrefix; name: string; numeric: number; unit: DimensionUnit } | null {
  for (const prefix of DIMENSION_PREFIXES) {
    const head = `--${prefix}-`;
    if (!cssVar.startsWith(head)) continue;
    const name = cssVar.slice(head.length);
    if (!name) return null;
    const vm = DIM_VALUE_RE.exec(trimmed);
    if (!vm) return null;
    const numeric = Number(vm[1]);
    if (!Number.isFinite(numeric)) return null;
    return { prefix, name, numeric, unit: vm[2] as DimensionUnit };
  }
  return null;
}
