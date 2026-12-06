import type { Node, Row } from './ast';

// Precedence levels used to decide where parentheses are needed.
const P_ADD = 10;
const P_MUL = 20;
const P_UNARY = 30;
const P_POW = 40;
const P_ATOM = 50;

const isNeg = (n: Node): boolean => n.type === 'UnOp' || (n.type === 'Num' && n.value < 0);

function prec(n: Node): number {
  if (n.type === 'Num' && n.value < 0) return P_UNARY; // built ASTs may hold negative literals
  switch (n.type) {
    case 'BinOp':
      return n.op === '+' || n.op === '-' ? P_ADD : n.op === '^' ? P_POW : P_MUL;
    case 'UnOp':
      return P_UNARY;
    case 'Relation':
      return 1;
    default:
      return P_ATOM;
  }
}

function num(v: number): string {
  const s = String(v);
  if (!/e/i.test(s)) return s;
  return v.toFixed(20).replace(/\.?0+$/, ''); // no scientific notation in the language
}

const wrap = (n: Node, cond: boolean): string => (cond ? `(${print(n)})` : print(n));

/** Canonical ASCII form. `parse(print(ast))` equals `ast` (modulo spans). */
export function print(n: Node): string {
  switch (n.type) {
    case 'Num':
      return num(n.value);
    case 'Sym':
      return n.name;
    case 'Derivative':
      return n.base + "'".repeat(n.order);
    case 'Call':
      return `${n.fn}(${n.args.map(print).join(', ')})`;
    case 'Tuple':
      return `(${n.items.map(print).join(', ')})`;
    case 'System':
      return `{${n.items.map(print).join(', ')}}`;
    case 'UnOp':
      return `-${wrap(n.arg, prec(n.arg) <= P_UNARY)}`;
    case 'Relation':
      return n.operands.map(print).reduce((acc, s, i) => `${acc} ${n.ops[i - 1]} ${s}`);
    case 'BinOp': {
      const { op, left, right } = n;
      const own = prec(n);
      if (op === '^') {
        return `${wrap(left, prec(left) <= P_POW)}^${wrap(right, prec(right) < P_UNARY)}`;
      }
      const l = wrap(left, prec(left) < own);
      const r = wrap(right, prec(right) <= own || isNeg(right));
      return `${l}${op}${r}`;
    }
  }
}

export function printRow(row: Row): string {
  return row.clauses.map(print).join(', ');
}
