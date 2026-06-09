import { parse } from '@babel/parser';
import type { CallExpression, Expression, Node, ObjectExpression, ObjectProperty } from '@babel/types';
import type {
  AtomicTweakKind, CompoundTweakKind, SourceRange, TweakEntry, TweakFieldEntry, TweakKind, TweakMeta,
} from '../shared/types';

interface SchemaInfo { kind: TweakKind; meta?: TweakMeta }

// Compound spec: [numericFields, hexColorFields, acceptsOptsArg]. Canonical order = numeric ++ color.
type CompoundSpec = readonly [readonly string[], readonly string[], boolean];
const COMPOUND_SPECS: Record<CompoundTweakKind, CompoundSpec> = {
  edges:             [['top', 'right', 'bottom', 'left'],     [],        true ],
  cornerRadii:       [['tl', 'tr', 'br', 'bl'],               [],        true ],
  shadow:            [['x', 'y', 'blur', 'spread'],           ['color'], false],
  range:             [['min', 'max'],                         [],        true ],
  aspectRatio:       [['w', 'h'],                             [],        false],
  responsiveVariant: [['mobile', 'tablet', 'desktop'],        [],        true ],
};
const HEX6_RE = /^#[0-9a-fA-F]{6}$/;
const isCompoundKind = (k: TweakKind): k is CompoundTweakKind => k in COMPOUND_SPECS;
const compoundFieldOrder = (s: CompoundSpec) => [...s[0], ...s[1]];

function fail(filePath: string, node: Node | null | undefined, msg: string): never {
  const loc = node?.loc ? ` (line ${node.loc.start.line}, col ${node.loc.start.column + 1})` : '';
  throw new Error(`[tweakr] ${filePath}${loc}: ${msg}`);
}

function rangeOf(filePath: string, node: Node): SourceRange {
  if (!node.loc) {
    throw new Error(`[tweakr] ${filePath}: node missing loc`);
  }
  return {
    file: filePath,
    startLine: node.loc.start.line,
    startCol: node.loc.start.column + 1,
    endLine: node.loc.end.line,
    endCol: node.loc.end.column + 1,
  };
}

/** Walk a member-call chain back to the root identifier `z`. Returns the
 * ordered method calls (e.g. [{name:'enum', args:[...]}, {name:'min', ...}]). */
function unwindZodChain(
  filePath: string,
  expr: Expression,
): { method: string; args: Expression[]; node: CallExpression }[] {
  const calls: { method: string; args: Expression[]; node: CallExpression }[] = [];
  let cur: Expression = expr;
  while (cur.type === 'CallExpression') {
    const callee = cur.callee;
    if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') {
      fail(filePath, cur, 'unsupported schema expression (expected z.xxx() member chain)');
    }
    calls.unshift({
      method: callee.property.name,
      args: cur.arguments.filter((a): a is Expression => a.type !== 'SpreadElement' && a.type !== 'ArgumentPlaceholder'),
      node: cur,
    });
    cur = callee.object as Expression;
  }
  if (cur.type !== 'Identifier' || cur.name !== 'z') {
    fail(filePath, cur, 'schema must start with the `z` identifier');
  }
  return calls;
}

const ZT_PRESETS: Record<string, string[]> = {
  alignmentH: ['left', 'center', 'right', 'justify'],
  alignmentV: ['top', 'middle', 'bottom'],
  fontWeight: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
  easing: ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out'],
};
const ZT_UNITS = new Set(['rem', 'px', 'em', '%']);

function readZTOpts(filePath: string, obj: ObjectExpression, want: readonly string[]): Record<string, number | string> {
  const out: Record<string, number | string> = {};
  for (const sub of obj.properties) {
    if (sub.type !== 'ObjectProperty' || sub.key.type !== 'Identifier' || !want.includes(sub.key.name)) continue;
    const v = sub.value, k = sub.key.name;
    if (k === 'unit') {
      if (v.type !== 'StringLiteral' || !ZT_UNITS.has(v.value)) fail(filePath, sub, "unit must be 'rem'|'px'|'em'|'%'");
      out.unit = v.value;
    } else {
      if (v.type !== 'NumericLiteral') fail(filePath, sub, `${k}: must be a numeric literal`);
      out[k] = v.value;
    }
  }
  return out;
}

