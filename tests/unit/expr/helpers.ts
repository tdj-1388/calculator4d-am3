import { collectUserFunctions, parseRow, stripSpans, type Node, type Row } from '@core/expr';

/** Compact s-expression of a node, to assert tree shapes readably. */
export function sexp(n: Node): string {
  switch (n.type) {
    case 'Num':
      return String(n.value);
    case 'Sym':
      return n.name;
    case 'Derivative':
      return n.base + "'".repeat(n.order);
    case 'Call':
      return `(${n.fn} ${n.args.map(sexp).join(' ')})`;
    case 'BinOp':
      return `(${n.op} ${sexp(n.left)} ${sexp(n.right)})`;
    case 'UnOp':
      return `(neg ${sexp(n.arg)})`;
    case 'Tuple':
      return `(tuple ${n.items.map(sexp).join(' ')})`;
    case 'System':
      return `(sys ${n.items.map(sexp).join(' ')})`;
    case 'Relation':
      return `(rel ${n.operands.map(sexp).reduce((a, s, i) => `${a} ${n.ops[i - 1]} ${s}`)})`;
  }
}

/** Parse a row (collecting user functions from it) and return the clauses as s-expressions. */
export function parse(src: string, others: string[] = []): string[] {
  const ctx = { functions: collectUserFunctions([src, ...others]) };
  const r = parseRow(src, ctx);
  if (!r.ok) throw new Error(`parse error in «${src}»: ${r.error.message}`);
  return r.value.clauses.map(sexp);
}

export function parseOne(src: string, others: string[] = []): string {
  const c = parse(src, others);
  if (c.length !== 1) throw new Error(`expected 1 clause in «${src}», got ${c.length}`);
  return c[0] as string;
}

export function parseErr(src: string): { message: string; span: readonly [number, number] } {
  const r = parseRow(src, { functions: collectUserFunctions([src]) });
  if (r.ok) throw new Error(`expected error in «${src}»`);
  return r.error;
}

export function row(src: string): Row {
  const r = parseRow(src, { functions: collectUserFunctions([src]) });
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
}

export { stripSpans };
