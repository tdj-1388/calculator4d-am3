import type { Node, Row } from './ast';

/** Names rendered as LaTeX commands. */
const GREEK = new Set([
  'pi',
  'theta',
  'rho',
  'phi',
  'alpha',
  'beta',
  'gamma',
  'delta',
  'epsilon',
  'lambda',
  'omega',
  'sigma',
]);
const FN_CMD: Record<string, string> = {
  sin: '\\sin',
  cos: '\\cos',
  tan: '\\tan',
  cot: '\\cot',
  sec: '\\sec',
  csc: '\\csc',
  sinh: '\\sinh',
  cosh: '\\cosh',
  tanh: '\\tanh',
  asin: '\\arcsin',
  arcsin: '\\arcsin',
  acos: '\\arccos',
  arccos: '\\arccos',
  atan: '\\arctan',
  arctan: '\\arctan',
  exp: '\\exp',
  ln: '\\ln',
  log: '\\log',
};
const REL: Record<string, string> = { '=': '=', '<': '<', '<=': '\\le ', '>': '>', '>=': '\\ge ' };

const P_ADD = 10;
const P_MUL = 20;
const P_UNARY = 30;
const P_POW = 40;
const P_ATOM = 50;

const isNegNum = (n: Node) => n.type === 'Num' && n.value < 0;

function prec(n: Node): number {
  if (isNegNum(n)) return P_UNARY;
  switch (n.type) {
    case 'BinOp':
      return n.op === '+' || n.op === '-'
        ? P_ADD
        : n.op === '^'
          ? P_POW
          : n.op === '/'
            ? P_ATOM
            : P_MUL;
    case 'UnOp':
      return P_UNARY;
    case 'Relation':
      return 1;
    default:
      return P_ATOM;
  }
}

const paren = (s: string) => `\\left(${s}\\right)`;

function name(n: string): string {
  return GREEK.has(n) ? `\\${n} ` : n;
}

function startsWithDigit(n: Node): boolean {
  switch (n.type) {
    case 'Num':
      return n.value >= 0;
    case 'BinOp':
      return n.op === '^' || n.op === '*' ? startsWithDigit(n.left) : false;
    default:
      return false;
  }
}

/** LaTeX of an AST node, for display (MathLive/KaTeX). Parses back to the same AST via `fromLatex`. */
/**
 * Commands are generated with a trailing space (`\\theta x`); this drops the spaces that are not needed
 * (before a non-letter), keeping `\\cdot ` readable.
 */
const fixSpaces = (s: string): string => s.replace(/(\\(?!cdot)[A-Za-z]+) (?![A-Za-z])/g, '$1');

export function toLatex(n: Node): string {
  return fixSpaces(tl(n));
}

function tl(n: Node): string {
  const toLatex = tl;
  const w = (m: Node, cond: boolean) => (cond ? paren(toLatex(m)) : toLatex(m));
  switch (n.type) {
    case 'Num':
      return (
        String(n.value).replace(/e\+?/i, '\\cdot 10^{') + (/e/i.test(String(n.value)) ? '}' : '')
      );
    case 'Sym':
      return name(n.name);
    case 'Derivative':
      return name(n.base) + "'".repeat(n.order);
    case 'UnOp':
      return `-${w(n.arg, prec(n.arg) <= P_UNARY)}`;
    case 'Tuple':
      return paren(n.items.map(toLatex).join(','));
    case 'System':
      return `\\left\\lbrace ${n.items.map(toLatex).join(',\\ ')}\\right\\rbrace`;
    case 'Relation':
      return n.operands.map(toLatex).reduce((a, s, i) => `${a}${REL[n.ops[i - 1] as string]}${s}`);
    case 'Call': {
      const args = n.args.map(toLatex);
      if (n.fn === 'sqrt') return `\\sqrt{${args[0]}}`;
      if (n.fn === 'cbrt') return `\\sqrt[3]{${args[0]}}`;
      if (n.fn === 'abs') return `\\left|${args[0]}\\right|`;
      const cmd = FN_CMD[n.fn]
        ? `${FN_CMD[n.fn]} `
        : n.fn.length > 1
          ? `\\operatorname{${n.fn}}`
          : n.fn;
      return `${cmd}${paren(args.join(','))}`;
    }
    case 'BinOp': {
      const { op, left, right } = n;
      switch (op) {
        case '+':
          return `${toLatex(left)}+${w(right, false)}`;
        case '-':
          return `${toLatex(left)}-${w(right, prec(right) <= P_ADD)}`;
        case '/':
          return `\\frac{${toLatex(left)}}{${toLatex(right)}}`;
        case '^':
          return `${w(left, prec(left) <= P_POW)}^{${toLatex(right)}}`;
        case '*': {
          const l = w(left, prec(left) < P_MUL);
          const r = w(right, prec(right) <= P_MUL || prec(right) === P_UNARY);
          const needsDot =
            left.type === 'Num' &&
            (right.type === 'Num' || startsWithDigit(right) || isNegNum(right));
          return needsDot ? `${l}\\cdot ${r}` : `${l}${r}`;
        }
      }
    }
  }
}