function classifyZTHelper(filePath: string, method: string, args: Expression[], node: CallExpression): SchemaInfo {
  if (method === 'string' || method === 'color' || method === 'boolean') return { kind: method };
  if (method === 'fontWeight' || method === 'easing') return { kind: method, meta: { options: [...ZT_PRESETS[method]] } };

  if (method === 'enum') {
    const arr = args[0];
    if (!arr || arr.type !== 'ArrayExpression') fail(filePath, node, 'zT.enum([...]) requires an array literal');
    const options: string[] = [];
    for (const el of arr.elements) {
      if (!el || el.type !== 'StringLiteral') fail(filePath, arr, 'zT.enum([...]) elements must be string literals');
      options.push(el.value);
    }
    return { kind: 'enum', meta: { options } };
  }

  if (method === 'number' || method === 'percentage' || method === 'textarea') {
    if (args[0] && args[0].type !== 'ObjectExpression') fail(filePath, node, `zT.${method}({...}) argument must be an object literal`);
    if (method === 'textarea') return { kind: 'textarea' };
    const meta = args[0] ? readZTOpts(filePath, args[0] as ObjectExpression, ['min', 'max', 'step']) : {};
    return { kind: method, meta: Object.keys(meta).length ? (meta as TweakMeta) : undefined };
  }

  if (method === 'alignment') {
    let axis: 'horizontal' | 'vertical' = 'horizontal';
    if (args[0]) {
      if (args[0].type !== 'StringLiteral' || (args[0].value !== 'horizontal' && args[0].value !== 'vertical')) {
        fail(filePath, node, "zT.alignment() arg must be 'horizontal' or 'vertical'");
      }
      axis = args[0].value;
    }
    return { kind: 'alignment', meta: { options: [...(axis === 'vertical' ? ZT_PRESETS.alignmentV : ZT_PRESETS.alignmentH)] } };
  }

  if (method === 'dimension') {
    if (!args[0] || args[0].type !== 'ObjectExpression') fail(filePath, node, 'zT.dimension({...}) requires an object literal with a unit');
    const opts = readZTOpts(filePath, args[0], ['min', 'max', 'step', 'unit']);
    if (typeof opts.unit !== 'string') fail(filePath, node, 'zT.dimension({...}) requires a `unit` property');
    return { kind: 'dimension', meta: opts as TweakMeta };
  }

  if (method === 'tokenRef') {
    const a = args[0];
    if (!a || a.type !== 'StringLiteral') fail(filePath, node, "zT.tokenRef('prefix') requires a string-literal argument");
    if (a.value !== 'colors' && a.value !== 'text' && a.value !== 'spacing' && a.value !== 'radius') {
      fail(filePath, a, "zT.tokenRef prefix must be 'colors' | 'text' | 'spacing' | 'radius'");
    }
    return { kind: 'tokenRef', meta: { tokenPrefix: a.value } };
  }

  if (isCompoundKind(method as TweakKind)) {
    const spec = COMPOUND_SPECS[method as CompoundTweakKind];
    const meta: TweakMeta = { fields: compoundFieldOrder(spec) };
    if (spec[2] && args[0]) {
      if (args[0].type !== 'ObjectExpression') fail(filePath, node, `zT.${method}({...}) argument must be an object literal`);
      Object.assign(meta, readZTOpts(filePath, args[0] as ObjectExpression, ['min', 'max', 'step']));
    } else if (!spec[2] && args[0]) {
      fail(filePath, node, `zT.${method}() takes no arguments`);
    }
    return { kind: method as CompoundTweakKind, meta };
  }

  return fail(filePath, node, `unsupported zT helper: zT.${method}()`);
}

