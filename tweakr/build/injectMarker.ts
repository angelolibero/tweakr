import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';
import _generate from '@babel/generator';
import * as t from '@babel/types';
import type { NodePath } from '@babel/traverse';
import type {
  ArrowFunctionExpression,
  FunctionDeclaration,
  FunctionExpression,
  JSXElement,
  ReturnStatement,
} from '@babel/types';

// `@babel/traverse` and `@babel/generator` ship as CJS. With `esModuleInterop`
// the default-import syntax type-checks, but Node's ESM loader returns the CJS
// namespace object — so unwrap `.default` defensively at runtime.
const traverse = ((_traverse as unknown as { default?: typeof _traverse }).default ?? _traverse) as typeof _traverse;
const generate = ((_generate as unknown as { default?: typeof _generate }).default ?? _generate) as typeof _generate;

const MARKER_ATTR = 'data-tweakr-owner';
type ComponentFn = FunctionDeclaration | FunctionExpression | ArrowFunctionExpression;

/** Owner string from `export const tweaks = defineTweaks('Name', ...)`. Same
 *  recognition shape as `findDefineTweaksCall` in extractComponent.ts. */
function findOwnerName(ast: ReturnType<typeof parse>): string | null {
  for (const stmt of ast.program.body) {
    if (stmt.type !== 'ExportNamedDeclaration' || stmt.declaration?.type !== 'VariableDeclaration') continue;
    for (const decl of stmt.declaration.declarations) {
      if (decl.id.type !== 'Identifier' || decl.id.name !== 'tweaks') continue;
      const init = decl.init;
      if (!init || init.type !== 'CallExpression') continue;
      if (init.callee.type !== 'Identifier' || init.callee.name !== 'defineTweaks') continue;
      const ownerArg = init.arguments[0];
      if (!ownerArg || ownerArg.type !== 'StringLiteral') return null;
      return ownerArg.value;
    }
  }
  return null;
}

/** Lightweight subtree walker. Returning `true` from `visit` stops the walk.
 *  We hand-roll this instead of `@babel/traverse` because traverse refuses to
 *  operate on non-Program nodes without scope/parentPath, and we don't need
 *  any scope machinery for these queries. */
function walk(node: t.Node, visit: (n: t.Node) => boolean | void): boolean {
  if (visit(node) === true) return true;
  const keys = (t.VISITOR_KEYS as Record<string, readonly string[]>)[node.type] ?? [];
  for (const key of keys) {
    const child = (node as unknown as Record<string, unknown>)[key];
    if (!child) continue;
    if (Array.isArray(child)) {
      for (const c of child) if (c && typeof (c as t.Node).type === 'string' && walk(c as t.Node, visit)) return true;
    } else if (typeof (child as t.Node).type === 'string') {
      if (walk(child as t.Node, visit)) return true;
    }
  }
  return false;
}

/** True if any descendant of `node` is a `tweaks.values` member access. */
function referencesTweaksValues(node: t.Node): boolean {
  let found = false;
  walk(node, (n) => {
    if (
      n.type === 'MemberExpression' && !n.computed &&
      n.object.type === 'Identifier' && n.object.name === 'tweaks' &&
      n.property.type === 'Identifier' && n.property.name === 'values'
    ) { found = true; return true; }
  });
  return found;
}

/** First top-level function (declaration OR const-bound arrow/fn-expr) whose
 *  body references `tweaks.values`. Be lenient about the function name. */