export function rowToLatex(row: Row): string {
  return fixSpaces(row.clauses.map(tl).join(',\\ '));
}

// ---------------------------------------------------------------------------------------------
// LaTeX (as produced by MathLive) -> canonical ASCII
// ---------------------------------------------------------------------------------------------

const OPEN = '\u0001';
const CLOSE = '\u0002';

const SIMPLE_CMD: Record<string, string> = {
  cdot: '*',
  times: '*',
  div: '/',
  le: '<=',
  leq: '<=',
  leqslant: '<=',
  ge: '>=',
  geq: '>=',
  geqslant: '>=',
  lt: '<',
  gt: '>',
  prime: "'",
  varphi: 'phi ',
  vartheta: 'theta ',
  varrho: 'rho ',
  varepsilon: 'epsilon ',
  placeholder: '',
};
const FN_NAMES = new Set(Object.keys(FN_CMD).filter((k) => !['asin', 'acos', 'atan'].includes(k)));
const SPACES = new Set([' ', ',', ';', ':', '!', '>', '<', 'quad', 'qquad', 'thinspace', 'enskip']);

type Tok = { t: 'cmd' | 'char' | 'open' | 'close'; v: string };

function tokenizeLatex(src: string): Tok[] {
  const toks: Tok[] = [];
  for (let i = 0; i < src.length;) {
    const c = src.charAt(i);
    if (c === '\\') {
      const m = /^[A-Za-z]+/.exec(src.slice(i + 1));
      if (m) {
        toks.push({ t: 'cmd', v: m[0] });
        i += 1 + m[0].length;
        while (src.charAt(i) === ' ') i++; // TeX: spaces after a control word are ignored
      } else {
        toks.push({ t: 'cmd', v: src.charAt(i + 1) });
        i += 2;
      }
    } else if (c === '{') {
      toks.push({ t: 'open', v: c });
      i++;
    } else if (c === '}') {
      toks.push({ t: 'close', v: c });
      i++;
    } else {
      toks.push({ t: 'char', v: c });
      i++;
    }
  }
  return toks;
}

/** Wraps compound text in parentheses, leaves simple tokens alone. */
const SIMPLE =
  '(?:\\d+\\.?\\d*|[A-Za-z]|pi|theta|rho|phi|alpha|beta|gamma|delta|epsilon|lambda|omega|sigma)';
const SIMPLE_RE = new RegExp(`^${SIMPLE}$`);
const POWER_RE = new RegExp(`^${SIMPLE}(?:\\^${SIMPLE})?$`);
const grp = (s: string): string => (SIMPLE_RE.test(s.trim()) ? s.trim() : `(${s})`);
/** Operand of a division: a power of a simple token needs no parentheses (^ binds tighter than /). */
const grpDiv = (s: string): string => (POWER_RE.test(s.trim()) ? s.trim() : `(${s})`);

class LatexReader {
  private i = 0;
  private absDepth = 0;
  constructor(private toks: Tok[]) {}

  atEnd() {
    return this.i >= this.toks.length;
  }

  /** Reads tokens until the matching close brace (consumed) or the end. */
  seq(inGroup: boolean): string {
    let out = '';
    while (!this.atEnd()) {
      const t = this.toks[this.i] as Tok;
      if (t.t === 'close') {
        this.i++;
        if (inGroup) return out;
        continue; // stray brace
      }
      out += this.one();
    }
    return out;
  }

  private skipSpaces() {
    while (this.toks[this.i]?.t === 'char' && this.toks[this.i]!.v === ' ') this.i++;
  }

  /** Argument: a brace group or a single token. */
  private arg(): string {
    this.skipSpaces();
    const t = this.toks[this.i];
    if (!t) return '';
    if (t.t === 'open') {
      this.i++;
      return this.seq(true);
    }
    return this.one();
  }

