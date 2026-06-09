import { readFileSync, writeFileSync } from 'node:fs';
import type { AtomicTweakEntry, SourceRange, TweakEntry } from '../shared/types';
import { isAtomicEntry, isCompoundEntry } from '../shared/types';

/**
 * Surgical source-file range replacement for a single tweak entry.
 *
 * - When `subKey` is **undefined**: `entry` must be atomic. Uses
 *   `entry.valueRange` + kind-aware serialization.
 * - When `subKey` is **defined**: `entry` must be compound. Uses
 *   `entry.fields[subKey].valueRange`. The field is serialized kind-agnostically:
 *   number → bare, boolean → literal, string → preserve detected quote style.
 *
 * No HMR triggering — Vite's watcher picks up the file change.
 * No AI calls. Deterministic only.
 */
export function writeTweak(
  entry: TweakEntry,
  newValue: string | number | boolean,
  subKey?: string,
): void {
  if (subKey === undefined) {
    if (!isAtomicEntry(entry)) {
      throw new Error(`entry ${entry.id} is compound; subKey is required to write a sub-field`);
    }
    spliceRange(entry.valueRange, (q) => serializeAtomic(entry, newValue, q));
    return;
  }
  if (!isCompoundEntry(entry)) {
    throw new Error(`entry ${entry.id} is atomic; subKey "${subKey}" is not applicable`);
  }
  const field = entry.fields[subKey];
  if (!field) throw new Error(`unknown subKey "${subKey}" on entry ${entry.id}`);
  spliceRange(field.valueRange, (q) => serializeKindAgnostic(newValue, q));
}

/**
 * Read `range`, detect the existing quote style from the first char of the
 * range, call `produce(quote)` for the replacement, splice, and write back.
 */
function spliceRange(
  range: SourceRange,
  produce: (quote: "'" | '"' | null) => string,
): void {
  const { file, startLine, startCol, endLine, endCol } = range;
  const src = readFileSync(file, 'utf8');
  const { startOffset, endOffset } = computeOffsets(src, startLine, startCol, endLine, endCol);

  const firstChar = src.charAt(startOffset);
  const quote: "'" | '"' | null = firstChar === '"' ? '"' : firstChar === "'" ? "'" : null;

  const serialized = produce(quote);
  writeFileSync(file, src.slice(0, startOffset) + serialized + src.slice(endOffset), 'utf8');
}

function serializeAtomic(
  entry: AtomicTweakEntry,
  newValue: string | number | boolean,
  quote: "'" | '"' | null,
): string {
  const { kind } = entry;
  switch (kind) {
    case 'enum':
    case 'string':
    case 'color':
    case 'textarea':
    case 'alignment':
    case 'fontWeight':
    case 'easing':
    case 'tokenRef': {
      if (typeof newValue !== 'string') throw new Error(`invalid value for kind ${kind}`);
      return quote ? quoteString(newValue, quote) : newValue;
    }
    case 'number':
    case 'percentage': {
      if (typeof newValue !== 'number' || !Number.isFinite(newValue)) {
        throw new Error(`invalid value for kind ${kind}`);
      }
      return String(newValue);
    }
    case 'boolean': {
      if (typeof newValue !== 'boolean') throw new Error(`invalid value for kind ${kind}`);
      return newValue ? 'true' : 'false';
    }
    case 'dimension': {
      if (typeof newValue !== 'number' || !Number.isFinite(newValue)) {
        throw new Error(`invalid value for kind dimension: expected finite number`);
      }
      // CSS tokens carry the unit in source (e.g. `1.5rem`); component-level
      // dimensions store just the number — the JSX adds the unit.
      const isCssFile = entry.valueRange.file.endsWith('.css');
      if (isCssFile) {
        const unit = entry.meta?.unit;
        if (!unit) throw new Error(`dimension tweak ${entry.id} is missing meta.unit`);
        return `${newValue}${unit}`;
      }
      return String(newValue);
    }
    default: {
      throw new Error(`invalid value for kind ${String(kind)}`);
    }
  }
}

/**
 * Kind-agnostic serialization for compound sub-fields:
 *   number → bare, boolean → literal, string → preserve quote style.
 */
function serializeKindAgnostic(
  newValue: string | number | boolean,
  quote: "'" | '"' | null,
): string {
  if (typeof newValue === 'number') {
    if (!Number.isFinite(newValue)) throw new Error('invalid value: number must be finite');
    return String(newValue);
  }
  if (typeof newValue === 'boolean') return newValue ? 'true' : 'false';
  return quote ? quoteString(newValue, quote) : newValue;
}

/**
 * Emit a quoted JS string literal in the given quote style, escaping
 * backslashes, the chosen quote char, and control characters.
 */
function quoteString(value: string, quote: "'" | '"'): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value.charCodeAt(i);
    const c = value[i];
    if (c === '\\') out += '\\\\';
    else if (c === quote) out += '\\' + quote;
    else if (c === '\n') out += '\\n';
    else if (c === '\r') out += '\\r';
    else if (c === '\t') out += '\\t';
    else if (ch < 0x20) out += '\\x' + ch.toString(16).padStart(2, '0');
    else out += c;
  }
  return quote + out + quote;
}

/**
 * Convert a 1-indexed (line, col) range with inclusive start / exclusive end
 * into byte offsets into `src`.
 */
function computeOffsets(
  src: string,
  startLine: number,
  startCol: number,
  endLine: number,
  endCol: number,
): { startOffset: number; endOffset: number } {
  const lineStarts: number[] = [0];
  for (let i = 0; i < src.length; i++) {
    if (src.charCodeAt(i) === 10 /* \n */) lineStarts.push(i + 1);
  }
  lineStarts.push(src.length + 1); // sentinel for EOF-positioned ranges.

  const at = (line: number, col: number): number => {
    if (line < 1 || line > lineStarts.length) throw new Error(`invalid line ${line}`);
    if (col < 1) throw new Error(`invalid col ${col}`);
    const off = lineStarts[line - 1] + (col - 1);
    if (off > src.length) throw new Error(`offset ${off} past EOF ${src.length}`);
    return off;
  };

  const startOffset = at(startLine, startCol);
  const endOffset = at(endLine, endCol);
  if (endOffset < startOffset) throw new Error('invalid range: end before start');
  return { startOffset, endOffset };
}
