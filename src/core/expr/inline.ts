import type { Node } from './ast';

export interface FnDef {
  params: readonly string[];
  body: Node;
  /** Defined as `g=expr` (no call syntax): a bare symbol `g` expands to `body`. */
  asSymbol?: boolean;
}

/** Replaces symbols by nodes (no capture issues: function bodies only use their own params). */
export function substitute(n: Node, map: ReadonlyMap<string, Node>): Node {
  switch (n.type) {
    case 'Sym':
      return map.get(n.name) ?? n;
    case 'Call':
      return { ...n, args: n.args.map((a) => substitute(a, map)) };
    case 'BinOp':
      return { ...n, left: substitute(n.left, map), right: substitute(n.right, map) };
    case 'UnOp':
      return { ...n, arg: substitute(n.arg, map) };
    case 'Tuple':
    case 'System':
      return { ...n, items: n.items.map((a) => substitute(a, map)) };
    case 'Relation':
      return { ...n, operands: n.operands.map((a) => substitute(a, map)) };
    default:
      return n;
  }
}

export class InlineError extends Error {}

/** Expands calls to user-defined functions (body with params replaced by the actual arguments). */
export function inlineCalls(n: Node, defs: ReadonlyMap<string, FnDef>, depth = 0): Node {
  if (depth > 32) throw new InlineError('Definizione di funzione ricorsiva o troppo annidata');
  const go = (m: Node): Node => inlineCalls(m, defs, depth);
  switch (n.type) {
    case 'Sym': {
      const def = defs.get(n.name);
      return def?.asSymbol ? inlineCalls(def.body, defs, depth + 1) : n;
    }
    case 'Call': {
      const args = n.args.map(go);
      const def = defs.get(n.fn);
      if (!def) return { ...n, args };
      if (def.params.length !== args.length) {
        throw new InlineError(
          `La funzione «${n.fn}» richiede ${def.params.length} argomenti, ne ha ${args.length}`,
        );
      }
      const map = new Map(def.params.map((p, i) => [p, args[i] as Node]));
      return inlineCalls(substitute(def.body, map), defs, depth + 1);
    }
    case 'BinOp':
      return { ...n, left: go(n.left), right: go(n.right) };
    case 'UnOp':
      return { ...n, arg: go(n.arg) };
    case 'Tuple':
    case 'System':
      return { ...n, items: n.items.map(go) };
    case 'Relation':
      return { ...n, operands: n.operands.map(go) };
    default:
      return n;
  }
}
