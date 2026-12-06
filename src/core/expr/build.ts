import type { BinOpKind, Node } from './ast';

/** Node constructors with algebraic simplification (0/1 identities, constant folding). */
const S = [0, 0] as const;

export const num = (value: number): Node => ({ type: 'Num', value, span: S });
export const sym = (name: string): Node => ({ type: 'Sym', name, span: S });
export const isNum = (n: Node): n is Extract<Node, { type: 'Num' }> => n.type === 'Num';
const isVal = (n: Node, v: number): boolean => n.type === 'Num' && n.value === v;

export function neg(a: Node): Node {
  if (isNum(a)) return num(-a.value);
  if (a.type === 'UnOp') return a.arg;
  return { type: 'UnOp', op: '-', arg: a, span: S };
}
export function add(a: Node, b: Node): Node {
  if (isVal(a, 0)) return b;
  if (isVal(b, 0)) return a;
  if (isNum(a) && isNum(b)) return num(a.value + b.value);
  return bin('+', a, b);
}
export function sub(a: Node, b: Node): Node {
  if (isVal(b, 0)) return a;
  if (isVal(a, 0)) return neg(b);
  if (isNum(a) && isNum(b)) return num(a.value - b.value);
  return bin('-', a, b);
}
export function mul(a: Node, b: Node): Node {
  if (isVal(a, 0) || isVal(b, 0)) return num(0);
  if (isVal(a, 1)) return b;
  if (isVal(b, 1)) return a;
  if (isVal(a, -1)) return neg(b);
  if (isVal(b, -1)) return neg(a);
  if (isNum(a) && isNum(b)) return num(a.value * b.value);
  return bin('*', a, b);
}
export function div(a: Node, b: Node): Node {
  if (isVal(a, 0)) return num(0);
  if (isVal(b, 1)) return a;
  return bin('/', a, b);
}
export function pow(a: Node, b: Node): Node {
  if (isVal(b, 0)) return num(1);
  if (isVal(b, 1)) return a;
  return bin('^', a, b);
}
export const call = (fn: string, ...args: Node[]): Node => ({ type: 'Call', fn, args, span: S });

function bin(op: BinOpKind, left: Node, right: Node): Node {
  return { type: 'BinOp', op, left, right, span: S };
}

/** Value of a closed constant expression (numbers, pi, e, + - * / ^), else undefined. */
export function constFold(n: Node): number | undefined {
  switch (n.type) {
    case 'Num':
      return n.value;
    case 'Sym':
      return n.name === 'pi' ? Math.PI : n.name === 'e' ? Math.E : undefined;
    case 'UnOp': {
      const a = constFold(n.arg);
      return a === undefined ? undefined : -a;
    }
    case 'BinOp': {
      const a = constFold(n.left);
      const b = constFold(n.right);
      if (a === undefined || b === undefined) return undefined;
      switch (n.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return a / b;
        case '^':
          return Math.pow(a, b);
      }
      return undefined;
    }
    default:
      return undefined;
  }
}