function extractCompoundFields(filePath: string, valueExpr: Expression, kind: CompoundTweakKind): Record<string, TweakFieldEntry> {
  if (valueExpr.type !== 'ObjectExpression') fail(filePath, valueExpr, `zT.${kind}() value must be an object literal`);
  const obj = valueExpr as ObjectExpression;
  const [numFields, colorFields] = COMPOUND_SPECS[kind];
  const numSet = new Set(numFields), colorSet = new Set(colorFields);
  const found = new Map<string, Expression>();
  for (const sub of obj.properties) {
    if (sub.type !== 'ObjectProperty') fail(filePath, sub, `zT.${kind}() value must contain only key: literal entries`);
    const key = sub.key.type === 'Identifier' ? sub.key.name : sub.key.type === 'StringLiteral' ? sub.key.value : null;
    if (!key) fail(filePath, sub, `zT.${kind}() value: key must be an identifier or string literal`);
    if (numSet.has(key) || colorSet.has(key)) found.set(key, sub.value as Expression);
    else console.warn(`[tweakr] ${filePath}: zT.${kind}() value has extra field "${key}" — ignored`);
  }
  const out: Record<string, TweakFieldEntry> = {};
  for (const key of compoundFieldOrder(COMPOUND_SPECS[kind])) {
    const expr = found.get(key);
    if (!expr) fail(filePath, obj, `zT.${kind}() value missing required field "${key}"`);
    let value: string | number;
    if (numSet.has(key)) {
      if (expr.type !== 'NumericLiteral') fail(filePath, expr, `zT.${kind}() field "${key}" must be a numeric literal`);
      value = expr.value;
    } else {
      if (expr.type !== 'StringLiteral' || !HEX6_RE.test(expr.value)) fail(filePath, expr, `zT.${kind}() field "${key}" must be a 6-digit hex string literal`);
      value = expr.value;
    }
    out[key] = { currentValue: value, valueRange: rangeOf(filePath, expr) };
  }
  return out;
}

function classifySchema(filePath: string, expr: Expression): SchemaInfo {
  if (expr.type === 'CallExpression' && expr.callee.type === 'MemberExpression' && !expr.callee.computed &&
      expr.callee.object.type === 'Identifier' && expr.callee.object.name === 'zT' && expr.callee.property.type === 'Identifier') {
    const a = expr.arguments.filter((x): x is Expression => x.type !== 'SpreadElement' && x.type !== 'ArgumentPlaceholder');
    return classifyZTHelper(filePath, expr.callee.property.name, a, expr);
  }
  const chain = unwindZodChain(filePath, expr);
  if (chain.length === 0) fail(filePath, expr, 'empty schema chain');
  const head = chain[0];

  if (head.method === 'enum') {
    const arr = head.args[0];
    if (!arr || arr.type !== 'ArrayExpression') {
      fail(filePath, head.node, 'z.enum([...]) requires an array literal');
    }
    const options: string[] = [];
    for (const el of arr.elements) {
      if (!el || el.type !== 'StringLiteral') {
        fail(filePath, arr, 'z.enum([...]) elements must be string literals');
      }
      options.push(el.value);
    }
    return { kind: 'enum', meta: { options } };
  }

  if (head.method === 'number') {
    const meta: TweakEntry['meta'] = {};
    for (const call of chain.slice(1)) {
      if (call.method !== 'min' && call.method !== 'max' && call.method !== 'step') continue;
      const a = call.args[0];
      if (!a || a.type !== 'NumericLiteral') {
        fail(filePath, call.node, `.${call.method}() requires a numeric literal`);
      }
      meta[call.method] = a.value;
    }
    return { kind: 'number', meta: Object.keys(meta).length ? meta : undefined };
  }

  if (head.method === 'string') {
    for (const call of chain.slice(1)) {
      if (call.method === 'regex') {
        const a = call.args[0];
        if (!a || a.type !== 'RegExpLiteral') {
          fail(filePath, call.node, '.regex() requires a regex literal');
        }
        if (a.pattern === '^#[0-9a-fA-F]{6}$') {
          return { kind: 'color' };
        }
      }
    }
    return { kind: 'string' };
  }

  if (head.method === 'boolean') return { kind: 'boolean' };

  return fail(filePath, head.node, `unsupported zod root method: z.${head.method}()`);
}

