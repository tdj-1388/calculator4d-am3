import { collectUserFunctions, compileScalar, derivative, parseRow, type Node } from '@core/expr';
import type { CriticalFns, Scalar2 } from '@core/geometry';

export function parseNode(src: string): Node {
  const r = parseRow(src, { functions: collectUserFunctions([src]) });
  if (!r.ok) throw new Error(`${src}: ${r.error.message}`);
  return r.value.clauses[0] as Node;
}

/** Compile an expression in x,y into a plain (x,y) => number. */
export function fn2(src: string | Node): Scalar2 {
  const node = typeof src === 'string' ? parseNode(src) : src;
  const r = compileScalar(node, { vars: ['x', 'y'], params: [] });
  if (!r.ok) throw new Error(r.error.message);
  const f = r.value;
  const v = [0, 0];
  return (x, y) => {
    v[0] = x;
    v[1] = y;
    return f(v, []);
  };
}

export function d(node: Node, v: string): Node {
  const r = derivative(node, v);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
}

/** f, gradient and Hessian of `expr` (symbolic, from core/expr). */
export function criticalFns(expr: string): CriticalFns {
  const n = parseNode(expr);
  const fx = d(n, 'x');
  const fy = d(n, 'y');
  return {
    f: fn2(n),
    fx: fn2(fx),
    fy: fn2(fy),
    fxx: fn2(d(fx, 'x')),
    fxy: fn2(d(fx, 'y')),
    fyy: fn2(d(fy, 'y')),
  };
}

/** Shoelace area of a closed polyline (interleaved xy). */
export function shoelace(p: Float64Array): number {
  let a = 0;
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    a +=
      (p[2 * i] as number) * (p[2 * j + 1] as number) -
      (p[2 * j] as number) * (p[2 * i + 1] as number);
  }
  return a / 2;
}
