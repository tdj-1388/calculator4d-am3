/** AST of the expression language. Every node carries its source span for per-row error highlighting. */
export type Span = readonly [start: number, end: number];

export type RelOp = '=' | '<' | '<=' | '>' | '>=';
export type BinOpKind = '+' | '-' | '*' | '/' | '^';

export interface Num {
  type: 'Num';
  value: number;
  span: Span;
}
export interface Sym {
  type: 'Sym';
  name: string;
  span: Span;
}
export interface Call {
  type: 'Call';
  fn: string;
  args: Node[];
  span: Span;
}
export interface BinOp {
  type: 'BinOp';
  op: BinOpKind;
  left: Node;
  right: Node;
  span: Span;
}
export interface UnOp {
  type: 'UnOp';
  op: '-';
  arg: Node;
  span: Span;
}
export interface Tuple {
  type: 'Tuple';
  items: Node[];
  span: Span;
}
/** Chained relation `a <= b <= c`: operands.length === ops.length + 1. */
export interface Relation {
  type: 'Relation';
  ops: RelOp[];
  operands: Node[];
  span: Span;
}
/** `y'` (order 1), `x''` (order 2): derivative of the symbol `base` w.r.t. the independent variable. */
export interface Derivative {
  type: 'Derivative';
  base: string;
  order: number;
  span: Span;
}
/** `{g=..., h=...}`: system of equations. */
export interface System {
  type: 'System';
  items: Node[];
  span: Span;
}

export type Node = Num | Sym | Call | BinOp | UnOp | Tuple | Relation | Derivative | System;

/** A row of the expression list: top-level commas separate clauses. */
export interface Row {
  source: string;
  clauses: Node[];
}

export interface ParseError {
  message: string;
  span: Span;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: ParseError };

/** Deep copy of a node without spans (for structural comparison in tests). */
export function stripSpans(node: Node): unknown {
  return JSON.parse(JSON.stringify(node, (k, v: unknown) => (k === 'span' ? undefined : v)));
}
