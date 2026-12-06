import type { BinOpKind, Node, ParseError, RelOp, Result, Row, Span } from './ast';
import { EMPTY_CONTEXT, isFunctionName, type ParseContext } from './symbols';
import { relOf, SyntaxErr, tokenize, type Token } from './tokenizer';

const span = (a: Span, b: Span): Span => [a[0], b[1]];

/**
 * Pratt-style recursive-descent parser. Precedence, loosest to tightest:
 *   relation chain  <  + -  <  * / and implicit multiplication  <  unary -  <  ^ (right-assoc)
 * so `-x^2 = -(x^2)`, `2x^2 = 2*(x^2)`, `2^-1 = 2^(-1)`, `x^2^3 = x^(2^3)`.
 *
 * Paren-less function application: the argument is a chain of implicit factors that stops at the
 * next function name, `+`, `-`, `*`, `/`, a relation or a comma. So `sin x/2 = sin(x)/2`,
 * `cos u cos v = cos(u)*cos(v)`, `sin 2x^2 = sin(2*x^2)`. `sin^2 x` means `sin(x)^2`.
 * A name followed by `(` is a call only if it is a function (built-in or user-defined);
 * otherwise it is a product: `x(x+y) = x*(x+y)`.
 */
class Parser {
  private pos = 0;
  constructor(
    private toks: Token[],
    private ctx: ParseContext,
  ) {}

  private peek(): Token {
    return this.toks[this.pos] ?? (this.toks[this.toks.length - 1] as Token);
  }
  private next(): Token {
    const t = this.peek();
    if (t.kind !== 'eof') this.pos++;
    return t;
  }
  private isFn(t: Token): boolean {
    return t.kind === 'id' && isFunctionName(t.text, this.ctx);
  }
  private startsOperand(t: Token): boolean {
    return t.kind === 'num' || t.kind === 'id' || t.kind === 'lp';
  }
  private describe(t: Token): string {
    return t.kind === 'eof' ? 'fine della riga' : `«${t.text}»`;
  }
  private expect(kind: Token['kind'], what: string): Token {
    const t = this.peek();
    if (t.kind !== kind) {
      throw new SyntaxErr(`Atteso ${what}, trovato ${this.describe(t)}`, t.span);
    }
    return this.next();
  }

  parseRow(source: string): Row {
    const clauses: Node[] = [];
    if (this.peek().kind === 'eof') return { source, clauses };
    for (;;) {
      clauses.push(this.parseRelation());
      if (this.peek().kind === 'comma') {
        this.next();
        continue;
      }
      break;
    }
    const t = this.peek();
    if (t.kind === 'rp') throw new SyntaxErr('Parentesi «)» in eccesso', t.span);
    if (t.kind === 'rb') throw new SyntaxErr('Parentesi «}» in eccesso', t.span);
    if (t.kind !== 'eof') {
      throw new SyntaxErr(`Simbolo inatteso ${this.describe(t)}`, t.span);
    }
    return { source, clauses };
  }

  private parseRelation(): Node {
    const first = this.parseAdd();
    if (this.peek().kind !== 'rel') return first;
    const operands = [first];
    const ops: RelOp[] = [];
    while (this.peek().kind === 'rel') {
      ops.push(relOf(this.next()));
      operands.push(this.parseAdd());
    }
    const last = operands[operands.length - 1] as Node;
    return { type: 'Relation', ops, operands, span: span(first.span, last.span) };
  }

  private parseAdd(): Node {
    let left = this.parseMul();
    while (this.peek().kind === 'op' && (this.peek().text === '+' || this.peek().text === '-')) {
      const op = this.next().text as BinOpKind;
      const right = this.parseMul();
      left = { type: 'BinOp', op, left, right, span: span(left.span, right.span) };
    }
    return left;
  }

  private mul(left: Node, right: Node): Node {
    if (right.type === 'Tuple' || left.type === 'Tuple') {
      throw new SyntaxErr('Una tupla non può essere un fattore di un prodotto', right.span);
    }
    return { type: 'BinOp', op: '*', left, right, span: span(left.span, right.span) };
  }

  private parseMul(): Node {
    let left = this.parseUnary();
    for (;;) {
      const t = this.peek();
      if (t.kind === 'op' && (t.text === '*' || t.text === '/')) {
        this.next();
        const right = this.parseUnary();
        left =
          t.text === '*'
            ? this.mul(left, right)
            : { type: 'BinOp', op: '/', left, right, span: span(left.span, right.span) };
      } else if (this.startsOperand(t)) {
        left = this.mul(left, this.parseUnary());
      } else break;
    }
    return left;
  }

  private parseUnary(): Node {
    const t = this.peek();
    if (t.kind === 'op' && (t.text === '-' || t.text === '+')) {
      this.next();
      const arg = this.parseUnary();
      if (t.text === '+') return arg;
      return { type: 'UnOp', op: '-', arg, span: span(t.span, arg.span) };
    }
    return this.parsePower();
  }