function findComponentFn(ast: ReturnType<typeof parse>): ComponentFn | null {
  for (const stmt of ast.program.body) {
    // `[export] function Name() { ... }`
    const fnDecl =
      stmt.type === 'FunctionDeclaration' ? stmt :
      stmt.type === 'ExportNamedDeclaration' && stmt.declaration?.type === 'FunctionDeclaration' ? stmt.declaration :
      null;
    if (fnDecl) {
      if (referencesTweaksValues(fnDecl.body)) return fnDecl;
      continue;
    }
    // `[export] const Name = () => { ... }`
    const varDecl =
      stmt.type === 'VariableDeclaration' ? stmt :
      stmt.type === 'ExportNamedDeclaration' && stmt.declaration?.type === 'VariableDeclaration' ? stmt.declaration :
      null;
    if (!varDecl) continue;
    for (const d of varDecl.declarations) {
      const init = d.init;
      if (!init) continue;
      if (init.type !== 'ArrowFunctionExpression' && init.type !== 'FunctionExpression') continue;
      if (referencesTweaksValues(init.body)) return init;
    }
  }
  return null;
}

/** Append `data-tweakr-owner="owner"` to the JSXElement's opening attributes —
 *  but only if no attribute by that name is already present (idempotency). */
function addMarkerAttribute(el: JSXElement, owner: string): boolean {
  const exists = el.openingElement.attributes.some(
    (a) => a.type === 'JSXAttribute' && a.name.type === 'JSXIdentifier' && a.name.name === MARKER_ATTR,
  );
  if (exists) return false;
  el.openingElement.attributes.push(t.jsxAttribute(t.jsxIdentifier(MARKER_ATTR), t.stringLiteral(owner)));
  return true;
}

/** Mark the appropriate root JSXElement(s) per the spec's rules:
 *  - JSXElement       → mark it.
 *  - JSXFragment      → mark the FIRST JSXElement child (skip text/expr children).
 *  - ConditionalExpr  → recurse into BOTH branches independently.
 *  - ParenthesizedExpr→ unwrap.
 *  - anything else    → skip. */
function markRoot(expr: t.Node, owner: string): boolean {
  if (expr.type === 'JSXElement') return addMarkerAttribute(expr, owner);
  if (expr.type === 'JSXFragment') {
    for (const child of expr.children) if (child.type === 'JSXElement') return markRoot(child, owner);
    return false;
  }
  if (expr.type === 'ConditionalExpression') {
    const a = markRoot(expr.consequent, owner);
    const b = markRoot(expr.alternate, owner);
    return a || b;
  }
  if ((expr as { type: string }).type === 'ParenthesizedExpression') {
    // Babel only emits this with `createParenthesizedExpressions: true`; cover defensively.
    return markRoot((expr as unknown as { expression: t.Node }).expression, owner);
  }
  return false;
}

export function injectOwnerMarker(filePath: string, src: string): string | null {
  // Cheap pre-check: anything without `defineTweaks(` can't be a tweak owner.
  if (!src.includes('defineTweaks(')) return null;

  try {
    const ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
    const owner = findOwnerName(ast);
    if (!owner) return null;
    const fn = findComponentFn(ast);
    if (!fn) return null;

    // Find the first ReturnStatement (source order) inside `fn` whose argument
    // is JSX-shaped. Arrow functions with a concise body have no Return —
    // the body itself IS the implicit return.
    let returnArg: t.Expression | null = null;
    if (fn.body.type === 'BlockStatement') {
      // Traverse the whole Program (Babel requires that), but only react to
      // returns whose function-parent is exactly our `fn`.
      traverse(ast, {
        ReturnStatement(path: NodePath<ReturnStatement>) {
          if (path.getFunctionParent()?.node !== fn) return;
          if (!path.node.argument) return;
          returnArg = path.node.argument;
          path.stop();
        },
      });
    } else {
      returnArg = fn.body;
    }

    if (!returnArg) return null;
    if (!markRoot(returnArg, owner)) return null;

    const out = generate(ast, { retainLines: true, jsescOption: { minimal: true } }, src);
    return out.code;
  } catch (err) {
    // A bad component file must not crash the dev server.
    // eslint-disable-next-line no-console
    console.warn(`[tweakr] injectOwnerMarker: skipped ${filePath}:`, err);
    return null;
  }
}
