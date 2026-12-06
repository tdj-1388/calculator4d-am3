import type { Node, ParseError, Result } from './ast';
import { add, call, constFold, div, mul, neg, num, pow, sub } from './build';
import { dependsOn } from './freevars';

class DeriveError extends Error {
  constructor(
    message: string,
    public node: Node,
  ) {
    super(message);
  }
}

const sq = (a: Node): Node => pow(a, num(2));

/** d/d(v) of a node, with light algebraic simplification. User functions must be inlined first. */
function d(n: Node, v: string): Node {
  if (!dependsOn(n, v)) return num(0);
  switch (n.type) {
    case 'Num':
      return num(0);
    case 'Sym':
      return num(n.name === v ? 1 : 0);
    case 'UnOp':
      return neg(d(n.arg, v));
    case 'BinOp': {
      const { left: a, right: b } = n;
      switch (n.op) {
        case '+':
          return add(d(a, v), d(b, v));
        case '-':
          return sub(d(a, v), d(b, v));
        case '*':
          return add(mul(d(a, v), b), mul(a, d(b, v)));
        case '/':
          return div(sub(mul(d(a, v), b), mul(a, d(b, v))), sq(b));
        case '^': {
          if (!dependsOn(b, v)) {
            // power rule: n u^(n-1) u'
            const k = constFold(b);
            const exp = k !== undefined ? num(k - 1) : sub(b, num(1));
            return mul(mul(b, pow(a, exp)), d(a, v));
          }
          if (!dependsOn(a, v)) {
            // a^w: a^w ln(a) w'
            return mul(mul(n, call('ln', a)), d(b, v));
          }
          // u^w: u^w (w' ln u + w u'/u)
          return mul(n, add(mul(d(b, v), call('ln', a)), div(mul(b, d(a, v)), a)));
        }
      }
      break;
    }
    case 'Call': {
      const u = n.args[0] as Node;
      const du = d(u, v);
      const chain = (outer: Node) => mul(outer, du);
      switch (n.fn) {
        case 'sin':
          return chain(call('cos', u));
        case 'cos':
          return chain(neg(call('sin', u)));
        case 'tan':
          return chain(add(num(1), sq(call('tan', u))));
        case 'cot':
          return chain(neg(add(num(1), sq(call('cot', u)))));
        case 'sec':
          return chain(mul(call('sec', u), call('tan', u)));
        case 'csc':
          return chain(neg(mul(call('csc', u), call('cot', u))));
        case 'sinh':
          return chain(call('cosh', u));
        case 'cosh':
          return chain(call('sinh', u));
        case 'tanh':
          return chain(sub(num(1), sq(call('tanh', u))));
        case 'asin':
        case 'arcsin':
          return chain(div(num(1), call('sqrt', sub(num(1), sq(u)))));
        case 'acos':
        case 'arccos':
          return chain(neg(div(num(1), call('sqrt', sub(num(1), sq(u))))));
        case 'atan':
        case 'arctan':
          return chain(div(num(1), add(num(1), sq(u))));
        case 'exp':
          return chain(n);
        case 'ln':
        case 'log':
          return div(du, u);
        case 'sqrt':
          return div(du, mul(num(2), n));
        case 'cbrt':
          return div(du, mul(num(3), sq(n)));
        case 'abs':
          return chain(call('sign', u));
        case 'sign':
          return num(0);
        case 'atan2': {
          // atan2(y, x): (x y' - y x') / (x^2 + y^2)
          const y = n.args[0] as Node;
          const x = n.args[1] as Node;
          return div(sub(mul(x, d(y, v)), mul(y, d(x, v))), add(sq(x), sq(y)));
        }
        default:
          throw new DeriveError(`Derivata non disponibile per «${n.fn}»`, n);
      }
    }
    default:
      throw new DeriveError('Derivata non definita per questo tipo di espressione', n);
  }
  throw new DeriveError('Derivata non definita', n);
}

function guard<T>(f: () => T): Result<T> {
  try {
    return { ok: true, value: f() };
  } catch (e) {
    if (e instanceof DeriveError) {
      const error: ParseError = { message: e.message, span: e.node.span };
      return { ok: false, error };
    }
    throw e;
  }
}

/** Symbolic derivative ∂node/∂v. */
export function derivative(node: Node, v: string): Result<Node> {
  return guard(() => d(node, v));
}

/** Gradient [∂f/∂v1, …] for a scalar field. */
export function gradient(node: Node, vars: readonly string[]): Result<Node[]> {
  return guard(() => vars.map((v) => d(node, v)));
}

/** Jacobian matrix, row i = gradient of component i. */
export function jacobian(components: readonly Node[], vars: readonly string[]): Result<Node[][]> {
  return guard(() => components.map((c) => vars.map((v) => d(c, v))));
}