  /** '' if a parenthesis follows (a call `sin(x)`), else a space (`sin x`). */
  private callSpace(): string {
    const a = this.toks[this.i];
    const b = this.toks[this.i + 1];
    const c = this.toks[this.i + 2];
    if (a?.t === 'char' && a.v === '(') return '';
    if (a?.t === 'cmd' && a.v === 'left' && b?.t === 'char' && (b.v === '(' || b.v === '['))
      return '';
    if (a?.t === 'cmd' && a.v === 'left' && b?.t === 'cmd' && b.v === 'lparen') return '';
    void c;
    return ' ';
  }

  private delimiter(): string {
    const t = this.toks[this.i++];
    if (!t) return '';
    if (t.t === 'char') return t.v;
    if (t.t === 'cmd') return `\\${t.v}`;
    return '';
  }

  private one(): string {
    const t = this.toks[this.i++] as Tok;
    if (t.t === 'open') return this.seq(true); // bare group
    if (t.t === 'char') {
      if (t.v === '^') {
        const a = this.arg();
        return /^'+$/.test(a.trim()) ? a.trim() : `^${grp(a)}`;
      }
      if (t.v === '~') return ' ';
      return t.v;
    }
    const c = t.v;
    if (c === 'frac' || c === 'dfrac' || c === 'tfrac') {
      const a = this.arg();
      const b = this.arg();
      return `${OPEN}${grpDiv(a)}/${grpDiv(b)}${CLOSE}`;
    }
    if (c === 'sqrt') {
      this.skipSpaces();
      let n: string | null = null;
      if (this.toks[this.i]?.t === 'char' && this.toks[this.i]!.v === '[') {
        this.i++;
        n = '';
        while (!this.atEnd() && !(this.toks[this.i]!.t === 'char' && this.toks[this.i]!.v === ']'))
          n += this.one();
        this.i++;
      }
      const a = this.arg();
      if (n === '3') return `cbrt(${a})`;
      return n === null ? `sqrt(${a})` : `${OPEN}${grp(a)}^${grp(`1/${grp(n)}`)}${CLOSE}`;
    }
    if (c === 'left' || c === 'right') {
      const d = this.delimiter();
      if (['(', '[', '\\lparen'].includes(d) && c === 'left') return '(';
      if ([')', ']', '\\rparen'].includes(d) && c === 'right') return ')';
      if (d === '\\{' || d === '\\lbrace') return '{';
      if (d === '\\}' || d === '\\rbrace') return '}';
      if (['|', '\\vert', '\\lvert', '\\rvert', '\\|'].includes(d)) {
        if (c === 'left') {
          this.absDepth++;
          return 'abs(';
        }
        this.absDepth = Math.max(0, this.absDepth - 1);
        return ')';
      }
      return '';
    }
    if (c === 'lbrace' || c === '{') return '{';
    if (c === 'rbrace' || c === '}') return '}';
    if (c === 'lparen') return '(';
    if (c === 'rparen') return ')';
    if (
      c === 'operatorname' ||
      c === 'mathrm' ||
      c === 'text' ||
      c === 'mathit' ||
      c === 'textrm'
    ) {
      const word = this.arg().replace(/\s+/g, '');
      return `${word}${this.callSpace()}`;
    }
    if (SPACES.has(c)) return ' ';
    if (c in SIMPLE_CMD) return SIMPLE_CMD[c] as string;
    if (FN_NAMES.has(c) || c === 'asin' || c === 'acos' || c === 'atan')
      return `${c}${this.callSpace()}`;
    if (GREEK.has(c)) return `${c} `;
    return `\\${c}`; // unknown command: kept so the parser reports it
  }
}

/** Removes sentinel pairs: parentheses are kept only where precedence needs them. */
function resolveFractions(s: string): string {
  const inner = new RegExp(`${OPEN}([^${OPEN}${CLOSE}]*)${CLOSE}`);
  for (let guard = 0; guard < 200; guard++) {
    const m = inner.exec(s);
    if (!m) break;
    const before = s.slice(0, m.index).trimEnd().slice(-1);
    const after = s
      .slice(m.index + m[0].length)
      .trimStart()
      .charAt(0);
    const safeBefore = before === '' || '+-(,={<>'.includes(before) || before === OPEN;
    const safeAfter = after === '' || '+-),=}<>'.includes(after) || after === CLOSE;
    const text = safeBefore && safeAfter ? m[1]! : `(${m[1]})`;
    s = s.slice(0, m.index) + text + s.slice(m.index + m[0].length);
  }
  return s;
}

/** Converts LaTeX from a MathLive field into the app's canonical ASCII syntax. */
export function fromLatex(latex: string): string {
  const reader = new LatexReader(tokenizeLatex(latex));
  const raw = resolveFractions(reader.seq(false));
  return raw.replace(/\s+/g, ' ').trim();
}