  private parsePower(): Node {
    const base = this.parseAtom();
    const t = this.peek();
    if (t.kind === 'op' && t.text === '^') {
      this.next();
      const exp = this.parseUnary(); // right-associative, allows 2^-1
      return { type: 'BinOp', op: '^', left: base, right: exp, span: span(base.span, exp.span) };
    }
    return base;
  }

  /** Argument of a paren-less function: implicit-product chain, stops at the next function name. */
  private parseArgChain(fn: Token): Node {
    if (
      !this.startsOperand(this.peek()) &&
      !(this.peek().kind === 'op' && this.peek().text === '-')
    ) {
      throw new SyntaxErr(`Manca l'argomento di «${fn.text}»`, fn.span);
    }
    let left = this.parseUnary();
    while (this.startsOperand(this.peek()) && !this.isFn(this.peek())) {
      left = this.mul(left, this.parsePower());
    }
    return left;
  }

  private parseAtom(): Node {
    const t = this.next();
    switch (t.kind) {
      case 'num':
        return { type: 'Num', value: t.value as number, span: t.span };
      case 'lp': {
        const items = this.parseList('rp');
        const close = this.toks[this.pos - 1] as Token;
        if (items.length === 1) return items[0] as Node;
        return { type: 'Tuple', items, span: span(t.span, close.span) };
      }
      case 'lb': {
        const items: Node[] = [];
        for (;;) {
          items.push(this.parseRelation());
          if (this.peek().kind === 'comma') this.next();
          else break;
        }
        const close = this.expect('rb', '«}»');
        return { type: 'System', items, span: span(t.span, close.span) };
      }
      case 'id':
        return this.parseIdentifier(t);
      default:
        throw new SyntaxErr(`Atteso un'espressione, trovato ${this.describe(t)}`, t.span);
    }
  }

  /** Comma-separated additive expressions up to the closing token (consumed). */
  private parseList(close: 'rp'): Node[] {
    if (this.peek().kind === close) {
      throw new SyntaxErr('Parentesi vuote', this.peek().span);
    }
    const items: Node[] = [];
    for (;;) {
      items.push(this.parseAdd());
      if (this.peek().kind === 'comma') {
        this.next();
        continue;
      }
      break;
    }
    const t = this.peek();
    if (t.kind !== close) {
      throw new SyntaxErr(
        t.kind === 'eof' ? 'Parentesi «(» non chiusa' : `Atteso «)», trovato ${this.describe(t)}`,
        t.kind === 'eof' ? items[0]!.span : t.span,
      );
    }
    this.next();
    return items;
  }

  private parseIdentifier(t: Token): Node {
    if (this.isFn(t)) {
      let exponent: Node | undefined;
      const p = this.peek();
      if (p.kind === 'op' && p.text === '^') {
        this.next();
        exponent = this.parseUnary(); // sin^2 x  ->  sin(x)^2
      }
      let call: Node;
      if (this.peek().kind === 'lp') {
        const open = this.next();
        const args = this.parseList('rp');
        const close = this.toks[this.pos - 1] as Token;
        call = { type: 'Call', fn: t.text, args, span: span(t.span, close.span) };
        void open;
      } else {
        const arg = this.parseArgChain(t);
        call = { type: 'Call', fn: t.text, args: [arg], span: span(t.span, arg.span) };
      }
      return exponent
        ? {
            type: 'BinOp',
            op: '^',
            left: call,
            right: exponent,
            span: span(call.span, exponent.span),
          }
        : call;
    }
    // plain symbol, possibly with primes: y' y''
    let order = 0;
    let end = t.span;
    while (this.peek().kind === 'prime') {
      end = this.next().span;
      order++;
    }
    if (order > 0) return { type: 'Derivative', base: t.text, order, span: span(t.span, end) };
    return { type: 'Sym', name: t.text, span: t.span };
  }
}

/** Parses one row. Never throws: errors are returned (rule: "mai crash globale"). */
export function parseRow(source: string, ctx: ParseContext = EMPTY_CONTEXT): Result<Row> {
  try {
    if (/^\s*\d+\s*,\s*\d+\s*$/.test(source)) {
      throw new SyntaxErr(
        'Per i decimali usa il punto (1.5), non la virgola; per un punto scrivi (1, 5)',
        [0, source.length],
      );
    }
    const parser = new Parser(tokenize(source, ctx), ctx);
    return { ok: true, value: parser.parseRow(source) };
  } catch (e) {
    if (e instanceof SyntaxErr) {
      const error: ParseError = { message: e.message, span: e.span };
      return { ok: false, error };
    }
    return { ok: false, error: { message: 'Errore interno del parser', span: [0, source.length] } };
  }
}