function literalValue(filePath: string, node: Expression): string | number | boolean {
  if (node.type === 'StringLiteral') return node.value;
  if (node.type === 'NumericLiteral') return node.value;
  if (node.type === 'BooleanLiteral') return node.value;
  return fail(filePath, node, 'tweak `value:` must be a string, number, or boolean literal');
}

function findDefineTweaksCall(ast: ReturnType<typeof parse>): CallExpression | null {
  for (const stmt of ast.program.body) {
    if (stmt.type !== 'ExportNamedDeclaration' || !stmt.declaration) continue;
    if (stmt.declaration.type !== 'VariableDeclaration') continue;
    for (const decl of stmt.declaration.declarations) {
      if (decl.id.type !== 'Identifier' || decl.id.name !== 'tweaks') continue;
      const init = decl.init;
      if (!init || init.type !== 'CallExpression') continue;
      if (init.callee.type !== 'Identifier' || init.callee.name !== 'defineTweaks') continue;
      return init;
    }
  }
  return null;
}

export function extractComponent(filePath: string, src: string): TweakEntry[] {
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  const call = findDefineTweaksCall(ast);
  if (!call) return [];

  const [ownerArg, controlsArg] = call.arguments;
  if (!ownerArg || ownerArg.type !== 'StringLiteral') {
    fail(filePath, call, 'defineTweaks first argument must be a string literal owner name');
  }
  if (!controlsArg || controlsArg.type !== 'ObjectExpression') {
    fail(filePath, call, 'defineTweaks second argument must be an object literal');
  }
  const owner = ownerArg.value;
  const controls = controlsArg as ObjectExpression;

  const entries: TweakEntry[] = [];
  for (const prop of controls.properties) {
    if (prop.type !== 'ObjectProperty') fail(filePath, prop, 'unexpected non-property in controls object');
    const p = prop as ObjectProperty;
    const name = p.key.type === 'Identifier' ? p.key.name : p.key.type === 'StringLiteral' ? p.key.value : null;
    if (!name) fail(filePath, p, 'control key must be an identifier or string literal');
    if (p.value.type !== 'ObjectExpression') fail(filePath, p, `control "${name}" must be an object literal`);

    let schemaExpr: Expression | null = null;
    let valueExpr: Expression | null = null;
    for (const sub of p.value.properties) {
      if (sub.type !== 'ObjectProperty' || sub.key.type !== 'Identifier') continue;
      if (sub.key.name === 'schema') schemaExpr = sub.value as Expression;
      else if (sub.key.name === 'value') valueExpr = sub.value as Expression;
    }
    if (!schemaExpr) fail(filePath, p, `control "${name}" missing schema:`);
    if (!valueExpr) fail(filePath, p, `control "${name}" missing value:`);

    const { kind, meta } = classifySchema(filePath, schemaExpr);
    const id = `component:${owner}:${name}`;
    if (isCompoundKind(kind)) {
      const fields = extractCompoundFields(filePath, valueExpr, kind);
      entries.push({ id, scope: 'component', owner, name: name!, kind, meta, fields });
    } else {
      const currentValue = literalValue(filePath, valueExpr);
      entries.push({
        id,
        scope: 'component',
        owner,
        name: name!,
        kind: kind as AtomicTweakKind,
        meta,
        currentValue,
        valueRange: rangeOf(filePath, valueExpr),
      });
    }
  }
  return entries;
}
