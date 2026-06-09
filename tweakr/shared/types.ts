export type TweakScope = 'component' | 'token' | 'content';

/**
 * Atomic kinds — `value:` is a single literal node, mapped to one `valueRange`.
 */
export type AtomicTweakKind =
  | 'enum'
  | 'number'
  | 'string'
  | 'color'
  | 'boolean'
  | 'dimension'
  | 'textarea'
  | 'percentage'
  | 'alignment'
  | 'fontWeight'
  | 'easing'
  | 'tokenRef';

/**
 * Compound kinds — `value:` is an object literal with N primitive fields;
 * each field has its own `valueRange` in `fields[key]`.
 */
export type CompoundTweakKind =
  | 'edges'
  | 'cornerRadii'
  | 'shadow'
  | 'range'
  | 'aspectRatio'
  | 'responsiveVariant';

export type TweakKind = AtomicTweakKind | CompoundTweakKind;

export type DimensionUnit = 'rem' | 'px' | 'em' | '%';

export interface SourceRange {
  file: string;
  startLine: number;
  startCol: number;
  endLine: number;
  endCol: number;
}

export interface TweakMeta {
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  unit?: DimensionUnit;
  /** For tokenRef: which @theme prefix to filter (e.g. 'colors'). */
  tokenPrefix?: string;
  /** For compound kinds: the canonical field order, panel renders in this order. */
  fields?: string[];
}

interface BaseTweakEntry {
  id: string;
  scope: TweakScope;
  owner: string;
  name: string;
  meta?: TweakMeta;
}

export interface AtomicTweakEntry extends BaseTweakEntry {
  kind: AtomicTweakKind;
  currentValue: string | number | boolean;
  valueRange: SourceRange;
}

export interface TweakFieldEntry {
  currentValue: string | number | boolean;
  valueRange: SourceRange;
  /** Optional per-field metadata (e.g. unit for a shadow's color vs numbers). */
  meta?: TweakMeta;
}

export interface CompoundTweakEntry extends BaseTweakEntry {
  kind: CompoundTweakKind;
  fields: Record<string, TweakFieldEntry>;
}

export type TweakEntry = AtomicTweakEntry | CompoundTweakEntry;

export function isCompoundEntry(e: TweakEntry): e is CompoundTweakEntry {
  return (e as CompoundTweakEntry).fields !== undefined;
}

export function isAtomicEntry(e: TweakEntry): e is AtomicTweakEntry {
  return (e as AtomicTweakEntry).valueRange !== undefined;
}

export interface TweakMap {
  version: 1;
  generatedAt: string;
  entries: TweakEntry[];
}

export interface EditMessage {
  type: 'edit';
  id: string;
  /** Only set for compound kinds; identifies which sub-field to write. */
  subKey?: string;
  newValue: string | number | boolean;
}

export interface TweakMapMessage {
  type: 'tweakMap';
  map: TweakMap;
}

export interface ErrorMessage {
  type: 'error';
  message: string;
  id?: string;
}

export type ServerMessage = TweakMapMessage | ErrorMessage;
export type ClientMessage = EditMessage;
